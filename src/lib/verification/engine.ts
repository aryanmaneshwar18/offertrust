import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { ApiException } from '@/lib/api/response';
import {
  findRecord,
  insertRecord,
  readDb,
  updateRecord,
} from '@/lib/db/index';
import type {
  Document,
  DocumentAnalysis,
  DocumentIntegrity,
  DocumentMetadata,
  EmailAnalysis,
  EvidenceChecklistItem,
  Organization,
  ProcessingStage as DbProcessingStage,
  VerificationReport,
} from '@/lib/db/types';
import { generateId } from '@/lib/utils';
import { runDemoAnalysis } from './demo-analyzer';
import { analyzeDomain } from './domain-analyzer';
import { extractEntities } from './extractors';
import {
  findDuplicates,
  generateSHA256,
  generateTextHash,
  normalizeText,
} from './fingerprint';
import { calculateRisk } from './risk-scorer';
import {
  PROCESSING_STAGES,
  type DomainAnalysis,
  type DuplicateResult,
  type ExtractedEntities,
  type Finding,
  type ProcessingStage,
  type StageResult,
  type VerificationResult,
  type VerificationStatus,
} from './types';

const SUSPICIOUS_PRODUCERS = [
  'ilovepdf',
  'canva',
  'smallpdf',
  'pdf24',
  'sejda',
  'soda pdf',
  'photoshop',
  'gimp',
  'paint',
];

function getStageMeta(stage: ProcessingStage) {
  return PROCESSING_STAGES.find((s) => s.id === stage) ?? {
    id: stage,
    step: 0,
    label: stage,
    description: '',
  };
}

function resolveSafeUploadPath(storagePath: string): string {
  const uploadsRoot =
    process.env.VERCEL === '1'
      ? path.resolve('/tmp/offertrust-uploads')
      : path.resolve(process.cwd(), 'data', 'uploads');
  const resolved = path.isAbsolute(storagePath)
    ? path.resolve(storagePath)
    : path.resolve(process.cwd(), storagePath);

  if (resolved.startsWith(uploadsRoot + path.sep) || resolved === uploadsRoot) {
    return resolved;
  }

  return path.resolve(uploadsRoot, path.basename(storagePath));
}

function extractPrintableFallbackText(buffer: Buffer): string {
  // Recover readable ASCII segments when PDF streams are plain text or parser fails
  const raw = buffer.toString('latin1');
  const segments = raw.match(/[A-Za-z0-9@.,:;!?$₹+\-/()'" \t\r\n]{6,}/g) ?? [];
  const filtered = segments
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(
      (s) =>
        s.length >= 6 &&
        !/^(?:obj|endobj|stream|endstream|xref|trailer|startxref|PDF-\d)/i.test(s)
    );
  return filtered.join(' ').slice(0, 20_000);
}

function normalizeCompanyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(?:inc|llc|ltd|corp|corporation|solutions|systems|technologies|pvt|co)\b\.?/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function findMatchingOrganization(
  organizations: Organization[],
  companyName: string | null,
  emailDomain: string | null
): Organization | null {
  if (emailDomain) {
    const cleanDomain = emailDomain.toLowerCase();
    const byDomain = organizations.find((org) =>
      org.officialDomains.some(
        (d) => cleanDomain === d.toLowerCase() || cleanDomain.endsWith(`.${d.toLowerCase()}`)
      )
    );
    if (byDomain) return byDomain;
  }

  if (companyName) {
    const targetKey = normalizeCompanyKey(companyName);
    if (targetKey.length >= 3) {
      const byName = organizations.find((org) => {
        const orgKey = normalizeCompanyKey(org.name);
        return (
          orgKey === targetKey ||
          (orgKey.length >= 4 && targetKey.includes(orgKey)) ||
          (targetKey.length >= 4 && orgKey.includes(targetKey))
        );
      });
      if (byName) return byName;
    }
  }

  return null;
}

function generateReportCode(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `OT-${year}-${num}${suffix}`;
}

function computeCompleteness(entities: ExtractedEntities, doc: Document): number {
  let checks = 0;
  let passed = 0;

  const points: Array<boolean> = [
    Boolean(entities.companyName || doc.companyName),
    Boolean(entities.jobTitle || doc.jobTitle),
    Boolean(entities.emails.length > 0 || doc.recruiterEmail),
    Boolean(entities.compensation.baseSalary || entities.compensation.rawMatches.length > 0),
    Boolean(entities.referenceId || doc.referenceId),
    Boolean(entities.joiningDate || entities.offerDate || entities.dates.length > 0),
  ];

  for (const ok of points) {
    checks += 1;
    if (ok) passed += 1;
  }

  return Number((passed / Math.max(checks, 1)).toFixed(2));
}

function computeConsistency(
  doc: Document,
  entities: ExtractedEntities,
  domainAnalysis: DomainAnalysis | null,
  matchedOrg: Organization | null,
  findings: Finding[]
): number {
  let score = 0.85;

  if (domainAnalysis) {
    if (domainAnalysis.isFreeEmailProvider || domainAnalysis.isDisposable) score -= 0.35;
    if (domainAnalysis.lookalikeScore >= 0.7) score -= 0.35;
    if (domainAnalysis.matchesVerifiedOrg) score += 0.1;
  }

  if (doc.companyName && entities.companyName) {
    const k1 = normalizeCompanyKey(doc.companyName);
    const k2 = normalizeCompanyKey(entities.companyName);
    if (k1 && k2 && !k1.includes(k2) && !k2.includes(k1)) {
      score -= 0.15;
    }
  }

  if (matchedOrg?.verificationStatus === 'revoked') {
    score -= 0.4;
  }

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const highCount = findings.filter((f) => f.severity === 'high').length;
  score -= criticalCount * 0.22 + highCount * 0.12;

  return Number(Math.min(0.99, Math.max(0.08, score)).toFixed(2));
}

/**
 * Runs the 10-stage OfferTrust document verification pipeline for a document ID.
 */
export async function processDocument(documentId: string): Promise<VerificationResult> {
  const doc = await findRecord('documents', { id: documentId });
  if (!doc) {
    throw new ApiException('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  await updateRecord('documents', doc.id, { status: 'processing' });

  const pipelineStart = Date.now();
  const stages: StageResult[] = [];
  const findings: Finding[] = [];

  const runStage = async <T>(
    stageId: ProcessingStage,
    fn: () => Promise<{ result: T; details?: string; status?: 'completed' | 'skipped' }>
  ): Promise<T> => {
    const meta = getStageMeta(stageId);
    const start = Date.now();
    try {
      const { result, details, status } = await fn();
      stages.push({
        stage: stageId,
        label: meta.label,
        status: status ?? 'completed',
        durationMs: Math.max(1, Date.now() - start),
        details,
      });
      return result;
    } catch (err) {
      stages.push({
        stage: stageId,
        label: meta.label,
        status: 'failed',
        durationMs: Math.max(1, Date.now() - start),
        details: 'Stage encountered a non-fatal processing error and used safe fallback.',
      });
      throw err;
    }
  };

  try {
    // STAGE 1: File Validation
    const fileBuffer = await runStage<Buffer>('file_validation', async () => {
      const safePath = resolveSafeUploadPath(doc.storagePath);
      let buffer: Buffer;
      try {
        buffer = await fsp.readFile(safePath);
      } catch {
        throw new ApiException(
          'Uploaded document binary is unavailable for verification.',
          404,
          'DOCUMENT_BINARY_MISSING'
        );
      }

      if (buffer.byteLength === 0) {
        throw new ApiException('Uploaded document is empty.', 400, 'EMPTY_DOCUMENT');
      }

      return {
        result: buffer,
        details: `Validated ${doc.fileType.toUpperCase()} artifact (${buffer.byteLength} bytes).`,
      };
    });

    // STAGE 2: SHA-256 Fingerprint
    const sha256Hash = await runStage<string>('sha256_fingerprint', async () => {
      const hash = generateSHA256(fileBuffer);
      return {
        result: hash,
        details: `SHA-256 ${hash.slice(0, 12)}... computed.`,
      };
    });

    // STAGE 3: Text Extraction (with safe PDF & image fallback)
    const extraction = await runStage<{
      rawText: string;
      metadata: DocumentMetadata;
      quality: 'high' | 'medium' | 'low';
    }>('text_extraction', async () => {
      const isPdf =
        doc.mimeType === 'application/pdf' || doc.fileType.toLowerCase() === 'pdf';

      if (isPdf) {
        let extracted = '';
        const meta: DocumentMetadata = {};

        try {
          const { PDFParse, VerbosityLevel } = await import('pdf-parse');
          const parser = new PDFParse({
            data: new Uint8Array(fileBuffer),
            verbosity: VerbosityLevel.ERRORS,
          });
          try {
            const textResult = await parser.getText();
            extracted = (textResult.text ?? '').trim();
            meta.pageCount = textResult.total || textResult.pages?.length || undefined;

            const infoResult = await parser.getInfo().catch(() => null);
            if (infoResult) {
              const info = (infoResult.info ?? {}) as Record<string, unknown>;
              if (typeof info.Author === 'string') meta.author = info.Author;
              if (typeof info.Creator === 'string') meta.creator = info.Creator;
              if (typeof info.Producer === 'string') meta.producer = info.Producer;
              if (typeof info.PDFFormatVersion === 'string') {
                meta.pdfVersion = info.PDFFormatVersion;
              }
              const dates = infoResult.getDateNode();
              if (dates.CreationDate) {
                meta.creationDate = dates.CreationDate.toISOString().slice(0, 10);
              }
              if (dates.ModDate) {
                meta.modificationDate = dates.ModDate.toISOString().slice(0, 10);
              }
            }
          } finally {
            await parser.destroy().catch(() => undefined);
          }
        } catch {
          // Graceful fallback if PDF stream is malformed or worker unavailable
          extracted = extractPrintableFallbackText(fileBuffer);
        }

        if (!extracted) {
          extracted = extractPrintableFallbackText(fileBuffer);
        }

        const quality: 'high' | 'medium' | 'low' =
          extracted.length >= 250 ? 'high' : extracted.length >= 40 ? 'medium' : 'low';

        return {
          result: { rawText: extracted, metadata: meta, quality },
          details:
            extracted.length > 0
              ? `Extracted ${extracted.length} characters from PDF (${quality} quality).`
              : 'PDF contained no extractable text layer; relying on metadata and form context.',
        };
      }

      // Image artifact handling (PNG / JPG)
      const imageMeta: DocumentMetadata = {};
      try {
        const sharpModule = await import('sharp');
        const sharpFn = sharpModule.default;
        const imgInfo = await sharpFn(fileBuffer).metadata();
        if (imgInfo.width && imgInfo.height) {
          imageMeta.imageDimensions = { width: imgInfo.width, height: imgInfo.height };
        }
      } catch {
        // Fallback silently if sharp metadata fails
      }

      return {
        result: {
          rawText: '',
          metadata: imageMeta,
          quality: 'low',
        },
        status: 'completed',
        details: imageMeta.imageDimensions
          ? `Image artifact inspected (${imageMeta.imageDimensions.width}x${imageMeta.imageDimensions.height}px); OCR unavailable in offline demo mode.`
          : 'Image artifact inspected; OCR unavailable in offline demo mode.',
      };
    });

    // STAGE 4: Metadata Inspection
    const metadataInspection = await runStage<{
      hasAnomalies: boolean;
      notes: string[];
      tamperingIndicators: string[];
    }>('metadata_inspection', async () => {
      const notes: string[] = [];
      const tamperingIndicators: string[] = [];
      const suspiciousSoftware: string[] = [];

      const { metadata } = extraction;
      const softwareText = [metadata.creator, metadata.producer, metadata.author]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      for (const tool of SUSPICIOUS_PRODUCERS) {
        if (softwareText.includes(tool)) {
          suspiciousSoftware.push(tool);
        }
      }

      if (suspiciousSoftware.length > 0) {
        metadata.suspiciousSoftware = suspiciousSoftware;
        tamperingIndicators.push(`Consumer PDF/image editor detected: ${suspiciousSoftware.join(', ')}`);
        notes.push(`Generated using non-enterprise software (${suspiciousSoftware.join(', ')})`);
        findings.push({
          id: generateId('f'),
          category: 'metadata',
          severity: 'medium',
          title: 'Consumer Document Editor Detected in Metadata',
          description: `Document metadata indicates authoring or modification via consumer tools (${suspiciousSoftware.join(', ')}) rather than an enterprise HR/e-signature platform.`,
          evidence: `Creator: ${metadata.creator ?? 'N/A'} | Producer: ${metadata.producer ?? 'N/A'}`,
          recommendation: 'Verify document origin via your candidate portal or HR contact.',
        });
      } else if (doc.fileType.toLowerCase() !== 'pdf') {
        notes.push('Raster image uploaded without verifiable PDF cryptographic signature.');
        findings.push({
          id: generateId('f'),
          category: 'metadata',
          severity: 'low',
          title: 'Image Upload Without Verifiable PDF Layer',
          description:
            'Image screenshots lack embedded PDF producer metadata and digital signature envelopes, limiting forensic verification.',
          recommendation: 'Request and upload the original PDF offer letter if available.',
        });
      } else if (metadata.creator || metadata.producer) {
        notes.push(
          `PDF authored with ${metadata.creator || metadata.producer}${metadata.pdfVersion ? ` (PDF ${metadata.pdfVersion})` : ''}.`
        );
      } else {
        notes.push('Minimal PDF metadata headers present.');
      }

      return {
        result: {
          hasAnomalies: tamperingIndicators.length > 0,
          notes,
          tamperingIndicators,
        },
        details: notes[0] ?? 'Metadata audit completed.',
      };
    });

    // Combine extracted text with submitted metadata for entity parsing when text is sparse
    const metadataContextLines = [
      doc.companyName ? `Company: ${doc.companyName}` : '',
      doc.recruiterName ? `Recruiter: ${doc.recruiterName}` : '',
      doc.recruiterEmail ? `Email: ${doc.recruiterEmail}` : '',
      doc.jobTitle ? `Job Title: ${doc.jobTitle}` : '',
      doc.referenceId ? `Reference ID: ${doc.referenceId}` : '',
    ].filter(Boolean);

    const effectiveText = [extraction.rawText, ...metadataContextLines]
      .filter(Boolean)
      .join('\n');

    // STAGE 5: Entity Extraction
    const extractedEntities = await runStage<ExtractedEntities>(
      'entity_extraction',
      async () => {
        const parsed = extractEntities(effectiveText);
        const merged: ExtractedEntities = {
          ...parsed,
          companyName: doc.companyName ?? parsed.companyName,
          jobTitle: doc.jobTitle ?? parsed.jobTitle,
          recruiterName: doc.recruiterName ?? parsed.recruiterName,
          referenceId: doc.referenceId ?? parsed.referenceId,
          emails:
            doc.recruiterEmail && !parsed.emails.includes(doc.recruiterEmail.toLowerCase())
              ? [doc.recruiterEmail.toLowerCase(), ...parsed.emails]
              : parsed.emails,
        };

        return {
          result: merged,
          details: `Parsed ${merged.emails.length} email(s), ${merged.phones.length} phone(s), ${merged.dates.length} date(s).`,
        };
      }
    );

    const db = await readDb();

    // STAGE 6: Duplicate & Threat Detection
    const duplicateResult = await runStage<DuplicateResult>(
      'duplicate_detection',
      async () => {
        const dup = await findDuplicates(
          sha256Hash,
          normalizeText(extraction.rawText || effectiveText),
          doc.id
        );

        if (dup.exactFileMatch) {
          findings.push({
            id: generateId('f'),
            category: 'duplicate',
            severity: 'high',
            title: 'Exact Binary File Duplicate Detected',
            description: `An identical file (SHA-256 match) already exists in the OfferTrust repository (${dup.matches[0]?.fileName ?? 'archived document'}).`,
            evidence: `SHA-256: ${sha256Hash.slice(0, 16)}...`,
            recommendation: 'Confirm why an identical document binary was previously submitted.',
          });
        } else if (dup.duplicateCount > 0) {
          const topMatch = dup.matches[0];
          findings.push({
            id: generateId('f'),
            category: 'duplicate',
            severity: topMatch && topMatch.similarityScore >= 0.85 ? 'high' : 'medium',
            title: `Similar Document Template Match (${dup.duplicateCount})`,
            description: `Normalized text matches ${dup.duplicateCount} previously analyzed document(s) up to ${Math.round(dup.highestSimilarity * 100)}% similarity.`,
            evidence: topMatch
              ? `${topMatch.fileName} (${Math.round(topMatch.similarityScore * 100)}% similarity)`
              : undefined,
          });
        }

        // Cross-check confirmed fraud reports
        const primaryEmail = extractedEntities.emails[0] ?? doc.recruiterEmail ?? null;
        const primaryDomain = primaryEmail?.split('@')[1]?.toLowerCase() ?? null;
        const targetCompany = (extractedEntities.companyName ?? doc.companyName ?? '').toLowerCase();

        const matchingFraud = db.fraudReports.find((fr) => {
          if (fr.status === 'rejected') return false;
          if (primaryEmail && fr.contactInfo?.toLowerCase().includes(primaryEmail)) return true;
          if (
            primaryDomain &&
            fr.emailDomain?.toLowerCase() === primaryDomain &&
            !['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'proton.me'].includes(
              primaryDomain
            )
          ) {
            return true;
          }
          if (
            targetCompany &&
            fr.status === 'evidence_confirmed' &&
            fr.companyName?.toLowerCase() === targetCompany &&
            primaryEmail &&
            fr.contactInfo?.toLowerCase().includes(primaryEmail)
          ) {
            return true;
          }
          return false;
        });

        if (matchingFraud) {
          findings.push({
            id: generateId('f'),
            category: 'compliance',
            severity: 'critical',
            title: 'Matches Active Community Fraud Intelligence Report',
            description: `Sender contact or domain matches a ${matchingFraud.status.replace(/_/g, ' ')} fraud report (${matchingFraud.reportType.replace(/_/g, ' ')}).`,
            evidence: matchingFraud.contactInfo ?? matchingFraud.emailDomain ?? undefined,
            recommendation: 'Treat this offer as high-risk and review OfferTrust Threat Intelligence.',
          });
        }

        return {
          result: dup,
          details:
            dup.duplicateCount > 0
              ? `Found ${dup.duplicateCount} matching fingerprint(s) (max ${Math.round(dup.highestSimilarity * 100)}%).`
              : 'No duplicate fingerprints detected.',
        };
      }
    );

    // STAGE 7: Domain Analysis
    const primaryEmail = (doc.recruiterEmail ?? extractedEntities.emails[0] ?? '').trim().toLowerCase();
    const matchedOrg = findMatchingOrganization(
      db.organizations,
      extractedEntities.companyName,
      primaryEmail.includes('@') ? primaryEmail.split('@')[1] : null
    );

    const domainAnalysis = await runStage<DomainAnalysis | null>(
      'domain_analysis',
      async () => {
        if (!primaryEmail) {
          findings.push({
            id: generateId('f'),
            category: 'email',
            severity: 'low',
            title: 'No Recruiter Email Address Provided or Extracted',
            description:
              'Unable to verify corporate email domain authenticity because no recruiter email address was found in the document or metadata.',
            recommendation: 'Provide the recruiter email address to run corporate domain checks.',
          });
          return {
            result: null,
            status: 'skipped',
            details: 'No sender email available for domain analysis.',
          };
        }

        const candidateCompanyDomains = matchedOrg
          ? matchedOrg.officialDomains
          : db.organizations
              .filter((o) => o.verificationStatus === 'verified')
              .flatMap((o) => o.officialDomains);

        const analysis = analyzeDomain(primaryEmail, candidateCompanyDomains);
        if (matchedOrg && analysis.matchesVerifiedOrg) {
          analysis.matchedOrganizationId = matchedOrg.id;
          analysis.matchedOrganizationName = matchedOrg.name;
        }

        if (analysis.isDisposable) {
          findings.push({
            id: generateId('f'),
            category: 'email',
            severity: 'critical',
            title: 'Disposable Temporary Email Provider Detected',
            description: `Sender email ${primaryEmail} uses a known throwaway/disposable email service (${analysis.domain}).`,
            evidence: primaryEmail,
            recommendation: 'Do not proceed with offers originating from disposable email domains.',
          });
        } else if (analysis.isFreeEmailProvider) {
          findings.push({
            id: generateId('f'),
            category: 'email',
            severity: matchedOrg ? 'critical' : 'high',
            title: 'Free Webmail Provider Used for Corporate Offer',
            description: matchedOrg
              ? `${matchedOrg.name} uses official domain(s) (${matchedOrg.officialDomains.join(', ')}), not free webmail (${analysis.domain}).`
              : `Recruiter email ${primaryEmail} uses a free consumer provider (${analysis.domain}) instead of a corporate domain.`,
            evidence: primaryEmail,
            recommendation: 'Request official correspondence from a verified corporate email domain.',
          });
        }

        if (analysis.lookalikeScore >= 0.7 && analysis.lookalikeTarget) {
          findings.push({
            id: generateId('f'),
            category: 'domain',
            severity: 'critical',
            title: 'Lookalike / Typosquatted Domain Impersonation',
            description: `Domain "${analysis.domain}" exhibits high lexical similarity (${Math.round(analysis.lookalikeScore * 100)}%) to official domain "${analysis.lookalikeTarget}".`,
            evidence: `${analysis.domain} vs ${analysis.lookalikeTarget}`,
            recommendation: 'Verify the exact spelling of the company domain before replying.',
          });
        } else if (analysis.matchesVerifiedOrg && matchedOrg?.verificationStatus === 'verified') {
          findings.push({
            id: generateId('f'),
            category: 'domain',
            severity: 'info',
            title: 'Official Corporate Domain Confirmed',
            description: `Sender domain ${analysis.domain} matches verified organization ${matchedOrg.name}.`,
            evidence: `${analysis.domain} -> ${matchedOrg.name}`,
          });
        } else if (matchedOrg && !analysis.matchesVerifiedOrg && analysis.isCorporateDomain) {
          findings.push({
            id: generateId('f'),
            category: 'domain',
            severity: 'high',
            title: 'Sender Domain Mismatch With Registered Organization',
            description: `Sender domain ${analysis.domain} does not match ${matchedOrg.name}'s registered domains (${matchedOrg.officialDomains.join(', ')}).`,
            evidence: `Observed: ${analysis.domain} | Expected: ${matchedOrg.officialDomains.join(', ')}`,
          });
        }

        return {
          result: analysis,
          details: `Evaluated domain ${analysis.domain} (corporate: ${analysis.isCorporateDomain}, lookalike: ${analysis.lookalikeScore}).`,
        };
      }
    );

    // STAGE 8: Recruiter & Organization Registry Verification
    const registryResult = await runStage<{
      companyVerified: boolean;
      recruiterVerified: boolean;
      domainVerified: boolean;
      emailAnalysis: EmailAnalysis | null;
      matchedRecruiterId?: string;
    }>('recruiter_verification', async () => {
      const companyVerified = matchedOrg?.verificationStatus === 'verified';
      const domainVerified = Boolean(
        companyVerified && domainAnalysis?.matchesVerifiedOrg
      );

      if (matchedOrg) {
        if (matchedOrg.verificationStatus === 'revoked') {
          findings.push({
            id: generateId('f'),
            category: 'domain',
            severity: 'critical',
            title: 'Organization Verification Status Revoked',
            description: `${matchedOrg.name} currently has a REVOKED verification status on OfferTrust due to compliance or fraud investigation.`,
            evidence: `Organization: ${matchedOrg.name} (Status: revoked)`,
            recommendation: 'Do not transfer funds or sign binding agreements until status is resolved.',
          });
        } else if (matchedOrg.verificationStatus === 'pending') {
          findings.push({
            id: generateId('f'),
            category: 'domain',
            severity: 'medium',
            title: 'Organization Verification Pending',
            description: `${matchedOrg.name} has submitted registration details, but domain ownership verification is still pending.`,
            evidence: `Status: ${matchedOrg.verificationStatus}`,
          });
        } else if (matchedOrg.verificationStatus !== 'verified') {
          findings.push({
            id: generateId('f'),
            category: 'domain',
            severity: 'low',
            title: 'Organization Not Fully Verified',
            description: `${matchedOrg.name} currently holds "${matchedOrg.verificationStatus}" status in the OfferTrust registry.`,
          });
        }
      } else if (extractedEntities.companyName) {
        findings.push({
          id: generateId('f'),
          category: 'domain',
          severity: 'low',
          title: 'Unregistered Organization',
          description: `"${extractedEntities.companyName}" is not yet registered in the OfferTrust verified organization directory.`,
          recommendation: 'Independently verify the company registration and corporate website.',
        });
      }

      const matchedRecruiter = primaryEmail
        ? db.recruiters.find((r) => r.email.toLowerCase() === primaryEmail)
        : undefined;

      const recruiterVerified = Boolean(matchedRecruiter?.isAuthorized && companyVerified);

      if (primaryEmail) {
        if (recruiterVerified && matchedRecruiter) {
          findings.push({
            id: generateId('f'),
            category: 'recruiter',
            severity: 'info',
            title: 'Authorized Recruiter Match',
            description: `${matchedRecruiter.name} (${matchedRecruiter.email}) is listed as an active authorized recruiter.`,
            evidence: `${matchedRecruiter.name} — ${matchedRecruiter.title ?? 'Authorized Recruiter'}`,
          });
        } else if (matchedRecruiter && !matchedRecruiter.isAuthorized) {
          findings.push({
            id: generateId('f'),
            category: 'recruiter',
            severity: 'high',
            title: 'Recruiter Authorization Suspended or Unapproved',
            description: `Recruiter profile for ${primaryEmail} is not currently authorized to issue verified offers.`,
            evidence: primaryEmail,
          });
        } else if (!domainAnalysis?.isFreeEmailProvider && !domainAnalysis?.isDisposable) {
          findings.push({
            id: generateId('f'),
            category: 'recruiter',
            severity: 'low',
            title: 'Recruiter Not Listed in Registry',
            description: `${primaryEmail} is not explicitly listed in the OfferTrust authorized recruiter directory.`,
            recommendation: 'Confirm the recruiter identity via the company switchboard or LinkedIn corporate profile.',
          });
        }
      }

      const emailAnalysis: EmailAnalysis | null = domainAnalysis
        ? {
            email: domainAnalysis.email,
            localPart: domainAnalysis.localPart,
            domain: domainAnalysis.domain,
            isFreeProvider: domainAnalysis.isFreeEmailProvider,
            isDisposable: domainAnalysis.isDisposable,
            matchesAuthorizedRecruiter: recruiterVerified,
            recruiterId: matchedRecruiter?.id,
            roleBasedPrefix: domainAnalysis.roleBasedPrefix,
            riskFlags: domainAnalysis.riskFlags,
          }
        : null;

      return {
        result: {
          companyVerified,
          recruiterVerified,
          domainVerified,
          emailAnalysis,
          matchedRecruiterId: matchedRecruiter?.id,
        },
        details: `Company verified: ${companyVerified}, Domain verified: ${domainVerified}, Recruiter verified: ${recruiterVerified}.`,
      };
    });

    // STAGE 9: Content & Heuristic Risk Analysis (Demo Mode)
    const riskAssessment = await runStage<{
      riskScore: number;
      riskLevel: VerificationResult['riskLevel'];
      summary: string;
      status: VerificationStatus;
      consistencyScore: number;
      completenessScore: number;
    }>('content_risk_analysis', async () => {
      const demoFindings = runDemoAnalysis(extraction.rawText || effectiveText);
      findings.push(...demoFindings);

      const { score, level, summary } = calculateRisk(findings);
      const completenessScore = computeCompleteness(extractedEntities, doc);
      const consistencyScore = computeConsistency(
        doc,
        extractedEntities,
        domainAnalysis,
        matchedOrg,
        findings
      );

      let status: VerificationStatus;
      if (
        level === 'critical' ||
        level === 'high' ||
        matchedOrg?.verificationStatus === 'revoked'
      ) {
        status = 'suspicious';
      } else if (
        registryResult.companyVerified &&
        registryResult.domainVerified &&
        level === 'low'
      ) {
        status = 'verified';
      } else if (
        extraction.rawText.length < 25 &&
        !primaryEmail &&
        !matchedOrg
      ) {
        status = 'unable_to_verify';
      } else if (!matchedOrg && !primaryEmail && level === 'low') {
        status = 'unable_to_verify';
      } else {
        status = 'needs_review';
      }

      return {
        result: {
          riskScore: score,
          riskLevel: level,
          summary,
          status,
          consistencyScore,
          completenessScore,
        },
        details: `Risk score ${score} (${level}), status: ${status}.`,
      };
    });

    // STAGE 10: Report Generation & Persistence
    const now = new Date().toISOString();
    const analysisId = generateId('ana');
    const reportId = generateId('rep');
    const reportCode = generateReportCode();

    const evidenceChecklist: EvidenceChecklistItem[] = [
      {
        id: generateId('chk'),
        label: 'Company Verification Status',
        status: registryResult.companyVerified
          ? 'passed'
          : matchedOrg?.verificationStatus === 'revoked'
          ? 'failed'
          : matchedOrg?.verificationStatus === 'pending'
          ? 'warning'
          : 'not_applicable',
        detail: registryResult.companyVerified && matchedOrg
          ? `${matchedOrg.name} is a verified organization on OfferTrust.`
          : matchedOrg
          ? `${matchedOrg.name} status is "${matchedOrg.verificationStatus}".`
          : 'Issuing company is not yet registered in OfferTrust.',
      },
      {
        id: generateId('chk'),
        label: 'Sender Domain Authenticity',
        status: !domainAnalysis
          ? 'not_applicable'
          : registryResult.domainVerified
          ? 'passed'
          : domainAnalysis.isFreeEmailProvider ||
            domainAnalysis.isDisposable ||
            domainAnalysis.lookalikeScore >= 0.7
          ? 'failed'
          : 'warning',
        detail: domainAnalysis
          ? `Evaluated sender domain: ${domainAnalysis.domain}`
          : 'No sender email provided or extracted.',
      },
      {
        id: generateId('chk'),
        label: 'Recruiter Authorization',
        status: !primaryEmail
          ? 'not_applicable'
          : registryResult.recruiterVerified
          ? 'passed'
          : domainAnalysis?.isFreeEmailProvider || domainAnalysis?.isDisposable
          ? 'failed'
          : 'warning',
        detail: registryResult.recruiterVerified
          ? `${primaryEmail} is an authorized recruiter.`
          : primaryEmail
          ? `${primaryEmail} is not listed as an authorized recruiter.`
          : 'Recruiter email not provided.',
      },
      {
        id: generateId('chk'),
        label: 'Zero Upfront Fee & PII Compliance',
        status: findings.some(
          (f) => f.category === 'compliance' && (f.severity === 'critical' || f.severity === 'high')
        )
          ? 'failed'
          : 'passed',
        detail: findings.some((f) => f.category === 'compliance' && f.severity === 'critical')
          ? 'Detected advance fee, deposit, or active fraud signal.'
          : 'No prohibited upfront fee or crypto transfer demands detected.',
      },
    ];

    const limitations: string[] = [
      'Automated document analysis uses deterministic extraction and Rule-based Analysis (Demo Mode) heuristics.',
    ];
    if (extraction.quality === 'low') {
      limitations.push(
        'Limited or no text layer extracted from this artifact (e.g., raster image or scanned PDF); OCR was not applied.'
      );
    }
    if (!primaryEmail) {
      limitations.push('Sender email domain checks were skipped because no recruiter email was supplied.');
    }

    const recommendedActions: string[] = [];
    if (riskAssessment.status === 'suspicious') {
      recommendedActions.push(
        'Do NOT transfer funds, purchase gift cards, or transmit sensitive banking/passport details.',
        'Verify any job offer independently through the company’s official careers website and verified HR channels.',
        'Submit a Fraud Report in OfferTrust if this offer impersonates an organization or demands payment.'
      );
    } else if (riskAssessment.status === 'verified') {
      recommendedActions.push(
        'Complete offer acceptance directly within the employer’s official candidate portal.',
        'Retain this verification report code for your employment records.'
      );
    } else {
      recommendedActions.push(
        'Confirm recruiter identity via a scheduled video interview or official company directory.',
        'Request the original text-selectable PDF offer letter and corporate email headers if uncertainty remains.'
      );
    }

    await runStage<void>('report_generation', async () => {
      const normalizedExtracted = normalizeText(extraction.rawText || effectiveText);
      const existingFp = await findRecord('documentFingerprints', { documentId: doc.id });
      const textHash = normalizedExtracted ? generateTextHash(normalizedExtracted) : null;

      if (existingFp) {
        await updateRecord('documentFingerprints', existingFp.id, {
          sha256Hash,
          normalizedTextHash: textHash,
          contentLength: (extraction.rawText || effectiveText).length,
          extractedText: (extraction.rawText || effectiveText).slice(0, 12_000),
          metadata: extraction.metadata,
        });
      } else {
        await insertRecord('documentFingerprints', {
          id: generateId('fp'),
          documentId: doc.id,
          sha256Hash,
          normalizedTextHash: textHash,
          contentLength: (extraction.rawText || effectiveText).length,
          extractedText: (extraction.rawText || effectiveText).slice(0, 12_000),
          metadata: extraction.metadata,
          isDemo: false,
          createdAt: now,
        });
      }

      const processingDurationMs = Math.max(1, Date.now() - pipelineStart);
      const dbStages: DbProcessingStage[] = stages.map((s) => ({
        stage: s.stage,
        status: s.status,
        durationMs: s.durationMs,
        details: s.details,
      }));
      // Include current report_generation stage preview in persisted DB stages
      dbStages.push({
        stage: 'report_generation',
        status: 'completed',
        durationMs: 1,
        details: `Generated report ${reportCode}.`,
      });

      const analysisRecord: DocumentAnalysis = {
        id: analysisId,
        documentId: doc.id,
        extractedCompanyName: extractedEntities.companyName,
        extractedCandidateName: extractedEntities.candidateName,
        extractedJobTitle: extractedEntities.jobTitle,
        extractedDepartment: null,
        extractedRecruiterName: extractedEntities.recruiterName,
        extractedRecruiterEmail: primaryEmail || null,
        extractedPhone: extractedEntities.phones[0] ?? null,
        extractedCompensation: extractedEntities.compensation.baseSalary
          ? {
              baseSalary: extractedEntities.compensation.baseSalary,
              salaryMin: extractedEntities.compensation.salaryMin,
              salaryMax: extractedEntities.compensation.salaryMax,
              currency: extractedEntities.compensation.currency ?? 'USD',
              frequency: extractedEntities.compensation.frequency ?? 'annual',
              signingBonus: extractedEntities.compensation.signingBonus,
              equityGrant: extractedEntities.compensation.equityGrant,
            }
          : null,
        extractedJoiningDate: extractedEntities.joiningDate,
        extractedOfferDate: extractedEntities.offerDate,
        extractedReferenceId: extractedEntities.referenceId,
        overallRiskScore: riskAssessment.riskScore,
        riskLevel: riskAssessment.riskLevel,
        findings,
        consistencyScore: riskAssessment.consistencyScore,
        completenessScore: riskAssessment.completenessScore,
        duplicateCount: duplicateResult.duplicateCount,
        similarDocuments: duplicateResult.matches,
        domainAnalysis,
        emailAnalysis: registryResult.emailAnalysis,
        aiAnalysis: {
          summary: riskAssessment.summary,
          authenticityAssessment:
            riskAssessment.status === 'verified'
              ? 'likely_authentic'
              : riskAssessment.status === 'suspicious'
              ? 'likely_fraudulent'
              : 'inconclusive',
          redFlags: findings
            .filter((f) => f.severity === 'critical' || f.severity === 'high')
            .map((f) => f.title),
          positiveSignals: findings
            .filter((f) => f.severity === 'info')
            .map((f) => f.title),
          toneAnalysis:
            'Evaluated via Rule-based Analysis (Demo Mode) heuristic patterns.',
          unusualClauses: findings
            .filter((f) => f.category === 'compliance' && f.severity !== 'info')
            .map((f) => f.title),
        },
        aiProvider: 'Rule-based Analysis (Demo Mode)',
        aiConfidence: extraction.quality === 'high' ? 0.9 : extraction.quality === 'medium' ? 0.78 : 0.62,
        processingStages: dbStages,
        processingDuration: processingDurationMs,
        analysisVersion: '1.0',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      };

      await insertRecord('documentAnalysis', analysisRecord);

      const documentIntegrity: DocumentIntegrity = {
        sha256Verified: true,
        hasMetadataAnomalies: metadataInspection.hasAnomalies,
        metadataNotes: metadataInspection.notes,
        textExtractionQuality: extraction.quality,
        tamperingIndicators: metadataInspection.tamperingIndicators,
      };

      const reportRecord: VerificationReport = {
        id: reportId,
        documentId: doc.id,
        userId: doc.uploadedBy,
        reportCode,
        status: riskAssessment.status,
        summary: riskAssessment.summary,
        companyVerified: registryResult.companyVerified,
        recruiterVerified: registryResult.recruiterVerified,
        domainVerified: registryResult.domainVerified,
        documentIntegrity,
        duplicateStatus: duplicateResult.statusLabel,
        evidenceChecklist,
        limitations,
        recommendedActions,
        isDemo: false,
        createdAt: now,
      };

      await insertRecord('verificationReports', reportRecord);

      await updateRecord('documents', doc.id, {
        status: 'analyzed',
        companyName: doc.companyName ?? extractedEntities.companyName,
        recruiterName: doc.recruiterName ?? extractedEntities.recruiterName,
        recruiterEmail: doc.recruiterEmail ?? (primaryEmail || null),
        jobTitle: doc.jobTitle ?? extractedEntities.jobTitle,
        referenceId: doc.referenceId ?? extractedEntities.referenceId,
      });

      await insertRecord('notifications', {
        id: generateId('notif'),
        userId: doc.uploadedBy,
        type: riskAssessment.status === 'suspicious' ? 'security_alert' : 'verification_complete',
        title:
          riskAssessment.status === 'suspicious'
            ? `Security Alert: ${doc.fileName}`
            : `Verification Complete: ${doc.fileName}`,
        message: `${reportCode} completed with status "${riskAssessment.status.replace(/_/g, ' ')}" (${riskAssessment.riskLevel} risk).`,
        link: `/verify/${doc.id}`,
        isRead: false,
        createdAt: now,
      });

      await insertRecord('auditLogs', {
        id: generateId('audit'),
        userId: doc.uploadedBy,
        action: 'document.verify',
        entityType: 'document',
        entityId: doc.id,
        details: {
          previousStatus: doc.status,
          newStatus: 'analyzed',
          targetName: doc.fileName,
          metadata: {
            reportId,
            reportCode,
            verificationStatus: riskAssessment.status,
            riskLevel: riskAssessment.riskLevel,
            riskScore: riskAssessment.riskScore,
          },
        },
        ipAddress: null,
        userAgent: null,
        createdAt: now,
      });

      return {
        result: undefined,
        details: `Report ${reportCode} sealed and persisted.`,
      };
    });

    const totalDurationMs = Math.max(1, Date.now() - pipelineStart);

    return {
      documentId: doc.id,
      analysisId,
      reportId,
      reportCode,
      status: riskAssessment.status,
      riskScore: riskAssessment.riskScore,
      riskLevel: riskAssessment.riskLevel,
      summary: riskAssessment.summary,
      companyVerified: registryResult.companyVerified,
      recruiterVerified: registryResult.recruiterVerified,
      domainVerified: registryResult.domainVerified,
      consistencyScore: riskAssessment.consistencyScore,
      completenessScore: riskAssessment.completenessScore,
      extractedEntities,
      domainAnalysis,
      emailAnalysis: registryResult.emailAnalysis,
      duplicateResult,
      metadata: extraction.metadata,
      findings,
      stages,
      processingDurationMs: totalDurationMs,
      limitations,
      recommendedActions,
      createdAt: now,
    };
  } catch (error) {
    await updateRecord('documents', doc.id, { status: 'failed' }).catch(() => null);

    if (error instanceof ApiException) {
      throw error;
    }

    console.error('[verification/engine] Processing failed for document:', doc.id);
    throw new ApiException(
      'Unable to complete document verification. Please check the file and try again.',
      500,
      'VERIFICATION_FAILED'
    );
  }
}
