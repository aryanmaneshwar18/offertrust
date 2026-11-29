import type {
  AnalysisFinding,
  DocumentMetadata,
  DomainAnalysis as DbDomainAnalysis,
  EmailAnalysis,
  ExtractedCompensation,
  RiskLevel as DbRiskLevel,
  SimilarDocumentMatch,
  VerificationReportStatus,
} from '@/lib/db/types';

export type VerificationStatus = VerificationReportStatus;

export type RiskLevel = DbRiskLevel;

export type ProcessingStage =
  | 'file_validation'
  | 'sha256_fingerprint'
  | 'text_extraction'
  | 'metadata_inspection'
  | 'entity_extraction'
  | 'duplicate_detection'
  | 'domain_analysis'
  | 'recruiter_verification'
  | 'content_risk_analysis'
  | 'report_generation';

export interface ProcessingStageMeta {
  id: ProcessingStage;
  step: number;
  label: string;
  description: string;
}

export const PROCESSING_STAGES: readonly ProcessingStageMeta[] = [
  {
    id: 'file_validation',
    step: 1,
    label: 'File Integrity & Format Check',
    description: 'Validating file container, MIME signature, and size bounds.',
  },
  {
    id: 'sha256_fingerprint',
    step: 2,
    label: 'SHA-256 Cryptographic Hash',
    description: 'Generating immutable binary digest for tamper detection.',
  },
  {
    id: 'text_extraction',
    step: 3,
    label: 'Document Text Extraction',
    description: 'Extracting textual layers from PDF or visual artifact.',
  },
  {
    id: 'metadata_inspection',
    step: 4,
    label: 'Metadata & Producer Audit',
    description: 'Inspecting authoring tools, creation stamps, and software markers.',
  },
  {
    id: 'entity_extraction',
    step: 5,
    label: 'Offer Entity Parsing',
    description: 'Extracting emails, phones, dates, reference IDs, and compensation.',
  },
  {
    id: 'duplicate_detection',
    step: 6,
    label: 'Fingerprint & Template Matching',
    description: 'Comparing binary hash and Jaccard text similarity against known records.',
  },
  {
    id: 'domain_analysis',
    step: 7,
    label: 'Corporate Domain & Lookalike Check',
    description: 'Evaluating free webmail, disposable providers, and typosquatting.',
  },
  {
    id: 'recruiter_verification',
    step: 8,
    label: 'Organization & Recruiter Registry',
    description: 'Cross-referencing authorized recruiters and verified organizations.',
  },
  {
    id: 'content_risk_analysis',
    step: 9,
    label: 'Heuristic & Fraud Rule Engine',
    description: 'Scanning for fee demands, urgency pressure, and PII harvesting.',
  },
  {
    id: 'report_generation',
    step: 10,
    label: 'Trust Score & Report Sealing',
    description: 'Computing composite risk score and persisting verification report.',
  },
] as const;

export interface StageResult {
  stage: ProcessingStage;
  label: string;
  status: 'completed' | 'skipped' | 'failed';
  durationMs: number;
  details?: string;
}

export interface Finding extends AnalysisFinding {
  source?: string;
}

export interface ExtractedCompensationInfo {
  rawMatches: string[];
  baseSalary?: number;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  frequency?: ExtractedCompensation['frequency'];
  signingBonus?: number;
  equityGrant?: string;
}

export interface ExtractedEntities {
  emails: string[];
  phones: string[];
  dates: string[];
  compensation: ExtractedCompensationInfo;
  companyName: string | null;
  jobTitle: string | null;
  referenceId: string | null;
  joiningDate: string | null;
  offerDate: string | null;
  candidateName: string | null;
  recruiterName: string | null;
}

export interface DomainAnalysis extends DbDomainAnalysis {
  email: string;
  localPart: string;
  isDisposable: boolean;
  roleBasedPrefix: boolean;
  matchedOfficialDomain?: string;
}

export interface DuplicateResult {
  duplicateCount: number;
  exactFileMatch: boolean;
  exactTextMatch: boolean;
  highestSimilarity: number;
  statusLabel: string;
  matches: SimilarDocumentMatch[];
}

export interface VerificationResult {
  documentId: string;
  analysisId: string;
  reportId: string;
  reportCode: string;
  status: VerificationStatus;
  riskScore: number;
  riskLevel: RiskLevel;
  summary: string;
  companyVerified: boolean;
  recruiterVerified: boolean;
  domainVerified: boolean;
  consistencyScore: number;
  completenessScore: number;
  extractedEntities: ExtractedEntities;
  domainAnalysis: DomainAnalysis | null;
  emailAnalysis: EmailAnalysis | null;
  duplicateResult: DuplicateResult;
  metadata: DocumentMetadata;
  findings: Finding[];
  stages: StageResult[];
  processingDurationMs: number;
  limitations: string[];
  recommendedActions: string[];
  createdAt: string;
}
