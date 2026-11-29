import assert from 'node:assert/strict';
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
import { runDemoAnalysis } from '../src/lib/verification/demo-analyzer';
import { sanitizeDocument } from '../src/lib/verification/document-access';
import { sanitizeUser } from '../src/lib/api/helpers';
import { checkRateLimit } from '../src/lib/api/rate-limit';
import {
  createCompensationSchema,
  createFraudReportSchema,
  registerSchema,
  updateConsentSchema,
} from '../src/lib/api/validation';
import { readDb } from '../src/lib/db';
import { GET as getHealth } from '../src/app/api/health/route';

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
