import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { extractEntities } from '../src/lib/verification/extractors';
import { analyzeDomain } from '../src/lib/verification/domain-analyzer';
import {
  calculateSimilarity,
  generateSHA256,
  generateTextHash,
  normalizeText,
} from '../src/lib/verification/fingerprint';
import { calculateRisk } from '../src/lib/verification/risk-scorer';
import { normalizeRiskScore } from '../src/lib/verification/risk-scorer';
import { runDemoAnalysis } from '../src/lib/verification/demo-analyzer';
import {
  canAccessDocument,
  sanitizeDocument,
} from '../src/lib/verification/document-access';
import {
  MAX_FILE_SIZE_BYTES,
  validateUploadMetadata,
  validateUploadSignature,
} from '../src/lib/verification/upload-validation';
import { resolveSafeUploadPath } from '../src/lib/verification/upload-storage';
import { buildCompensationMarketStats } from '../src/lib/compensation/market-stats';
import { sanitizeUser } from '../src/lib/api/helpers';
import { ApiException, handleApiError } from '../src/lib/api/response';
import { checkRateLimit } from '../src/lib/api/rate-limit';
import {
  createCompensationSchema,
  createFraudReportSchema,
  registerSchema,
  updateConsentSchema,
} from '../src/lib/api/validation';
import { readDb } from '../src/lib/db';
import { getDbFilePath } from '../src/lib/db';
import { seedDatabase } from '../src/lib/db/seed';
import type { CompensationRecord, ConsentRecord } from '../src/lib/db/types';
import { resolveAuthSecret } from '../src/lib/auth/config';
import { GET as getHealth } from '../src/app/api/health/route';

function compensationRecord(
  id: string,
  overrides: Partial<CompensationRecord> = {}
): CompensationRecord {
  return {
    id,
    userId: `user-${id}`,
    jobRole: 'Software Engineer',
    industry: 'Technology',
    location: 'Remote',
    experienceYears: 5,
    companyName: `Company ${id}`,
    salaryMin: 100_000,
    salaryMax: 120_000,
    currency: 'USD',
    compensationType: 'annual',
    additionalComp: null,
    isDemo: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function consentRecord(
  record: CompensationRecord,
  overrides: Partial<ConsentRecord> = {}
): ConsentRecord {
  return {
    id: `consent-${record.id}`,
    compensationId: record.id,
    userId: record.userId,
    shareRole: true,
    shareIndustry: true,
    shareLocation: false,
    shareCompany: false,
    shareExperience: false,
    shareSalaryRange: true,
    isAnonymized: true,
    isPublic: true,
    expiresAt: '2027-01-01T00:00:00.000Z',
    revokedAt: null,
    isDemo: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('OfferTrust Verification Engine & Security Test Suite', () => {
  it('extracts structured entities from realistic offer text', () => {
    const sample = `
      NovaTech Solutions
      Offer Reference: OT-NT-2026-0091
      Date: 2026-11-15
      Dear Alex Rivera,
      We are pleased to offer you the position of Senior Security Engineer in Engineering.
      Annual Salary: $165,000 USD per annum.
      Joining Date: 2026-12-10
      Recruiter: Sarah Chen (sarah.chen@novatech-solutions.example)
      Phone: +1-415-555-0192
    `;

    const entities = extractEntities(sample);
    assert.ok(entities.emails.includes('sarah.chen@novatech-solutions.example'));
    assert.equal(entities.referenceId, 'OT-NT-2026-0091');
    assert.equal(entities.compensation.baseSalary, 165000);
    assert.equal(entities.compensation.currency, 'USD');
    assert.ok(entities.phones.length >= 1);
  });

  it('flags free webmail and typosquatting domains accurately', () => {
    const official = analyzeDomain('hr@novatech.example', ['novatech.example']);
    assert.equal(official.matchesVerifiedOrg, true);
    assert.equal(official.isFreeEmailProvider, false);
    assert.equal(official.isDisposable, false);

    const freeEmail = analyzeDomain('novatech.hr.dept@gmail.com', ['novatech.example']);
    assert.equal(freeEmail.matchesVerifiedOrg, false);
    assert.equal(freeEmail.isFreeEmailProvider, true);

    const lookalike = analyzeDomain('careers@novatech-examp1e.com', ['novatech-example.com']);
    assert.equal(lookalike.matchesVerifiedOrg, false);
    assert.ok(lookalike.riskFlags.length > 0);
  });

  it('computes deterministic SHA-256 fingerprints and text similarity', () => {
    const bufA = Buffer.from('OfferTrust SHA-256 test payload');
    const bufB = Buffer.from('OfferTrust SHA-256 test payload');
    const bufC = Buffer.from('Modified OfferTrust payload');

    assert.equal(generateSHA256(bufA), generateSHA256(bufB));
    assert.notEqual(generateSHA256(bufA), generateSHA256(bufC));

    const norm = normalizeText('  Hello   World\n\nOffer Letter  ');
    assert.equal(norm, 'hello world offer letter');
    assert.equal(generateTextHash('  Hello   World '), generateTextHash('hello world'));

    const simSame = calculateSimilarity('Senior Software Engineer at NovaTech', 'Senior Software Engineer at NovaTech');
    const simDiff = calculateSimilarity('Senior Software Engineer at NovaTech', 'Unrelated marketing flyer text');
    assert.equal(simSame, 1);
    assert.ok(simDiff < 0.3);
  });

  it('normalizes risk-score display values and never presents low risk as proof', () => {
    assert.equal(normalizeRiskScore(0.42), 42);
    assert.equal(normalizeRiskScore(42), 42);
    assert.equal(normalizeRiskScore(140), 100);
    assert.equal(normalizeRiskScore(-4), 0);
    assert.equal(normalizeRiskScore(Number.NaN, 45), 45);

    const lowRisk = calculateRisk([]);
    assert.equal(lowRisk.level, 'low');
    assert.match(lowRisk.summary, /not proof of authenticity/i);
  });

  it('validates upload size, matching file extensions, signatures, and safe storage paths', () => {
    const pdf = { name: 'offer.pdf', size: 8, type: 'application/pdf' };
    const spec = validateUploadMetadata(pdf);
    assert.equal(spec.fileType, 'pdf');
    assert.doesNotThrow(() =>
      validateUploadSignature(Buffer.from('%PDF-1.7'), pdf.type, pdf.size)
    );
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.doesNotThrow(() =>
      validateUploadSignature(pngSignature, 'image/png', pngSignature.length)
    );
    assert.throws(
      () =>
        validateUploadSignature(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]),
          'image/png',
          8
        ),
      (error) =>
        error instanceof ApiException && error.code === 'INVALID_FILE_SIGNATURE'
    );

    assert.throws(
      () => validateUploadMetadata({ ...pdf, name: 'offer.png' }),
      (error) =>
        error instanceof ApiException && error.code === 'UNSUPPORTED_FILE_TYPE'
    );
    assert.throws(
      () => validateUploadMetadata({ ...pdf, size: MAX_FILE_SIZE_BYTES + 1 }),
      (error) => error instanceof ApiException && error.code === 'FILE_TOO_LARGE'
    );
    assert.throws(
      () => validateUploadSignature(Buffer.from('not a pdf'), pdf.type, 9),
      (error) =>
        error instanceof ApiException && error.code === 'INVALID_FILE_SIGNATURE'
    );
    assert.throws(
      () => validateUploadSignature(Buffer.from('%PDF'), pdf.type, 8),
      (error) => error instanceof ApiException && error.code === 'INVALID_FILE_SIZE'
    );

    const safePath = resolveSafeUploadPath('../../outside.pdf');
    assert.ok(
      safePath.startsWith(
        `${path.resolve(process.cwd(), 'data', 'uploads')}${path.sep}`
      )
    );
  });

  it('publishes only consented, non-demo compensation aggregates with k >= 3', () => {
    const records = [
      compensationRecord('one', { salaryMin: 100_000, salaryMax: 120_000 }),
      compensationRecord('two', { salaryMin: 110_000, salaryMax: 130_000 }),
      compensationRecord('three', { salaryMin: 120_000, salaryMax: 140_000 }),
      compensationRecord('demo', {
        salaryMin: 1_000_000,
        salaryMax: 1_200_000,
        isDemo: true,
      }),
      compensationRecord('revoked'),
      compensationRecord('expired'),
      compensationRecord('wrong-owner'),
    ];
    const consents = [
      ...records.map((record) => consentRecord(record)),
      consentRecord(records[4], { revokedAt: '2026-02-01T00:00:00.000Z' }),
      consentRecord(records[5], { expiresAt: '2026-01-01T00:00:00.000Z' }),
      consentRecord(records[6], { userId: 'another-user' }),
    ];

    const stats = buildCompensationMarketStats(records, consents, Date.parse('2026-11-29'));

    assert.equal(stats.totalPublicBenchmarks, 3);
    assert.equal(stats.medianSalary, 120_000);
    assert.equal(stats.averageSalary, 120_000);
    assert.deepEqual(stats.byRole, [
      {
        jobRole: 'Software Engineer',
        count: 3,
        minSalary: 100_000,
        maxSalary: 140_000,
        averageMidpoint: 120_000,
        currency: 'USD',
        compensationType: 'annual',
      },
    ]);
    assert.equal(stats.byIndustry[0]?.count, 3);
    assert.equal(JSON.stringify(stats).includes('Company one'), false);
  });

  it('suppresses small or incomparable compensation cohorts and respects field consent', () => {
    const records = [
      compensationRecord('one'),
      compensationRecord('two'),
    ];
    const consents = records.map((record) =>
      consentRecord(record, { shareRole: false, shareIndustry: false })
    );
    const stats = buildCompensationMarketStats(records, consents);

    assert.equal(stats.totalPublicBenchmarks, 0);
    assert.equal(stats.medianSalary, null);
    assert.equal(stats.averageSalary, null);
    assert.deepEqual(stats.byRole, []);
    assert.deepEqual(stats.byIndustry, []);

    const emptyStats = buildCompensationMarketStats([], []);
    assert.equal(emptyStats.totalPublicBenchmarks, 0);
    assert.equal(emptyStats.currency, null);
  });

  it('fails closed on duplicate consent records and keeps currencies separated', () => {
    const records = [
      compensationRecord('one'),
      compensationRecord('two'),
      compensationRecord('three'),
    ];
    const consents = records.map((record) => consentRecord(record));
    const duplicateConsent = consentRecord(records[0], {
      revokedAt: '2026-03-01T00:00:00.000Z',
    });
    const duplicateStats = buildCompensationMarketStats(
      records,
      [...consents, duplicateConsent],
      Date.parse('2026-11-29')
    );
    assert.equal(duplicateStats.totalPublicBenchmarks, 0);
    assert.deepEqual(duplicateStats.byRole, []);

    const mixedCurrencyStats = buildCompensationMarketStats(
      [
        ...records.slice(0, 2),
        compensationRecord('three-eur', { currency: 'EUR' }),
      ],
      [
        ...consents.slice(0, 2),
        consentRecord(compensationRecord('three-eur', { currency: 'EUR' })),
      ]
    );
    assert.equal(mixedCurrencyStats.medianSalary, null);
    assert.equal(mixedCurrencyStats.averageSalary, null);
    assert.equal(mixedCurrencyStats.currency, null);
    assert.deepEqual(mixedCurrencyStats.byRole, []);
  });

  it('enforces document ownership and reports expected API errors', async () => {
    const document = { uploadedBy: 'owner' };
    assert.equal(
      canAccessDocument(document, { id: 'owner', role: 'candidate' }),
      true
    );
    assert.equal(
      canAccessDocument(document, { id: 'admin', role: 'admin' }),
      true
    );
    assert.equal(
      canAccessDocument(document, { id: 'other', role: 'candidate' }),
      false
    );

    const forbidden = handleApiError(
      new ApiException('Forbidden.', 403, 'FORBIDDEN')
    );
    assert.equal(forbidden.status, 403);
    assert.equal((await forbidden.json()).error.code, 'FORBIDDEN');
    const invalidJson = handleApiError(new SyntaxError('invalid JSON'));
    assert.equal(invalidJson.status, 400);
    assert.equal((await invalidJson.json()).error.code, 'INVALID_JSON');
  });

  it('does not seed demo data in production', async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalVercel = process.env.VERCEL;
    Object.assign(process.env, { NODE_ENV: 'production' });
    Reflect.deleteProperty(process.env, 'VERCEL');

    try {
      assert.notEqual(
        getDbFilePath(),
        `${process.cwd()}\\data\\offertrust-db.json`
      );
      const result = await seedDatabase({ force: true });
      assert.equal(result.seeded, false);
      assert.match(result.reason ?? '', /disabled in production/i);
      assert.ok(Object.values(result.counts).every((count) => count === 0));
    } finally {
      if (originalNodeEnv === undefined) {
        Reflect.deleteProperty(process.env, 'NODE_ENV');
      } else {
        Object.assign(process.env, { NODE_ENV: originalNodeEnv });
      }
      if (originalVercel === undefined) {
        Reflect.deleteProperty(process.env, 'VERCEL');
      } else {
        Object.assign(process.env, { VERCEL: originalVercel });
      }
    }
  });

  it('rejects the development auth secret in production', () => {
    assert.throws(
      () => resolveAuthSecret({ NODE_ENV: 'production' }),
      /AUTH_SECRET or NEXTAUTH_SECRET must be configured in production/
    );
    assert.equal(
      resolveAuthSecret({
        NODE_ENV: 'production',
        AUTH_SECRET: '  configured-secret  ',
      }),
      'configured-secret'
    );
    assert.equal(
      resolveAuthSecret({ NODE_ENV: 'development' }),
      'offertrust-dev-fallback-secret-change-me'
    );
  });

  it('detects recruitment fraud red flags in demo rule-based analyzer', () => {
    const scamText = `
      URGENT! Respond within 24 hours or your offer will be revoked!
      To process your onboarding laptop, please transfer a refundable deposit of $450 via Western Union.
      Send your passport copy and bank account routing number immediately.
    `;

    const findings = runDemoAnalysis(scamText);
    assert.ok(findings.length >= 3);
    assert.ok(
      findings.every(
        (f) => f.source === 'Rule-based Analysis (Demo Mode)' && f.title.length > 0 && f.description.length > 0
      )
    );

    const risk = calculateRisk(findings);
    assert.ok(risk.score >= 0.5);
    assert.ok(risk.level === 'high' || risk.level === 'critical');
  });

  it('enforces strict Zod input validation and privacy-by-default schemas', () => {
    const weakReg = registerSchema.safeParse({
      firstName: 'Test',
      lastName: 'User',
      email: 'test@example.com',
      password: 'password123',
      role: 'candidate',
    });
    assert.equal(weakReg.success, false);

    const adminReg = registerSchema.safeParse({
      firstName: 'Test',
      lastName: 'Admin',
      email: 'admin@example.com',
      password: 'Strong@Password1',
      role: 'admin',
    });
    assert.equal(adminReg.success, false);

    const shortReport = createFraudReportSchema.safeParse({
      reportType: 'fake_offer',
      description: 'scam',
    });
    assert.equal(shortReport.success, false);

    const invalidComp = createCompensationSchema.safeParse({
      jobRole: 'Software Engineer',
      salaryMin: 150000,
      salaryMax: 100000,
      currency: 'USD',
      compensationType: 'annual',
    });
    assert.equal(invalidComp.success, false);

    const validConsent = updateConsentSchema.safeParse({
      consentId: '11111111-1111-4111-8111-000000000001',
      isPublic: false,
      isAnonymized: true,
    });
    assert.equal(validConsent.success, true);
  });

  it('enforces sliding-window rate limiting and data sanitization', () => {
    const key = `test-rate-${Date.now()}`;
    const r1 = checkRateLimit(key, 2, 10_000);
    const r2 = checkRateLimit(key, 2, 10_000);
    const r3 = checkRateLimit(key, 2, 10_000);
    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds >= 1);

    const sanitizedUser = sanitizeUser({
      id: 'u1',
      email: 'user@demo.com',
      passwordHash: '$2a$12$secret',
      role: 'candidate',
      emailVerified: true,
      isActive: true,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      lastLoginAt: null,
    });
    assert.equal('passwordHash' in sanitizedUser, false);

    const sanitizedDoc = sanitizeDocument({
      id: 'd1',
      uploadedBy: 'u1',
      fileName: 'offer.pdf',
      fileType: 'pdf',
      fileSize: 1024,
      storagePath: 'data/uploads/secret-uuid.pdf',
      mimeType: 'application/pdf',
      status: 'analyzed',
      companyName: null,
      recruiterName: null,
      recruiterEmail: null,
      jobTitle: null,
      referenceId: null,
      isDemo: true,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    });
    assert.equal('storagePath' in sanitizedDoc, false);
  });

  it('verifies database seed integrity and /api/health endpoint', async () => {
    const db = await readDb();
    assert.ok(db.users.length >= 4);
    assert.ok(db.organizations.length >= 5);
    assert.ok(db.documents.length >= 10);
    assert.ok(db.fraudReports.length >= 5);

    for (const user of db.users) {
      assert.ok(user.passwordHash.startsWith('$2'));
      assert.notEqual(user.passwordHash, 'Demo@2024!');
    }

    const res = await getHealth();
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string; database: string };
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'ready');
  });
});
