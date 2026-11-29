import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { createEmptyDatabase, getDbFilePath, readDb, writeDb } from './index';
import type {
  Appeal,
  AuditLog,
  CompensationRecord,
  ConsentRecord,
  DatabaseSchema,
  Document,
  DocumentAnalysis,
  DocumentFingerprint,
  Evidence,
  FraudReport,
  Notification,
  Organization,
  OrganizationVerification,
  Recruiter,
  User,
  UserProfile,
  VerificationReport,
} from './types';

export interface SeedOptions {
  force?: boolean;
}

export interface SeedResult {
  seeded: boolean;
  reason?: string;
  dbPath: string;
  counts: Record<keyof DatabaseSchema, number>;
}

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function isoDaysAgo(days: number, hoursOffset = 0): string {
  const date = new Date(Date.now() - days * 86_400_000 - hoursOffset * 3_600_000);
  return date.toISOString();
}

function isoDaysFromNow(days: number): string {
  const date = new Date(Date.now() + days * 86_400_000);
  return date.toISOString();
}

const DEMO_IDS = {
  users: {
    candidate: '11111111-1111-4111-8111-000000000001',
    hr: '11111111-1111-4111-8111-000000000002',
    company: '11111111-1111-4111-8111-000000000003',
    admin: '11111111-1111-4111-8111-000000000004',
  },
  orgs: {
    novaTech: '22222222-2222-4222-8222-000000000001',
    apexDigital: '22222222-2222-4222-8222-000000000002',
    meridian: '22222222-2222-4222-8222-000000000003',
    prism: '22222222-2222-4222-8222-000000000004',
    forge: '22222222-2222-4222-8222-000000000005',
  },
  orgVerifs: {
    novaTech: '23222222-2222-4222-8222-000000000001',
    apexDigital: '23222222-2222-4222-8222-000000000002',
    meridian: '23222222-2222-4222-8222-000000000003',
    prism: '23222222-2222-4222-8222-000000000004',
    forge: '23222222-2222-4222-8222-000000000005',
  },
} as const;

export async function buildSeedData(): Promise<DatabaseSchema> {
  const demoPasswordHash = await bcrypt.hash('Demo@2024!', 10);

  // ============================================================
  // 1. DEMO USERS & PROFILES
  // ============================================================
  const users: User[] = [
    {
      id: DEMO_IDS.users.candidate,
      email: 'candidate@demo.com',
      passwordHash: demoPasswordHash,
      role: 'candidate',
      emailVerified: true,
      isActive: true,
      isDemo: true,
      createdAt: isoDaysAgo(45),
      updatedAt: isoDaysAgo(1),
      lastLoginAt: isoDaysAgo(0, 2),
    },
    {
      id: DEMO_IDS.users.hr,
      email: 'hr@demo.com',
      passwordHash: demoPasswordHash,
      role: 'hr',
      emailVerified: true,
      isActive: true,
      isDemo: true,
      createdAt: isoDaysAgo(60),
      updatedAt: isoDaysAgo(2),
      lastLoginAt: isoDaysAgo(0, 4),
    },
    {
      id: DEMO_IDS.users.company,
      email: 'company@demo.com',
      passwordHash: demoPasswordHash,
      role: 'company',
      emailVerified: true,
      isActive: true,
      isDemo: true,
      createdAt: isoDaysAgo(75),
      updatedAt: isoDaysAgo(3),
      lastLoginAt: isoDaysAgo(1, 3),
    },
    {
      id: DEMO_IDS.users.admin,
      email: 'admin@demo.com',
      passwordHash: demoPasswordHash,
      role: 'admin',
      emailVerified: true,
      isActive: true,
      isDemo: true,
      createdAt: isoDaysAgo(120),
      updatedAt: isoDaysAgo(0, 1),
      lastLoginAt: isoDaysAgo(0, 1),
    },
  ];

  const userProfiles: UserProfile[] = [
    {
      id: '12111111-1111-4111-8111-000000000001',
      userId: DEMO_IDS.users.candidate,
      firstName: 'Alex',
      lastName: 'Rivera',
      displayName: 'Alex Rivera',
      avatarUrl: null,
      phone: '+1 (415) 890-3412',
      location: 'San Francisco, CA',
      industry: 'Cloud Infrastructure & Software Engineering',
      experience: '5-7',
      bio: 'Senior Full-Stack Engineer evaluating engineering leadership and distributed systems offers.',
      isDemo: true,
      createdAt: isoDaysAgo(45),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: '12111111-1111-4111-8111-000000000002',
      userId: DEMO_IDS.users.hr,
      firstName: 'Sarah',
      lastName: 'Chen',
      displayName: 'Sarah Chen',
      avatarUrl: null,
      phone: '+1 (650) 412-8890',
      location: 'Seattle, WA',
      industry: 'Enterprise Software & Talent Operations',
      experience: '8-10',
      bio: 'Lead Technical Recruiter at NovaTech Solutions managing engineering offer authenticity and recruiter credentials.',
      isDemo: true,
      createdAt: isoDaysAgo(60),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: '12111111-1111-4111-8111-000000000003',
      userId: DEMO_IDS.users.company,
      firstName: 'James',
      lastName: 'Mitchell',
      displayName: 'James Mitchell',
      avatarUrl: null,
      phone: '+1 (212) 555-0194',
      location: 'New York, NY',
      industry: 'Digital Marketing & Enterprise SaaS',
      experience: '10+',
      bio: 'VP of People & Security Compliance overseeing corporate domain verification and hiring authorization.',
      isDemo: true,
      createdAt: isoDaysAgo(75),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: '12111111-1111-4111-8111-000000000004',
      userId: DEMO_IDS.users.admin,
      firstName: 'Priya',
      lastName: 'Sharma',
      displayName: 'Priya Sharma',
      avatarUrl: null,
      phone: '+1 (408) 774-2210',
      location: 'Austin, TX',
      industry: 'Trust & Safety / Employment Fraud Intelligence',
      experience: '10+',
      bio: 'Trust & Safety Lead at OfferTrust reviewing organization attestations, domain disputes, and fraud escalations.',
      isDemo: true,
      createdAt: isoDaysAgo(120),
      updatedAt: isoDaysAgo(0, 1),
    },
  ];

  // ============================================================
  // 2. ORGANIZATIONS & VERIFICATIONS (5 FICTIONAL COMPANIES)
  // ============================================================
  const organizations: Organization[] = [
    {
      id: DEMO_IDS.orgs.novaTech,
      name: 'NovaTech Solutions',
      website: 'https://novatech.io',
      officialDomains: ['novatech.io', 'careers.novatech.io'],
      description:
        'Cloud-native observability and distributed compute platform serving Fortune 500 engineering teams.',
      industry: 'Cloud Infrastructure',
      size: '501-1000',
      contactEmail: 'talent-trust@novatech.io',
      contactPhone: '+1 (415) 700-4400',
      logoUrl: null,
      verificationStatus: 'verified',
      verifiedAt: isoDaysAgo(40),
      verificationMethod: 'domain',
      verifiedBy: DEMO_IDS.users.admin,
      registeredBy: DEMO_IDS.users.hr,
      isDemo: true,
      createdAt: isoDaysAgo(58),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: DEMO_IDS.orgs.apexDigital,
      name: 'Apex Digital Corp',
      website: 'https://apexdigital.com',
      officialDomains: ['apexdigital.com'],
      description:
        'Enterprise performance marketing, programmatic media automation, and conversion analytics firm.',
      industry: 'Digital Marketing & AdTech',
      size: '201-500',
      contactEmail: 'compliance@apexdigital.com',
      contactPhone: '+1 (212) 840-2900',
      logoUrl: null,
      verificationStatus: 'pending',
      verifiedAt: null,
      verificationMethod: 'document',
      verifiedBy: null,
      registeredBy: DEMO_IDS.users.company,
      isDemo: true,
      createdAt: isoDaysAgo(12),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: DEMO_IDS.orgs.meridian,
      name: 'Meridian Systems',
      website: 'https://meridiansys.com',
      officialDomains: ['meridiansys.com', 'meridian-systems.com'],
      description:
        'Zero-trust financial infrastructure and real-time fraud telemetry provider for global payment networks.',
      industry: 'Cybersecurity & FinTech',
      size: '1001-5000',
      contactEmail: 'hr-security@meridiansys.com',
      contactPhone: '+1 (617) 390-8100',
      logoUrl: null,
      verificationStatus: 'verified',
      verifiedAt: isoDaysAgo(90),
      verificationMethod: 'domain',
      verifiedBy: DEMO_IDS.users.admin,
      registeredBy: DEMO_IDS.users.company,
      isDemo: true,
      createdAt: isoDaysAgo(95),
      updatedAt: isoDaysAgo(8),
    },
    {
      id: DEMO_IDS.orgs.prism,
      name: 'Prism Analytics',
      website: 'https://prismanalytics.ai',
      officialDomains: ['prismanalytics.ai'],
      description:
        'Applied predictive analytics and machine learning decisioning workspace for healthcare and retail supply chains.',
      industry: 'Data Science & AI',
      size: '51-200',
      contactEmail: 'people@prismanalytics.ai',
      contactPhone: '+1 (312) 604-1180',
      logoUrl: null,
      verificationStatus: 'incomplete',
      verifiedAt: null,
      verificationMethod: 'domain',
      verifiedBy: null,
      registeredBy: DEMO_IDS.users.company,
      isDemo: true,
      createdAt: isoDaysAgo(20),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: DEMO_IDS.orgs.forge,
      name: 'Forge Dynamics',
      website: 'https://forgedynamics.co',
      officialDomains: ['forgedynamics.co'],
      description:
        'Industrial automation and autonomous warehouse robotics firm. Verification revoked following credential misuse audit.',
      industry: 'Robotics & Automation',
      size: '51-200',
      contactEmail: 'legal@forgedynamics.co',
      contactPhone: '+1 (313) 442-9910',
      logoUrl: null,
      verificationStatus: 'revoked',
      verifiedAt: isoDaysAgo(110),
      verificationMethod: 'manual',
      verifiedBy: DEMO_IDS.users.admin,
      registeredBy: DEMO_IDS.users.company,
      isDemo: true,
      createdAt: isoDaysAgo(115),
      updatedAt: isoDaysAgo(3),
    },
  ];

  const organizationVerifications: OrganizationVerification[] = [
    {
      id: DEMO_IDS.orgVerifs.novaTech,
      organizationId: DEMO_IDS.orgs.novaTech,
      verifierId: DEMO_IDS.users.admin,
      status: 'approved',
      method: 'domain',
      evidence: {
        domainTxtVerified: true,
        dnsRecord: 'offertrust-site-verification=nv_9f83c2a1b47e',
        businessRegistrationId: 'DE-CORP-6849201',
        registrationJurisdiction: 'Delaware, USA',
        officialWebsiteChecked: true,
        notes: 'DNS TXT verified on novatech.io and careers.novatech.io with valid DMARC policy.',
      },
      notes: 'Full domain ownership and corporate registry confirmed.',
      decidedAt: isoDaysAgo(40),
      expiresAt: isoDaysFromNow(325),
      isDemo: true,
      createdAt: isoDaysAgo(43),
    },
    {
      id: DEMO_IDS.orgVerifs.apexDigital,
      organizationId: DEMO_IDS.orgs.apexDigital,
      verifierId: null,
      status: 'in_review',
      method: 'document',
      evidence: {
        domainTxtVerified: false,
        businessRegistrationId: 'NY-DOS-4491082',
        registrationJurisdiction: 'New York, USA',
        officialWebsiteChecked: true,
        submittedDocuments: ['apex-certificate-of-good-standing.pdf'],
        notes: 'Corporate registration uploaded; awaiting DNS TXT record propagation.',
      },
      notes: 'Assigned to Trust & Safety queue for final DNS confirmation.',
      decidedAt: null,
      expiresAt: null,
      isDemo: true,
      createdAt: isoDaysAgo(10),
    },
    {
      id: DEMO_IDS.orgVerifs.meridian,
      organizationId: DEMO_IDS.orgs.meridian,
      verifierId: DEMO_IDS.users.admin,
      status: 'approved',
      method: 'domain',
      evidence: {
        domainTxtVerified: true,
        dnsRecord: 'offertrust-site-verification=ms_3b72d910fe41',
        businessRegistrationId: 'MA-SOC-8821044',
        registrationJurisdiction: 'Massachusetts, USA',
        officialWebsiteChecked: true,
        notes: 'Multi-domain DKIM/SPF/DMARC enforcement verified.',
      },
      notes: 'Enterprise security posture and domain attestation verified.',
      decidedAt: isoDaysAgo(90),
      expiresAt: isoDaysFromNow(275),
      isDemo: true,
      createdAt: isoDaysAgo(93),
    },
    {
      id: DEMO_IDS.orgVerifs.prism,
      organizationId: DEMO_IDS.orgs.prism,
      verifierId: null,
      status: 'pending',
      method: 'domain',
      evidence: {
        domainTxtVerified: false,
        officialWebsiteChecked: true,
        notes: 'DNS TXT challenge issued but not yet detected on prismanalytics.ai.',
      },
      notes: 'Incomplete submission: missing incorporation document and TXT verification.',
      decidedAt: null,
      expiresAt: null,
      isDemo: true,
      createdAt: isoDaysAgo(18),
    },
    {
      id: DEMO_IDS.orgVerifs.forge,
      organizationId: DEMO_IDS.orgs.forge,
      verifierId: DEMO_IDS.users.admin,
      status: 'rejected',
      method: 'manual',
      evidence: {
        domainTxtVerified: false,
        businessRegistrationId: 'MI-LARA-109384',
        registrationJurisdiction: 'Michigan, USA',
        officialWebsiteChecked: false,
        notes: 'Multiple confirmed fraud reports tied to compromised recruiter accounts and unverified sub-vendors.',
      },
      notes: 'Verification revoked pending security remediation and recruiter key rotation.',
      decidedAt: isoDaysAgo(3),
      expiresAt: isoDaysAgo(3),
      isDemo: true,
      createdAt: isoDaysAgo(112),
    },
  ];

  // ============================================================
  // 3. RECRUITERS (10 RECRUITERS ACROSS ORGANIZATIONS)
  // ============================================================
  const recruiters: Recruiter[] = [
    {
      id: '33333333-3333-4333-8333-000000000001',
      userId: DEMO_IDS.users.hr,
      organizationId: DEMO_IDS.orgs.novaTech,
      name: 'Sarah Chen',
      email: 'sarah.chen@novatech.io',
      phone: '+1 (650) 412-8890',
      title: 'Lead Technical Recruiter',
      isAuthorized: true,
      authorizedAt: isoDaysAgo(39),
      authorizedBy: DEMO_IDS.users.admin,
      isDemo: true,
      createdAt: isoDaysAgo(50),
      updatedAt: isoDaysAgo(5),
    },
    {
      id: '33333333-3333-4333-8333-000000000002',
      userId: null,
      organizationId: DEMO_IDS.orgs.novaTech,
      name: 'Marcus Vance',
      email: 'marcus.vance@careers.novatech.io',
      phone: '+1 (415) 700-4419',
      title: 'Staff Engineering Recruiter',
      isAuthorized: true,
      authorizedAt: isoDaysAgo(35),
      authorizedBy: DEMO_IDS.users.hr,
      isDemo: true,
      createdAt: isoDaysAgo(36),
      updatedAt: isoDaysAgo(10),
    },
    {
      id: '33333333-3333-4333-8333-000000000003',
      userId: null,
      organizationId: DEMO_IDS.orgs.novaTech,
      name: 'Elena Rostova',
      email: 'elena.rostova@novatech.io',
      phone: '+1 (415) 700-4432',
      title: 'University & Early Career Lead',
      isAuthorized: true,
      authorizedAt: isoDaysAgo(28),
      authorizedBy: DEMO_IDS.users.hr,
      isDemo: true,
      createdAt: isoDaysAgo(30),
      updatedAt: isoDaysAgo(12),
    },
    {
      id: '33333333-3333-4333-8333-000000000004',
      userId: null,
      organizationId: DEMO_IDS.orgs.meridian,
      name: 'David Park',
      email: 'david.park@meridiansys.com',
      phone: '+1 (617) 390-8122',
      title: 'Principal Security Recruiter',
      isAuthorized: true,
      authorizedAt: isoDaysAgo(85),
      authorizedBy: DEMO_IDS.users.admin,
      isDemo: true,
      createdAt: isoDaysAgo(88),
      updatedAt: isoDaysAgo(15),
    },
    {
      id: '33333333-3333-4333-8333-000000000005',
      userId: null,
      organizationId: DEMO_IDS.orgs.meridian,
      name: 'Hannah Al-Mansoor',
      email: 'hannah.almansoor@meridian-systems.com',
      phone: '+1 (617) 390-8145',
      title: 'Director of Talent Acquisition',
      isAuthorized: true,
      authorizedAt: isoDaysAgo(85),
      authorizedBy: DEMO_IDS.users.admin,
      isDemo: true,
      createdAt: isoDaysAgo(88),
      updatedAt: isoDaysAgo(9),
    },
    {
      id: '33333333-3333-4333-8333-000000000006',
      userId: null,
      organizationId: DEMO_IDS.orgs.apexDigital,
      name: 'Tyler Brooks',
      email: 't.brooks@apexdigital.com',
      phone: '+1 (212) 840-2918',
      title: 'Senior Talent Partner',
      isAuthorized: false,
      authorizedAt: null,
      authorizedBy: null,
      isDemo: true,
      createdAt: isoDaysAgo(11),
      updatedAt: isoDaysAgo(2),
    },
    {
      id: '33333333-3333-4333-8333-000000000007',
      userId: null,
      organizationId: DEMO_IDS.orgs.apexDigital,
      name: 'Nadia Kowalski',
      email: 'nadia.k@apexdigital.com',
      phone: '+1 (212) 840-2924',
      title: 'People Operations Specialist',
      isAuthorized: false,
      authorizedAt: null,
      authorizedBy: null,
      isDemo: true,
      createdAt: isoDaysAgo(10),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: '33333333-3333-4333-8333-000000000008',
      userId: null,
      organizationId: DEMO_IDS.orgs.prism,
      name: 'Liam OConnor',
      email: 'liam@prismanalytics.ai',
      phone: '+1 (312) 604-1195',
      title: 'Head of Talent',
      isAuthorized: false,
      authorizedAt: null,
      authorizedBy: null,
      isDemo: true,
      createdAt: isoDaysAgo(18),
      updatedAt: isoDaysAgo(6),
    },
    {
      id: '33333333-3333-4333-8333-000000000009',
      userId: null,
      organizationId: DEMO_IDS.orgs.forge,
      name: 'Victor Sterling',
      email: 'v.sterling@forgedynamics.co',
      phone: '+1 (313) 442-9940',
      title: 'Contracting Recruiting Lead',
      isAuthorized: false,
      authorizedAt: null,
      authorizedBy: DEMO_IDS.users.admin,
      isDemo: true,
      createdAt: isoDaysAgo(90),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: '33333333-3333-4333-8333-000000000010',
      userId: null,
      organizationId: null,
      name: 'Julian Mercer (Unverified Alias)',
      email: 'hr.novatech.onboarding@gmail.com',
      phone: '+1 (917) 555-0183',
      title: 'Recruitment Coordinator',
      isAuthorized: false,
      authorizedAt: null,
      authorizedBy: null,
      isDemo: true,
      createdAt: isoDaysAgo(4),
      updatedAt: isoDaysAgo(1),
    },
  ];

  // ============================================================
  // 4. DOCUMENTS, FINGERPRINTS, ANALYSIS & VERIFICATION REPORTS (12)
  // ============================================================
  interface DocSeedSpec {
    idx: number;
    uploadedBy: string;
    fileName: string;
    fileType: 'pdf' | 'png' | 'jpg';
    fileSize: number;
    status: Document['status'];
    companyName: string;
    candidateName: string;
    recruiterName: string;
    recruiterEmail: string;
    recruiterPhone: string;
    jobTitle: string;
    department: string;
    referenceId: string;
    salaryMin: number;
    salaryMax: number;
    currency: string;
    signingBonus?: number;
    equityGrant?: string;
    joiningDate: string;
    offerDate: string;
    riskScore: number;
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    consistencyScore: number;
    completenessScore: number;
    duplicateCount: number;
    reportStatus: VerificationReport['status'];
    companyVerified: boolean;
    recruiterVerified: boolean;
    domainVerified: boolean;
    orgId?: string;
    recruiterId?: string;
    domain: string;
    isCorporateDomain: boolean;
    isFreeProvider: boolean;
    lookalikeScore: number;
    lookalikeTarget?: string;
    summary: string;
    extractedText: string;
    findings: DocumentAnalysis['findings'];
    limitations: string[];
    recommendedActions: string[];
    daysAgo: number;
  }

  const docSpecs: DocSeedSpec[] = [
    {
      idx: 1,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'NovaTech_Senior_Distributed_Systems_Offer_2026.pdf',
      fileType: 'pdf',
      fileSize: 248_920,
      status: 'analyzed',
      companyName: 'NovaTech Solutions',
      candidateName: 'Alex Rivera',
      recruiterName: 'Sarah Chen',
      recruiterEmail: 'sarah.chen@novatech.io',
      recruiterPhone: '+1 (650) 412-8890',
      jobTitle: 'Senior Distributed Systems Engineer',
      department: 'Core Observability Platform',
      referenceId: 'NVT-2026-88412',
      salaryMin: 185000,
      salaryMax: 195000,
      currency: 'USD',
      signingBonus: 25000,
      equityGrant: '12,000 RSUs over 4 years (1-year cliff)',
      joiningDate: '2026-12-14',
      offerDate: '2026-11-22',
      riskScore: 0.06,
      riskLevel: 'low',
      consistencyScore: 0.98,
      completenessScore: 0.96,
      duplicateCount: 0,
      reportStatus: 'verified',
      companyVerified: true,
      recruiterVerified: true,
      domainVerified: true,
      orgId: DEMO_IDS.orgs.novaTech,
      recruiterId: recruiters[0].id,
      domain: 'novatech.io',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0,
      summary:
        'Offer letter matches verified organization NovaTech Solutions and authorized Lead Technical Recruiter Sarah Chen on official domain novatech.io.',
      extractedText:
        'NovaTech Solutions Inc. | Official Employment Offer | Candidate: Alex Rivera | Position: Senior Distributed Systems Engineer | Base Compensation: $190,000/yr | Sign-on Bonus: $25,000 | Equity: 12,000 RSUs | Reference ID: NVT-2026-88412 | Signatory: Sarah Chen, sarah.chen@novatech.io.',
      findings: [
        {
          id: 'f-1-1',
          category: 'domain',
          severity: 'info',
          title: 'Official Corporate Domain Confirmed',
          description: 'Sender domain novatech.io matches verified DNS TXT record for NovaTech Solutions.',
          evidence: 'novatech.io -> NovaTech Solutions (Verified)',
        },
        {
          id: 'f-1-2',
          category: 'recruiter',
          severity: 'info',
          title: 'Authorized Recruiter Match',
          description: 'Sarah Chen (sarah.chen@novatech.io) is listed as an active authorized recruiter.',
        },
        {
          id: 'f-1-3',
          category: 'compliance',
          severity: 'info',
          title: 'No Prohibited Payment or Deposit Clauses',
          description: 'Document contains standard at-will employment and background check clauses with zero fee requests.',
        },
      ],
      limitations: [
        'OfferTrust verifies organizational registry, domain ownership, and document integrity; final signature authenticity remains subject to employer portal confirmation.',
      ],
      recommendedActions: [
        'Complete acceptance via NovaTech Solutions official Greenhouse/Workday candidate portal.',
      ],
      daysAgo: 7,
    },
    {
      idx: 2,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'Meridian_Staff_Security_Engineer_Offer.pdf',
      fileType: 'pdf',
      fileSize: 312_450,
      status: 'analyzed',
      companyName: 'Meridian Systems',
      candidateName: 'Alex Rivera',
      recruiterName: 'David Park',
      recruiterEmail: 'david.park@meridiansys.com',
      recruiterPhone: '+1 (617) 390-8122',
      jobTitle: 'Staff Application Security Engineer',
      department: 'Trust Engineering',
      referenceId: 'MRD-OFF-2026-419',
      salaryMin: 205000,
      salaryMax: 215000,
      currency: 'USD',
      signingBonus: 30000,
      equityGrant: '18,500 RSUs over 4 years',
      joiningDate: '2027-01-05',
      offerDate: '2026-11-24',
      riskScore: 0.08,
      riskLevel: 'low',
      consistencyScore: 0.97,
      completenessScore: 0.98,
      duplicateCount: 0,
      reportStatus: 'verified',
      companyVerified: true,
      recruiterVerified: true,
      domainVerified: true,
      orgId: DEMO_IDS.orgs.meridian,
      recruiterId: recruiters[3].id,
      domain: 'meridiansys.com',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0,
      summary:
        'Verified authentic offer template from Meridian Systems issued by authorized Principal Security Recruiter David Park.',
      extractedText:
        'Meridian Systems Corp. | Employment Agreement & Offer | Candidate: Alex Rivera | Title: Staff Application Security Engineer | Base Salary: $210,000 USD | Bonus Target: 15% | Ref: MRD-OFF-2026-419 | Contact: david.park@meridiansys.com.',
      findings: [
        {
          id: 'f-2-1',
          category: 'domain',
          severity: 'info',
          title: 'DKIM & Official Domain Verified',
          description: 'Domain meridiansys.com is verified with strict DMARC enforcement.',
        },
        {
          id: 'f-2-2',
          category: 'metadata',
          severity: 'info',
          title: 'Clean PDF Producer Metadata',
          description: 'Generated via Meridian HR DocuSign Enterprise pipeline with intact digital seal.',
        },
      ],
      limitations: [
        'Direct confirmation with Meridian Systems HR portal is still advised before giving notice to current employer.',
      ],
      recommendedActions: [
        'Verify DocuSign envelope ID directly within your Meridian candidate dashboard.',
      ],
      daysAgo: 5,
    },
    {
      idx: 3,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'NovaTech_Careers_Onboarding_Offer_URGENT.pdf',
      fileType: 'pdf',
      fileSize: 142_880,
      status: 'analyzed',
      companyName: 'NovaTech Solutions',
      candidateName: 'Alex Rivera',
      recruiterName: 'Julian Mercer',
      recruiterEmail: 'hr.novatech.onboarding@gmail.com',
      recruiterPhone: '+1 (917) 555-0183',
      jobTitle: 'Remote Cloud Solutions Architect',
      department: 'Global Remote Operations',
      referenceId: 'NV-FAST-99201',
      salaryMin: 240000,
      salaryMax: 240000,
      currency: 'USD',
      signingBonus: 45000,
      joiningDate: '2026-12-02',
      offerDate: '2026-11-26',
      riskScore: 0.92,
      riskLevel: 'critical',
      consistencyScore: 0.24,
      completenessScore: 0.58,
      duplicateCount: 3,
      reportStatus: 'suspicious',
      companyVerified: true,
      recruiterVerified: false,
      domainVerified: false,
      orgId: DEMO_IDS.orgs.novaTech,
      domain: 'gmail.com',
      isCorporateDomain: false,
      isFreeProvider: true,
      lookalikeScore: 0.88,
      lookalikeTarget: 'novatech.io',
      summary:
        'CRITICAL RISK: Free Gmail sender impersonating NovaTech Solutions, requesting $1,450 refundable home-office equipment deposit via wire/Zelle, and matching 3 known scam templates.',
      extractedText:
        'NOVATECH SOLUTIONS IMMEDIATE OFFER | Congratulations Alex Rivera! Starting Salary: $240,000 + $45,000 Sign-On. Mandatory step: Wire $1,450 vendor deposit for MacBook Pro & VPN token provisioning within 24 hours to secure start date. Reply to hr.novatech.onboarding@gmail.com.',
      findings: [
        {
          id: 'f-3-1',
          category: 'email',
          severity: 'critical',
          title: 'Free Webmail Provider Used for Corporate Offer',
          description: 'NovaTech Solutions only communicates via @novatech.io and @careers.novatech.io, never @gmail.com.',
          evidence: 'hr.novatech.onboarding@gmail.com',
          recommendation: 'Do not reply or send personal identity documents.',
        },
        {
          id: 'f-3-2',
          category: 'compliance',
          severity: 'critical',
          title: 'Advance Equipment Fee / Deposit Demand Detected',
          description: 'Document instructs candidate to transfer $1,450 for laptop and VPN provisioning.',
          evidence: 'Wire $1,450 vendor deposit for MacBook Pro & VPN token provisioning within 24 hours',
        },
        {
          id: 'f-3-3',
          category: 'duplicate',
          severity: 'high',
          title: 'Matches 3 Previously Flagged Scam Templates',
          description: 'Normalized text structure matches known fake offer templates reported in the last 14 days.',
        },
      ],
      limitations: [
        'Analysis reflects document contents and registered NovaTech domain policies.',
      ],
      recommendedActions: [
        'Do NOT send money, gift cards, or SSN/banking details.',
        'Submit a Fraud Report referencing this document to alert NovaTech Trust & Safety.',
        'Contact Sarah Chen at sarah.chen@novatech.io only if you interviewed directly with NovaTech.',
      ],
      daysAgo: 3,
    },
    {
      idx: 4,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'Apex_Digital_Growth_Lead_Offer.pdf',
      fileType: 'pdf',
      fileSize: 198_310,
      status: 'analyzed',
      companyName: 'Apex Digital Corp',
      candidateName: 'Alex Rivera',
      recruiterName: 'Tyler Brooks',
      recruiterEmail: 't.brooks@apexdigital.com',
      recruiterPhone: '+1 (212) 840-2918',
      jobTitle: 'Technical Product Manager - AdTech',
      department: 'Growth Platforms',
      referenceId: 'APX-2026-309',
      salaryMin: 155000,
      salaryMax: 165000,
      currency: 'USD',
      signingBonus: 15000,
      joiningDate: '2027-01-12',
      offerDate: '2026-11-25',
      riskScore: 0.41,
      riskLevel: 'medium',
      consistencyScore: 0.78,
      completenessScore: 0.85,
      duplicateCount: 0,
      reportStatus: 'needs_review',
      companyVerified: false,
      recruiterVerified: false,
      domainVerified: false,
      orgId: DEMO_IDS.orgs.apexDigital,
      recruiterId: recruiters[5].id,
      domain: 'apexdigital.com',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0.05,
      summary:
        'Offer uses corporate domain apexdigital.com and standard employment terms, but Apex Digital Corp organization verification is still pending DNS TXT confirmation.',
      extractedText:
        'Apex Digital Corp | Employment Offer | Candidate: Alex Rivera | Role: Technical Product Manager - AdTech | Base: $160,000 | Signing Bonus: $15,000 | Recruiter: Tyler Brooks (t.brooks@apexdigital.com).',
      findings: [
        {
          id: 'f-4-1',
          category: 'domain',
          severity: 'medium',
          title: 'Organization Verification Pending',
          description: 'Apex Digital Corp has submitted corporate registration, but DNS TXT verification is not yet finalized.',
        },
        {
          id: 'f-4-2',
          category: 'recruiter',
          severity: 'low',
          title: 'Recruiter Authorization Pending Org Approval',
          description: 'Tyler Brooks matches @apexdigital.com, awaiting organization approval.',
        },
      ],
      limitations: [
        'Cannot confirm full authenticity until Apex Digital Corp completes DNS domain verification.',
      ],
      recommendedActions: [
        'Confirm recruiter identity via a scheduled video call or official company switchboard (+1 212 840 2900).',
      ],
      daysAgo: 4,
    },
    {
      idx: 5,
      uploadedBy: DEMO_IDS.users.hr,
      fileName: 'NovaTech_ML_Infrastructure_Offer_Sample.pdf',
      fileType: 'pdf',
      fileSize: 264_100,
      status: 'analyzed',
      companyName: 'NovaTech Solutions',
      candidateName: 'Jordan Vance',
      recruiterName: 'Marcus Vance',
      recruiterEmail: 'marcus.vance@careers.novatech.io',
      recruiterPhone: '+1 (415) 700-4419',
      jobTitle: 'Staff ML Infrastructure Engineer',
      department: 'AI Compute',
      referenceId: 'NVT-2026-88450',
      salaryMin: 215000,
      salaryMax: 225000,
      currency: 'USD',
      signingBonus: 35000,
      equityGrant: '16,000 RSUs over 4 years',
      joiningDate: '2027-01-18',
      offerDate: '2026-11-23',
      riskScore: 0.05,
      riskLevel: 'low',
      consistencyScore: 0.99,
      completenessScore: 0.98,
      duplicateCount: 0,
      reportStatus: 'verified',
      companyVerified: true,
      recruiterVerified: true,
      domainVerified: true,
      orgId: DEMO_IDS.orgs.novaTech,
      recruiterId: recruiters[1].id,
      domain: 'careers.novatech.io',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0,
      summary:
        'Authentic NovaTech Solutions offer issued on verified subdomain careers.novatech.io by authorized recruiter Marcus Vance.',
      extractedText:
        'NovaTech Solutions Inc. | Offer Letter | Candidate: Jordan Vance | Position: Staff ML Infrastructure Engineer | Base Salary: $220,000 | Sign-on: $35,000 | Ref: NVT-2026-88450.',
      findings: [
        {
          id: 'f-5-1',
          category: 'domain',
          severity: 'info',
          title: 'Verified Subdomain Match',
          description: 'careers.novatech.io is an officially registered domain of NovaTech Solutions.',
        },
      ],
      limitations: [
        'Baseline HR audit sample verified against internal template hash.',
      ],
      recommendedActions: ['No further action required; record archived for audit trail.'],
      daysAgo: 6,
    },
    {
      idx: 6,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'Meridian_Systems_Lookalike_Domain_Offer.png',
      fileType: 'png',
      fileSize: 486_200,
      status: 'analyzed',
      companyName: 'Meridian Systems',
      candidateName: 'Taylor Brooks',
      recruiterName: 'Hannah Al-Mansoor',
      recruiterEmail: 'hannah@meridian-systms-hr.com',
      recruiterPhone: '+1 (786) 555-0144',
      jobTitle: 'Senior FinTech Compliance Analyst',
      department: 'Risk Advisory',
      referenceId: 'MRD-902-FAKE',
      salaryMin: 175000,
      salaryMax: 175000,
      currency: 'USD',
      joiningDate: '2026-12-08',
      offerDate: '2026-11-27',
      riskScore: 0.89,
      riskLevel: 'critical',
      consistencyScore: 0.31,
      completenessScore: 0.62,
      duplicateCount: 2,
      reportStatus: 'suspicious',
      companyVerified: true,
      recruiterVerified: false,
      domainVerified: false,
      orgId: DEMO_IDS.orgs.meridian,
      domain: 'meridian-systms-hr.com',
      isCorporateDomain: false,
      isFreeProvider: false,
      lookalikeScore: 0.93,
      lookalikeTarget: 'meridian-systems.com',
      summary:
        'CRITICAL RISK: Typosquatted lookalike domain "meridian-systms-hr.com" impersonating verified company Meridian Systems and recruiter Hannah Al-Mansoor.',
      extractedText:
        'Meridian Systems Offer Letter (Screenshot) | Candidate: Taylor Brooks | Role: Senior FinTech Compliance Analyst | Salary: $175,000 | Reply to hannah@meridian-systms-hr.com with passport scan and bank routing number for direct deposit pre-check.',
      findings: [
        {
          id: 'f-6-1',
          category: 'domain',
          severity: 'critical',
          title: 'Typosquatted Lookalike Domain Detected',
          description: 'Domain meridian-systms-hr.com closely mimics official domain meridian-systems.com (registered 9 days ago).',
          evidence: 'meridian-systms-hr.com vs meridian-systems.com',
        },
        {
          id: 'f-6-2',
          category: 'content',
          severity: 'high',
          title: 'Premature Sensitive PII Request',
          description: 'Requests passport scan and bank routing number via email prior to secure HR portal onboarding.',
        },
        {
          id: 'f-6-3',
          category: 'metadata',
          severity: 'medium',
          title: 'Screenshot Image Without Verifiable PDF Signature',
          description: 'Uploaded PNG shows pixel compression artifacts around company letterhead.',
        },
      ],
      limitations: [
        'OCR extraction on raster PNG image; verify original email headers (.eml) if available.',
      ],
      recommendedActions: [
        'Do NOT transmit passport or banking details to meridian-systms-hr.com.',
        'Contact Meridian Systems legitimate security team at hr-security@meridiansys.com.',
      ],
      daysAgo: 2,
    },
    {
      idx: 7,
      uploadedBy: DEMO_IDS.users.company,
      fileName: 'Prism_Analytics_Data_Scientist_Offer.pdf',
      fileType: 'pdf',
      fileSize: 184_550,
      status: 'analyzed',
      companyName: 'Prism Analytics',
      candidateName: 'Morgan Patel',
      recruiterName: 'Liam OConnor',
      recruiterEmail: 'liam@prismanalytics.ai',
      recruiterPhone: '+1 (312) 604-1195',
      jobTitle: 'Senior Data Scientist',
      department: 'Predictive Modeling',
      referenceId: 'PRS-2026-118',
      salaryMin: 162000,
      salaryMax: 172000,
      currency: 'USD',
      signingBonus: 10000,
      joiningDate: '2027-01-19',
      offerDate: '2026-11-21',
      riskScore: 0.48,
      riskLevel: 'medium',
      consistencyScore: 0.72,
      completenessScore: 0.79,
      duplicateCount: 0,
      reportStatus: 'unable_to_verify',
      companyVerified: false,
      recruiterVerified: false,
      domainVerified: false,
      orgId: DEMO_IDS.orgs.prism,
      recruiterId: recruiters[7].id,
      domain: 'prismanalytics.ai',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0.04,
      summary:
        'Prism Analytics has an incomplete organization verification profile. No overt scam indicators found, but domain ownership is unconfirmed.',
      extractedText:
        'Prism Analytics AI | Offer of Employment | Candidate: Morgan Patel | Role: Senior Data Scientist | Base: $168,000 | Ref: PRS-2026-118 | Recruiter: Liam OConnor (liam@prismanalytics.ai).',
      findings: [
        {
          id: 'f-7-1',
          category: 'domain',
          severity: 'medium',
          title: 'Incomplete Organization Verification',
          description: 'Prism Analytics has not yet completed DNS TXT challenge or submitted corporate registration docs.',
        },
        {
          id: 'f-7-2',
          category: 'content',
          severity: 'info',
          title: 'Standard Offer Compensation & Terms',
          description: 'Compensation aligns with market benchmarks for Chicago/Remote Data Science roles.',
        },
      ],
      limitations: [
        'Unable to attest organizational identity until Prism Analytics completes verification.',
      ],
      recommendedActions: [
        'Ask Prism Analytics HR to complete domain TXT verification on OfferTrust.',
      ],
      daysAgo: 8,
    },
    {
      idx: 8,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'Forge_Dynamics_Robotics_Offer_Letter.pdf',
      fileType: 'pdf',
      fileSize: 215_900,
      status: 'analyzed',
      companyName: 'Forge Dynamics',
      candidateName: 'Alex Rivera',
      recruiterName: 'Victor Sterling',
      recruiterEmail: 'v.sterling@forgedynamics.co',
      recruiterPhone: '+1 (313) 442-9940',
      jobTitle: 'Embedded Systems Engineer',
      department: 'Warehouse Robotics',
      referenceId: 'FRG-2026-771',
      salaryMin: 150000,
      salaryMax: 165000,
      currency: 'USD',
      joiningDate: '2026-12-20',
      offerDate: '2026-11-26',
      riskScore: 0.79,
      riskLevel: 'high',
      consistencyScore: 0.54,
      completenessScore: 0.74,
      duplicateCount: 1,
      reportStatus: 'suspicious',
      companyVerified: false,
      recruiterVerified: false,
      domainVerified: false,
      orgId: DEMO_IDS.orgs.forge,
      recruiterId: recruiters[8].id,
      domain: 'forgedynamics.co',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0.12,
      summary:
        'HIGH RISK: Issuing organization Forge Dynamics currently has REVOKED verification status due to active fraud investigation and recruiter authorization suspension.',
      extractedText:
        'Forge Dynamics | Offer Letter | Candidate: Alex Rivera | Title: Embedded Systems Engineer | Salary: $158,000 | Contact: Victor Sterling (v.sterling@forgedynamics.co) | Note: Training certification fee $350 reimbursed on first paycheck.',
      findings: [
        {
          id: 'f-8-1',
          category: 'domain',
          severity: 'critical',
          title: 'Organization Verification Revoked',
          description: 'Forge Dynamics verification was revoked by OfferTrust Trust & Safety 3 days ago.',
        },
        {
          id: 'f-8-2',
          category: 'compliance',
          severity: 'high',
          title: 'Reimbursable Training Fee Clause',
          description: 'Offer mentions a $350 upfront training certification fee to be reimbursed later.',
        },
      ],
      limitations: [
        'Forge Dynamics has an open appeal on their revocation; status may change upon remediation.',
      ],
      recommendedActions: [
        'Do not pay any upfront training or certification fees.',
        'Wait for official resolution of Forge Dynamics verification status before proceeding.',
      ],
      daysAgo: 2,
    },
    {
      idx: 9,
      uploadedBy: DEMO_IDS.users.hr,
      fileName: 'NovaTech_Frontend_Staff_Engineer_Offer.pdf',
      fileType: 'pdf',
      fileSize: 238_400,
      status: 'analyzed',
      companyName: 'NovaTech Solutions',
      candidateName: 'Casey Lin',
      recruiterName: 'Elena Rostova',
      recruiterEmail: 'elena.rostova@novatech.io',
      recruiterPhone: '+1 (415) 700-4432',
      jobTitle: 'Staff Frontend Architect',
      department: 'Developer Experience',
      referenceId: 'NVT-2026-88504',
      salaryMin: 190000,
      salaryMax: 200000,
      currency: 'USD',
      signingBonus: 20000,
      equityGrant: '11,000 RSUs over 4 years',
      joiningDate: '2027-01-11',
      offerDate: '2026-11-24',
      riskScore: 0.07,
      riskLevel: 'low',
      consistencyScore: 0.96,
      completenessScore: 0.97,
      duplicateCount: 0,
      reportStatus: 'verified',
      companyVerified: true,
      recruiterVerified: true,
      domainVerified: true,
      orgId: DEMO_IDS.orgs.novaTech,
      recruiterId: recruiters[2].id,
      domain: 'novatech.io',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0,
      summary:
        'Offer verified against NovaTech Solutions corporate domain and authorized recruiter Elena Rostova.',
      extractedText:
        'NovaTech Solutions Inc. | Official Offer | Candidate: Casey Lin | Role: Staff Frontend Architect | Base: $195,000 | Bonus: $20,000 | Ref: NVT-2026-88504.',
      findings: [
        {
          id: 'f-9-1',
          category: 'recruiter',
          severity: 'info',
          title: 'Authorized Recruiter Confirmed',
          description: 'Elena Rostova is verified under NovaTech Solutions.',
        },
      ],
      limitations: ['Standard automated verification checks completed.'],
      recommendedActions: ['Proceed via official NovaTech onboarding portal.'],
      daysAgo: 4,
    },
    {
      idx: 10,
      uploadedBy: DEMO_IDS.users.candidate,
      fileName: 'Unknown_Startup_Crypto_Payroll_Offer.jpg',
      fileType: 'jpg',
      fileSize: 318_700,
      status: 'analyzed',
      companyName: 'Apex Digital Global LLC',
      candidateName: 'Alex Rivera',
      recruiterName: 'Brian Matthews',
      recruiterEmail: 'apex.recruitment.desk@proton.me',
      recruiterPhone: '+1 (305) 555-0166',
      jobTitle: 'Senior Full-Stack Web3 Developer',
      department: 'Remote Treasury',
      referenceId: 'APX-USDT-402',
      salaryMin: 260000,
      salaryMax: 260000,
      currency: 'USD',
      joiningDate: '2026-12-01',
      offerDate: '2026-11-28',
      riskScore: 0.87,
      riskLevel: 'critical',
      consistencyScore: 0.28,
      completenessScore: 0.51,
      duplicateCount: 2,
      reportStatus: 'suspicious',
      companyVerified: false,
      recruiterVerified: false,
      domainVerified: false,
      domain: 'proton.me',
      isCorporateDomain: false,
      isFreeProvider: true,
      lookalikeScore: 0.74,
      lookalikeTarget: 'apexdigital.com',
      summary:
        'CRITICAL RISK: Anonymous ProtonMail contact impersonating Apex Digital, unusually inflated $260k compensation with immediate start and mandatory wallet verification deposit.',
      extractedText:
        'Apex Digital Global LLC | Urgent Offer | $260,000/yr paid biweekly | Must download custom onboarding client and fund test wallet with 0.15 ETH for payroll verification. Contact apex.recruitment.desk@proton.me.',
      findings: [
        {
          id: 'f-10-1',
          category: 'email',
          severity: 'critical',
          title: 'Anonymous ProtonMail Address Used for HR',
          description: 'Legitimate Apex Digital Corp contacts use @apexdigital.com, not @proton.me.',
        },
        {
          id: 'f-10-2',
          category: 'compliance',
          severity: 'critical',
          title: 'Cryptocurrency Wallet Deposit / Malware Risk',
          description: 'Instructs candidate to download custom client and fund a crypto wallet.',
        },
      ],
      limitations: ['Image quality moderate; full headers not supplied.'],
      recommendedActions: [
        'Do NOT download any executable onboarding client or transfer cryptocurrency.',
        'Report immediately via OfferTrust Fraud Center.',
      ],
      daysAgo: 1,
    },
    {
      idx: 11,
      uploadedBy: DEMO_IDS.users.company,
      fileName: 'Apex_Digital_Account_Director_Offer.pdf',
      fileType: 'pdf',
      fileSize: 204_120,
      status: 'analyzed',
      companyName: 'Apex Digital Corp',
      candidateName: 'Riley Foster',
      recruiterName: 'Nadia Kowalski',
      recruiterEmail: 'nadia.k@apexdigital.com',
      recruiterPhone: '+1 (212) 840-2924',
      jobTitle: 'Enterprise Account Director',
      department: 'Client Partnerships',
      referenceId: 'APX-2026-341',
      salaryMin: 140000,
      salaryMax: 150000,
      currency: 'USD',
      signingBonus: 12000,
      joiningDate: '2027-01-11',
      offerDate: '2026-11-27',
      riskScore: 0.36,
      riskLevel: 'medium',
      consistencyScore: 0.82,
      completenessScore: 0.88,
      duplicateCount: 0,
      reportStatus: 'needs_review',
      companyVerified: false,
      recruiterVerified: false,
      domainVerified: false,
      orgId: DEMO_IDS.orgs.apexDigital,
      recruiterId: recruiters[6].id,
      domain: 'apexdigital.com',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0.02,
      summary:
        'Clean offer structure on apexdigital.com, awaiting final completion of Apex Digital Corp verification.',
      extractedText:
        'Apex Digital Corp | Employment Offer | Candidate: Riley Foster | Title: Enterprise Account Director | Base: $145,000 + OTE | Ref: APX-2026-341.',
      findings: [
        {
          id: 'f-11-1',
          category: 'domain',
          severity: 'medium',
          title: 'Organization Verification In Review',
          description: 'Apex Digital Corp verification is in review; once approved this offer will clear automatically.',
        },
      ],
      limitations: ['Awaiting final DNS check on apexdigital.com.'],
      recommendedActions: ['Verify with Apex Digital HR once organization badge is active.'],
      daysAgo: 1,
    },
    {
      idx: 12,
      uploadedBy: DEMO_IDS.users.hr,
      fileName: 'Meridian_Cloud_Platform_Engineer_Offer.pdf',
      fileType: 'pdf',
      fileSize: 291_800,
      status: 'analyzed',
      companyName: 'Meridian Systems',
      candidateName: 'Devon Morales',
      recruiterName: 'Hannah Al-Mansoor',
      recruiterEmail: 'hannah.almansoor@meridian-systems.com',
      recruiterPhone: '+1 (617) 390-8145',
      jobTitle: 'Senior Cloud Platform Engineer',
      department: 'Payments Core',
      referenceId: 'MRD-OFF-2026-447',
      salaryMin: 188000,
      salaryMax: 196000,
      currency: 'USD',
      signingBonus: 22000,
      equityGrant: '14,000 RSUs over 4 years',
      joiningDate: '2027-01-19',
      offerDate: '2026-11-28',
      riskScore: 0.05,
      riskLevel: 'low',
      consistencyScore: 0.98,
      completenessScore: 0.99,
      duplicateCount: 0,
      reportStatus: 'verified',
      companyVerified: true,
      recruiterVerified: true,
      domainVerified: true,
      orgId: DEMO_IDS.orgs.meridian,
      recruiterId: recruiters[4].id,
      domain: 'meridian-systems.com',
      isCorporateDomain: true,
      isFreeProvider: false,
      lookalikeScore: 0,
      summary:
        'Fully verified Meridian Systems offer issued by authorized Director of Talent Acquisition Hannah Al-Mansoor.',
      extractedText:
        'Meridian Systems Corp. | Offer Letter | Candidate: Devon Morales | Role: Senior Cloud Platform Engineer | Base: $192,000 | Sign-on: $22,000 | Ref: MRD-OFF-2026-447.',
      findings: [
        {
          id: 'f-12-1',
          category: 'domain',
          severity: 'info',
          title: 'Secondary Official Domain Verified',
          description: 'meridian-systems.com is verified alongside primary domain meridiansys.com.',
        },
      ],
      limitations: ['Standard verification attestation completed.'],
      recommendedActions: ['Proceed with standard Meridian Systems onboarding.'],
      daysAgo: 1,
    },
  ];

  const documents: Document[] = [];
  const documentFingerprints: DocumentFingerprint[] = [];
  const documentAnalysis: DocumentAnalysis[] = [];
  const verificationReports: VerificationReport[] = [];

  for (const spec of docSpecs) {
    const padded = String(spec.idx).padStart(4, '0');
    const docId = `44444444-4444-4444-8444-00000000${padded}`;
    const fpId = `45444444-4444-4444-8444-00000000${padded}`;
    const analysisId = `46444444-4444-4444-8444-00000000${padded}`;
    const reportId = `47444444-4444-4444-8444-00000000${padded}`;
    const createdAt = isoDaysAgo(spec.daysAgo, spec.idx % 5);

    documents.push({
      id: docId,
      uploadedBy: spec.uploadedBy,
      fileName: spec.fileName,
      fileType: spec.fileType,
      fileSize: spec.fileSize,
      storagePath: `uploads/demo/${docId}.${spec.fileType}`,
      mimeType:
        spec.fileType === 'pdf'
          ? 'application/pdf'
          : spec.fileType === 'png'
          ? 'image/png'
          : 'image/jpeg',
      status: spec.status,
      companyName: spec.companyName,
      recruiterName: spec.recruiterName,
      recruiterEmail: spec.recruiterEmail,
      jobTitle: spec.jobTitle,
      referenceId: spec.referenceId,
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
    });

    const normalizedText = spec.extractedText.toLowerCase().replace(/\s+/g, ' ').trim();
    documentFingerprints.push({
      id: fpId,
      documentId: docId,
      sha256Hash: sha256(`${docId}:${spec.fileName}:${spec.fileSize}`),
      normalizedTextHash: sha256(normalizedText),
      contentLength: spec.extractedText.length,
      extractedText: spec.extractedText,
      metadata:
        spec.fileType === 'pdf'
          ? {
              pageCount: 3,
              author: spec.riskLevel === 'critical' ? 'Unknown PDF Editor' : `${spec.companyName} People Ops`,
              creator: spec.riskLevel === 'critical' ? 'Canva / Free PDF Merger' : 'DocuSign Enterprise',
              producer: spec.riskLevel === 'critical' ? 'iLovePDF Web' : 'Adobe PDF Library 17.0',
              creationDate: spec.offerDate,
              pdfVersion: '1.7',
              hasDigitalSignature: spec.riskLevel === 'low',
              suspiciousSoftware: spec.riskLevel === 'critical' ? ['iLovePDF Web'] : [],
            }
          : {
              imageDimensions: { width: 1240, height: 1754 },
              suspiciousSoftware: ['Screenshot / Raster Export'],
            },
      isDemo: true,
      createdAt,
    });

    documentAnalysis.push({
      id: analysisId,
      documentId: docId,
      extractedCompanyName: spec.companyName,
      extractedCandidateName: spec.candidateName,
      extractedJobTitle: spec.jobTitle,
      extractedDepartment: spec.department,
      extractedRecruiterName: spec.recruiterName,
      extractedRecruiterEmail: spec.recruiterEmail,
      extractedPhone: spec.recruiterPhone,
      extractedCompensation: {
        baseSalary: Math.round((spec.salaryMin + spec.salaryMax) / 2),
        salaryMin: spec.salaryMin,
        salaryMax: spec.salaryMax,
        currency: spec.currency,
        frequency: 'annual',
        signingBonus: spec.signingBonus,
        equityGrant: spec.equityGrant,
      },
      extractedJoiningDate: spec.joiningDate,
      extractedOfferDate: spec.offerDate,
      extractedReferenceId: spec.referenceId,
      overallRiskScore: spec.riskScore,
      riskLevel: spec.riskLevel,
      findings: spec.findings,
      consistencyScore: spec.consistencyScore,
      completenessScore: spec.completenessScore,
      duplicateCount: spec.duplicateCount,
      similarDocuments:
        spec.duplicateCount > 0
          ? [
              {
                documentId:
                  spec.idx === 3
                    ? '44444444-4444-4444-8444-000000000010'
                    : '44444444-4444-4444-8444-000000000003',
                fileName:
                  spec.idx === 3
                    ? 'Unknown_Startup_Crypto_Payroll_Offer.jpg'
                    : 'NovaTech_Careers_Onboarding_Offer_URGENT.pdf',
                similarityScore: 0.84,
                matchType: 'template_structure',
                matchedAt: createdAt,
              },
            ]
          : [],
      domainAnalysis: {
        domain: spec.domain,
        isCorporateDomain: spec.isCorporateDomain,
        isFreeEmailProvider: spec.isFreeProvider,
        matchesVerifiedOrg: spec.domainVerified,
        matchedOrganizationId: spec.orgId,
        matchedOrganizationName: spec.companyName,
        lookalikeScore: spec.lookalikeScore,
        lookalikeTarget: spec.lookalikeTarget,
        hasValidMx: true,
        hasValidSpf: spec.riskLevel !== 'critical',
        domainAgeDays: spec.riskLevel === 'critical' ? 9 : 1420,
        riskFlags:
          spec.riskLevel === 'critical'
            ? ['Unverified sender domain', 'High similarity to known corporate brand']
            : [],
      },
      emailAnalysis: {
        email: spec.recruiterEmail,
        localPart: spec.recruiterEmail.split('@')[0],
        domain: spec.domain,
        isFreeProvider: spec.isFreeProvider,
        isDisposable: false,
        matchesAuthorizedRecruiter: spec.recruiterVerified,
        recruiterId: spec.recruiterId,
        roleBasedPrefix:
          spec.recruiterEmail.startsWith('hr.') ||
          spec.recruiterEmail.startsWith('apex.'),
        riskFlags: spec.recruiterVerified
          ? []
          : ['Sender email is not linked to an authorized recruiter'],
      },
      aiAnalysis: {
        summary: spec.summary,
        authenticityAssessment:
          spec.riskLevel === 'low'
            ? 'likely_authentic'
            : spec.riskLevel === 'medium'
            ? 'inconclusive'
            : 'likely_fraudulent',
        redFlags: spec.findings
          .filter((f) => f.severity === 'high' || f.severity === 'critical')
          .map((f) => f.title),
        positiveSignals: spec.findings
          .filter((f) => f.severity === 'info')
          .map((f) => f.title),
        toneAnalysis:
          spec.riskLevel === 'critical'
            ? 'High urgency with coercive 24-hour payment deadline.'
            : 'Professional, standard corporate HR legal language.',
        unusualClauses:
          spec.riskLevel === 'critical' || spec.riskLevel === 'high'
            ? ['Upfront equipment/training deposit clause']
            : [],
      },
      aiProvider: 'offertrust-heuristic-v1',
      aiConfidence: spec.riskLevel === 'low' || spec.riskLevel === 'critical' ? 0.94 : 0.78,
      processingStages: [
        { stage: 'sha256_fingerprint', status: 'completed', durationMs: 14 },
        { stage: 'text_extraction', status: 'completed', durationMs: 185 },
        { stage: 'domain_reputation', status: 'completed', durationMs: 92 },
        { stage: 'recruiter_registry', status: 'completed', durationMs: 38 },
        { stage: 'risk_scoring', status: 'completed', durationMs: 64 },
      ],
      processingDuration: 393,
      analysisVersion: '1.0',
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
    });

    verificationReports.push({
      id: reportId,
      documentId: docId,
      userId: spec.uploadedBy,
      reportCode: `OT-2026-${1000 + spec.idx}`,
      status: spec.reportStatus,
      summary: spec.summary,
      companyVerified: spec.companyVerified,
      recruiterVerified: spec.recruiterVerified,
      domainVerified: spec.domainVerified,
      documentIntegrity: {
        sha256Verified: true,
        hasMetadataAnomalies: spec.riskLevel === 'critical',
        metadataNotes:
          spec.riskLevel === 'critical'
            ? ['PDF/image generated by consumer web editor rather than enterprise HR platform']
            : ['Metadata consistent with corporate HR authoring tools'],
        textExtractionQuality: spec.fileType === 'pdf' ? 'high' : 'medium',
        tamperingIndicators:
          spec.riskLevel === 'critical' ? ['Unverified signatory block', 'Urgency coercion pattern'] : [],
      },
      duplicateStatus:
        spec.duplicateCount > 0 ? `${spec.duplicateCount}_template_matches` : 'unique',
      evidenceChecklist: [
        {
          id: `chk-${spec.idx}-1`,
          label: 'Company Verification Status',
          status: spec.companyVerified ? 'passed' : spec.riskLevel === 'medium' ? 'warning' : 'failed',
          detail: spec.companyVerified
            ? `${spec.companyName} is a verified organization on OfferTrust.`
            : `${spec.companyName} is not currently verified.`,
        },
        {
          id: `chk-${spec.idx}-2`,
          label: 'Sender Domain Authenticity',
          status: spec.domainVerified ? 'passed' : 'failed',
          detail: `Evaluated domain: ${spec.domain}`,
        },
        {
          id: `chk-${spec.idx}-3`,
          label: 'Recruiter Authorization',
          status: spec.recruiterVerified ? 'passed' : spec.riskLevel === 'medium' ? 'warning' : 'failed',
          detail: spec.recruiterVerified
            ? `${spec.recruiterName} (${spec.recruiterEmail}) is an authorized recruiter.`
            : `${spec.recruiterEmail} is not an authorized recruiter.`,
        },
        {
          id: `chk-${spec.idx}-4`,
          label: 'Zero Upfront Fee Compliance',
          status:
            spec.riskLevel === 'critical' || spec.riskLevel === 'high' ? 'failed' : 'passed',
          detail:
            spec.riskLevel === 'critical' || spec.riskLevel === 'high'
              ? 'Detected request for advance payment, deposit, or crypto transfer.'
              : 'No upfront fees or financial transfer requests found.',
        },
      ],
      limitations: spec.limitations,
      recommendedActions: spec.recommendedActions,
      isDemo: true,
      createdAt,
    });
  }

  // ============================================================
  // 5. FRAUD REPORTS, EVIDENCE & APPEALS (6 FRAUD REPORTS)
  // ============================================================
  const fraudReports: FraudReport[] = [
    {
      id: '55555555-5555-4555-8555-000000000001',
      reporterId: DEMO_IDS.users.candidate,
      reportType: 'payment_request',
      companyName: 'NovaTech Solutions',
      recruiterName: 'Julian Mercer',
      contactInfo: 'hr.novatech.onboarding@gmail.com | +1 (917) 555-0183',
      emailDomain: 'gmail.com',
      websiteUrl: 'https://novatech-careers-portal.example.com',
      description:
        'Received an urgent remote Cloud Architect offer claiming to be from NovaTech Solutions via a Gmail address. Asked for a $1,450 refundable wire deposit to cover a MacBook Pro and hardware VPN token before onboarding.',
      evidence: {
        urls: ['https://novatech-careers-portal.example.com'],
        requestedAmount: '$1,450 USD',
        paymentMethod: 'Wire Transfer / Zelle',
        attachmentNames: ['NovaTech_Careers_Onboarding_Offer_URGENT.pdf'],
        additionalNotes: 'Verified with OfferTrust that NovaTech Solutions only uses @novatech.io.',
      },
      incidentDate: isoDaysAgo(3).slice(0, 10),
      status: 'evidence_confirmed',
      isAnonymous: false,
      consentToShare: true,
      reviewerId: DEMO_IDS.users.admin,
      reviewNotes:
        'Confirmed brand impersonation against verified org NovaTech Solutions. Gmail alias and fake onboarding portal added to threat blocklist.',
      reviewedAt: isoDaysAgo(1),
      isDemo: true,
      createdAt: isoDaysAgo(3),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: '55555555-5555-4555-8555-000000000002',
      reporterId: DEMO_IDS.users.candidate,
      reportType: 'suspicious_domain',
      companyName: 'Meridian Systems',
      recruiterName: 'Hannah Al-Mansoor (Impersonated)',
      contactInfo: 'hannah@meridian-systms-hr.com',
      emailDomain: 'meridian-systms-hr.com',
      websiteUrl: 'https://meridian-systms-hr.com',
      description:
        'Lookalike domain missing the "e" in systems (meridian-systms-hr.com) sent a fake offer letter asking for a passport scan and bank routing details prior to any live video interview.',
      evidence: {
        urls: ['https://meridian-systms-hr.com'],
        attachmentNames: ['Meridian_Systems_Lookalike_Domain_Offer.png'],
        additionalNotes: 'WHOIS indicates domain was registered 9 days ago.',
      },
      incidentDate: isoDaysAgo(2).slice(0, 10),
      status: 'under_investigation',
      isAnonymous: false,
      consentToShare: true,
      reviewerId: DEMO_IDS.users.admin,
      reviewNotes:
        'Coordinating registrar abuse takedown notice with Meridian Systems security team.',
      reviewedAt: isoDaysAgo(1, 6),
      isDemo: true,
      createdAt: isoDaysAgo(2),
      updatedAt: isoDaysAgo(1, 6),
    },
    {
      id: '55555555-5555-4555-8555-000000000003',
      reporterId: DEMO_IDS.users.hr,
      reportType: 'company_impersonation',
      companyName: 'Forge Dynamics',
      recruiterName: 'Victor Sterling',
      contactInfo: 'v.sterling@forgedynamics.co',
      emailDomain: 'forgedynamics.co',
      websiteUrl: 'https://forgedynamics.co',
      description:
        'Multiple candidates reported receiving offer letters from Forge Dynamics containing a $350 upfront robotics safety certification fee routed through an external third-party processor.',
      evidence: {
        requestedAmount: '$350 USD',
        paymentMethod: 'Prepaid Card / External Checkout',
        attachmentNames: ['Forge_Dynamics_Robotics_Offer_Letter.pdf'],
      },
      incidentDate: isoDaysAgo(5).slice(0, 10),
      status: 'resolved',
      isAnonymous: false,
      consentToShare: true,
      reviewerId: DEMO_IDS.users.admin,
      reviewNotes:
        'Forge Dynamics verification status revoked pending investigation and remediation of compromised recruiter credentials.',
      reviewedAt: isoDaysAgo(3),
      isDemo: true,
      createdAt: isoDaysAgo(5),
      updatedAt: isoDaysAgo(3),
    },
    {
      id: '55555555-5555-4555-8555-000000000004',
      reporterId: DEMO_IDS.users.candidate,
      reportType: 'fake_offer',
      companyName: 'Apex Digital Global LLC',
      recruiterName: 'Brian Matthews',
      contactInfo: 'apex.recruitment.desk@proton.me',
      emailDomain: 'proton.me',
      websiteUrl: null,
      description:
        'Recruiter using ProtonMail offered $260,000 Web3 role after a Telegram text-only chat and instructed me to install a custom onboarding binary and deposit 0.15 ETH into a test wallet.',
      evidence: {
        requestedAmount: '0.15 ETH',
        paymentMethod: 'Cryptocurrency Wallet Transfer',
        attachmentNames: ['Unknown_Startup_Crypto_Payroll_Offer.jpg'],
      },
      incidentDate: isoDaysAgo(1).slice(0, 10),
      status: 'pending_review',
      isAnonymous: true,
      consentToShare: true,
      reviewerId: null,
      reviewNotes: null,
      reviewedAt: null,
      isDemo: true,
      createdAt: isoDaysAgo(1),
      updatedAt: isoDaysAgo(1),
    },
    {
      id: '55555555-5555-4555-8555-000000000005',
      reporterId: DEMO_IDS.users.candidate,
      reportType: 'suspicious_interview',
      companyName: 'Prism Analytics',
      recruiterName: 'Unverified Telegram Bot',
      contactInfo: '@prism_hr_desk',
      emailDomain: null,
      websiteUrl: 'https://prism-interview-check.example.org',
      description:
        'Received a calendar invite linking to an external browser extension required to join a screening interview for Prism Analytics. Suspected credential harvesting attempt.',
      evidence: {
        urls: ['https://prism-interview-check.example.org'],
        additionalNotes: 'Refused to install browser extension and reported immediately.',
      },
      incidentDate: isoDaysAgo(0, 12).slice(0, 10),
      status: 'submitted',
      isAnonymous: false,
      consentToShare: false,
      reviewerId: null,
      reviewNotes: null,
      reviewedAt: null,
      isDemo: true,
      createdAt: isoDaysAgo(0, 10),
      updatedAt: isoDaysAgo(0, 10),
    },
    {
      id: '55555555-5555-4555-8555-000000000006',
      reporterId: DEMO_IDS.users.company,
      reportType: 'duplicate_document',
      companyName: 'NovaTech Solutions',
      recruiterName: 'Sarah Chen',
      contactInfo: 'sarah.chen@novatech.io',
      emailDomain: 'novatech.io',
      websiteUrl: 'https://novatech.io',
      description:
        'Flagged duplicate offer PDF hash during candidate pre-check; later confirmed candidate uploaded the same official letter twice across two sessions.',
      evidence: {
        additionalNotes: 'False alarm verified by HR operations.',
      },
      incidentDate: isoDaysAgo(14).slice(0, 10),
      status: 'rejected',
      isAnonymous: false,
      consentToShare: false,
      reviewerId: DEMO_IDS.users.admin,
      reviewNotes:
        'Closed as benign duplicate upload by the same candidate; no impersonation or external fraud detected.',
      reviewedAt: isoDaysAgo(12),
      isDemo: true,
      createdAt: isoDaysAgo(14),
      updatedAt: isoDaysAgo(12),
    },
  ];

  const evidence: Evidence[] = [
    {
      id: '56555555-5555-4555-8555-000000000001',
      fraudReportId: fraudReports[0].id,
      verificationReportId: verificationReports[2].id,
      type: 'document',
      description: 'Fraudulent NovaTech PDF demanding $1,450 laptop deposit',
      storagePath: 'uploads/demo/44444444-4444-4444-8444-000000000003.pdf',
      contentHash: sha256('evidence-1-novatech-scam'),
      submittedBy: DEMO_IDS.users.candidate,
      isDemo: true,
      createdAt: isoDaysAgo(3),
    },
    {
      id: '56555555-5555-4555-8555-000000000002',
      fraudReportId: fraudReports[1].id,
      verificationReportId: verificationReports[5].id,
      type: 'screenshot',
      description: 'Screenshot of impersonated Meridian Systems offer from meridian-systms-hr.com',
      storagePath: 'uploads/demo/44444444-4444-4444-8444-000000000006.png',
      contentHash: sha256('evidence-2-meridian-lookalike'),
      submittedBy: DEMO_IDS.users.candidate,
      isDemo: true,
      createdAt: isoDaysAgo(2),
    },
    {
      id: '56555555-5555-4555-8555-000000000003',
      fraudReportId: fraudReports[3].id,
      verificationReportId: verificationReports[9].id,
      type: 'url',
      description: 'ProtonMail correspondence and crypto wallet funding instruction',
      storagePath: null,
      contentHash: sha256('evidence-3-crypto-scam'),
      submittedBy: DEMO_IDS.users.candidate,
      isDemo: true,
      createdAt: isoDaysAgo(1),
    },
  ];

  const appeals: Appeal[] = [
    {
      id: '99999999-9999-4999-8999-000000000001',
      fraudReportId: null,
      organizationVerificationId: DEMO_IDS.orgVerifs.forge,
      appellantId: DEMO_IDS.users.company,
      reason:
        'Forge Dynamics has terminated the external agency contract linked to Victor Sterling and rotated all HR SSO credentials. Requesting reinstatement review after DNS TXT verification.',
      evidence: {
        statement:
          'Incident remediation report attached. All offer templates now require DocuSign corporate SSO.',
        supportingDocs: ['forge-remediation-summary-2026.pdf'],
        domainVerificationCode: 'offertrust-site-verification=fd_remediate_9012',
      },
      status: 'under_review',
      reviewerId: DEMO_IDS.users.admin,
      decision: null,
      decidedAt: null,
      isDemo: true,
      createdAt: isoDaysAgo(1),
      updatedAt: isoDaysAgo(0, 8),
    },
    {
      id: '99999999-9999-4999-8999-000000000002',
      fraudReportId: fraudReports[5].id,
      organizationVerificationId: null,
      appellantId: DEMO_IDS.users.hr,
      reason:
        'Confirming that the duplicate document alert on reference NVT-2026-88412 was triggered by a candidate re-uploading their own legitimate letter.',
      evidence: {
        statement: 'Internal Greenhouse audit confirms single valid issuance.',
      },
      status: 'overturned',
      reviewerId: DEMO_IDS.users.admin,
      decision: 'Fraud flag cleared; duplicate hash marked as authorized candidate re-check.',
      decidedAt: isoDaysAgo(12),
      isDemo: true,
      createdAt: isoDaysAgo(13),
      updatedAt: isoDaysAgo(12),
    },
  ];

  // ============================================================
  // 6. COMPENSATION & CONSENT RECORDS (8)
  // ============================================================
  const compSeedList: Array<{
    idx: number;
    userId: string;
    jobRole: string;
    industry: string;
    location: string;
    experienceYears: number;
    companyName: string;
    salaryMin: number;
    salaryMax: number;
    signingBonus: number;
    annualBonus: number;
    equityValue: number;
    shareCompany: boolean;
    isPublic: boolean;
  }> = [
    {
      idx: 1,
      userId: DEMO_IDS.users.candidate,
      jobRole: 'Senior Distributed Systems Engineer',
      industry: 'Cloud Infrastructure',
      location: 'San Francisco, CA',
      experienceYears: 6,
      companyName: 'NovaTech Solutions',
      salaryMin: 185000,
      salaryMax: 195000,
      signingBonus: 25000,
      annualBonus: 18000,
      equityValue: 60000,
      shareCompany: false,
      isPublic: false,
    },
    {
      idx: 2,
      userId: DEMO_IDS.users.candidate,
      jobRole: 'Staff Application Security Engineer',
      industry: 'Cybersecurity & FinTech',
      location: 'Boston, MA (Remote)',
      experienceYears: 7,
      companyName: 'Meridian Systems',
      salaryMin: 205000,
      salaryMax: 215000,
      signingBonus: 30000,
      annualBonus: 31500,
      equityValue: 75000,
      shareCompany: true,
      isPublic: true,
    },
    {
      idx: 3,
      userId: DEMO_IDS.users.hr,
      jobRole: 'Lead Technical Recruiter',
      industry: 'Cloud Infrastructure',
      location: 'Seattle, WA',
      experienceYears: 9,
      companyName: 'NovaTech Solutions',
      salaryMin: 145000,
      salaryMax: 160000,
      signingBonus: 10000,
      annualBonus: 15000,
      equityValue: 25000,
      shareCompany: true,
      isPublic: true,
    },
    {
      idx: 4,
      userId: DEMO_IDS.users.company,
      jobRole: 'Technical Product Manager',
      industry: 'Digital Marketing & AdTech',
      location: 'New York, NY',
      experienceYears: 5,
      companyName: 'Apex Digital Corp',
      salaryMin: 155000,
      salaryMax: 165000,
      signingBonus: 15000,
      annualBonus: 20000,
      equityValue: 30000,
      shareCompany: false,
      isPublic: false,
    },
    {
      idx: 5,
      userId: DEMO_IDS.users.candidate,
      jobRole: 'Senior Data Scientist',
      industry: 'Data Science & AI',
      location: 'Chicago, IL',
      experienceYears: 5,
      companyName: 'Prism Analytics',
      salaryMin: 160000,
      salaryMax: 175000,
      signingBonus: 10000,
      annualBonus: 16000,
      equityValue: 35000,
      shareCompany: false,
      isPublic: true,
    },
    {
      idx: 6,
      userId: DEMO_IDS.users.hr,
      jobRole: 'Staff ML Infrastructure Engineer',
      industry: 'Cloud Infrastructure',
      location: 'San Francisco, CA',
      experienceYears: 8,
      companyName: 'NovaTech Solutions',
      salaryMin: 215000,
      salaryMax: 230000,
      signingBonus: 35000,
      annualBonus: 25000,
      equityValue: 90000,
      shareCompany: true,
      isPublic: true,
    },
    {
      idx: 7,
      userId: DEMO_IDS.users.company,
      jobRole: 'Enterprise Account Director',
      industry: 'Digital Marketing & AdTech',
      location: 'New York, NY',
      experienceYears: 7,
      companyName: 'Apex Digital Corp',
      salaryMin: 140000,
      salaryMax: 155000,
      signingBonus: 12000,
      annualBonus: 65000,
      equityValue: 20000,
      shareCompany: false,
      isPublic: true,
    },
    {
      idx: 8,
      userId: DEMO_IDS.users.admin,
      jobRole: 'Senior Cloud Platform Engineer',
      industry: 'Cybersecurity & FinTech',
      location: 'Austin, TX (Hybrid)',
      experienceYears: 6,
      companyName: 'Meridian Systems',
      salaryMin: 185000,
      salaryMax: 198000,
      signingBonus: 22000,
      annualBonus: 24000,
      equityValue: 55000,
      shareCompany: true,
      isPublic: true,
    },
  ];

  const compensationRecords: CompensationRecord[] = [];
  const consentRecords: ConsentRecord[] = [];

  for (const item of compSeedList) {
    const padded = String(item.idx).padStart(4, '0');
    const compId = `66666666-6666-4666-8666-00000000${padded}`;
    const consentId = `67666666-6666-4666-8666-00000000${padded}`;
    const ts = isoDaysAgo(15 - item.idx);

    compensationRecords.push({
      id: compId,
      userId: item.userId,
      jobRole: item.jobRole,
      industry: item.industry,
      location: item.location,
      experienceYears: item.experienceYears,
      companyName: item.companyName,
      salaryMin: item.salaryMin,
      salaryMax: item.salaryMax,
      currency: 'USD',
      compensationType: 'annual',
      additionalComp: {
        signingBonus: item.signingBonus,
        annualBonus: item.annualBonus,
        equityValue: item.equityValue,
        equitySchedule: '4-year vest / 1-year cliff',
      },
      isDemo: true,
      createdAt: ts,
      updatedAt: ts,
    });

    consentRecords.push({
      id: consentId,
      compensationId: compId,
      userId: item.userId,
      shareRole: true,
      shareIndustry: true,
      shareLocation: true,
      shareCompany: item.shareCompany,
      shareExperience: true,
      shareSalaryRange: true,
      isAnonymized: true,
      isPublic: item.isPublic,
      expiresAt: isoDaysFromNow(365),
      revokedAt: null,
      isDemo: true,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  // ============================================================
  // 7. NOTIFICATIONS (10)
  // ============================================================
  const notifications: Notification[] = [
    {
      id: '77777777-7777-4777-8777-000000000001',
      userId: DEMO_IDS.users.candidate,
      type: 'verification_complete',
      title: 'Offer Verified: NovaTech Solutions',
      message:
        'Report OT-2026-1001 is complete. NovaTech Solutions and recruiter Sarah Chen are verified.',
      link: '/reports/47444444-4444-4444-8444-000000000001',
      isRead: true,
      isDemo: true,
      createdAt: isoDaysAgo(7),
    },
    {
      id: '77777777-7777-4777-8777-000000000002',
      userId: DEMO_IDS.users.candidate,
      type: 'security_alert',
      title: 'Critical Risk Detected in Uploaded Offer',
      message:
        'NovaTech_Careers_Onboarding_Offer_URGENT.pdf triggered critical impersonation and upfront deposit alerts.',
      link: '/reports/47444444-4444-4444-8444-000000000003',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(3),
    },
    {
      id: '77777777-7777-4777-8777-000000000003',
      userId: DEMO_IDS.users.candidate,
      type: 'fraud_report_update',
      title: 'Fraud Report Evidence Confirmed',
      message:
        'Your report regarding hr.novatech.onboarding@gmail.com has been confirmed by Trust & Safety.',
      link: '/fraud-reports/55555555-5555-4555-8555-000000000001',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(1),
    },
    {
      id: '77777777-7777-4777-8777-000000000004',
      userId: DEMO_IDS.users.candidate,
      type: 'consent_request',
      title: 'Benchmark Privacy Checkup',
      message:
        'Your Senior Distributed Systems Engineer compensation entry remains private (isPublic: false). Review sharing preferences anytime.',
      link: '/compensation',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(0, 6),
    },
    {
      id: '77777777-7777-4777-8777-000000000005',
      userId: DEMO_IDS.users.hr,
      type: 'security_alert',
      title: 'Brand Impersonation Alert: NovaTech Solutions',
      message:
        'A new candidate report flagged hr.novatech.onboarding@gmail.com impersonating NovaTech recruiting.',
      link: '/fraud-reports/55555555-5555-4555-8555-000000000001',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(2),
    },
    {
      id: '77777777-7777-4777-8777-000000000006',
      userId: DEMO_IDS.users.hr,
      type: 'company_verified',
      title: 'NovaTech Solutions Domains Attested',
      message:
        'novatech.io and careers.novatech.io passed automated DMARC and TXT verification checks.',
      link: '/organizations/22222222-2222-4222-8222-000000000001',
      isRead: true,
      isDemo: true,
      createdAt: isoDaysAgo(40),
    },
    {
      id: '77777777-7777-4777-8777-000000000007',
      userId: DEMO_IDS.users.company,
      type: 'report_update',
      title: 'Apex Digital Corp Verification In Review',
      message:
        'Your corporate registration document was accepted. Add the DNS TXT record to finalize domain verification.',
      link: '/organizations/22222222-2222-4222-8222-000000000002',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(1),
    },
    {
      id: '77777777-7777-4777-8777-000000000008',
      userId: DEMO_IDS.users.company,
      type: 'security_alert',
      title: 'Forge Dynamics Verification Revoked',
      message:
        'Forge Dynamics verification status was revoked following confirmed fee-request complaints. Appeal #99999999 is under review.',
      link: '/organizations/22222222-2222-4222-8222-000000000005',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(3),
    },
    {
      id: '77777777-7777-4777-8777-000000000009',
      userId: DEMO_IDS.users.admin,
      type: 'fraud_report_update',
      title: 'New Fraud Report Requires Triage',
      message:
        'Anonymous report submitted against apex.recruitment.desk@proton.me (crypto wallet deposit demand).',
      link: '/admin/fraud-reports',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(1),
    },
    {
      id: '77777777-7777-4777-8777-000000000010',
      userId: DEMO_IDS.users.admin,
      type: 'system',
      title: 'Reinstatement Appeal Submitted',
      message:
        'Forge Dynamics submitted remediation evidence for organization verification appeal.',
      link: '/admin/appeals',
      isRead: false,
      isDemo: true,
      createdAt: isoDaysAgo(0, 8),
    },
  ];

  // ============================================================
  // 8. AUDIT LOGS (14)
  // ============================================================
  const auditLogs: AuditLog[] = [
    {
      id: '88888888-8888-4888-8888-000000000001',
      userId: DEMO_IDS.users.admin,
      action: 'admin.verify_org',
      entityType: 'organization',
      entityId: DEMO_IDS.orgs.meridian,
      details: {
        targetName: 'Meridian Systems',
        previousStatus: 'pending',
        newStatus: 'verified',
        reason: 'DNS TXT and DMARC policy confirmed',
      },
      ipAddress: '10.24.8.14',
      userAgent: 'OfferTrust-AdminConsole/1.0',
      isDemo: true,
      createdAt: isoDaysAgo(90),
    },
    {
      id: '88888888-8888-4888-8888-000000000002',
      userId: DEMO_IDS.users.admin,
      action: 'admin.verify_org',
      entityType: 'organization',
      entityId: DEMO_IDS.orgs.novaTech,
      details: {
        targetName: 'NovaTech Solutions',
        previousStatus: 'pending',
        newStatus: 'verified',
        reason: 'Verified domains novatech.io and careers.novatech.io',
      },
      ipAddress: '10.24.8.14',
      userAgent: 'OfferTrust-AdminConsole/1.0',
      isDemo: true,
      createdAt: isoDaysAgo(40),
    },
    {
      id: '88888888-8888-4888-8888-000000000003',
      userId: DEMO_IDS.users.hr,
      action: 'recruiter.authorize',
      entityType: 'recruiter',
      entityId: recruiters[1].id,
      details: {
        targetName: 'Marcus Vance',
        newStatus: 'authorized',
      },
      ipAddress: '192.168.14.22',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(35),
    },
    {
      id: '88888888-8888-4888-8888-000000000004',
      userId: DEMO_IDS.users.candidate,
      action: 'document.upload',
      entityType: 'document',
      entityId: documents[0].id,
      details: {
        targetName: documents[0].fileName,
        metadata: { fileSize: documents[0].fileSize },
      },
      ipAddress: '172.16.4.19',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(7),
    },
    {
      id: '88888888-8888-4888-8888-000000000005',
      userId: DEMO_IDS.users.candidate,
      action: 'document.analyze',
      entityType: 'document_analysis',
      entityId: documentAnalysis[0].id,
      details: {
        targetName: documents[0].fileName,
        newStatus: 'low',
        metadata: { overallRiskScore: 0.06, reportCode: 'OT-2026-1001' },
      },
      ipAddress: '172.16.4.19',
      userAgent: 'OfferTrust-Pipeline/1.0',
      isDemo: true,
      createdAt: isoDaysAgo(7),
    },
    {
      id: '88888888-8888-4888-8888-000000000006',
      userId: DEMO_IDS.users.admin,
      action: 'admin.revoke_org',
      entityType: 'organization',
      entityId: DEMO_IDS.orgs.forge,
      details: {
        targetName: 'Forge Dynamics',
        previousStatus: 'verified',
        newStatus: 'revoked',
        reason: 'Confirmed upfront certification fee fraud reports',
      },
      ipAddress: '10.24.8.14',
      userAgent: 'OfferTrust-AdminConsole/1.0',
      isDemo: true,
      createdAt: isoDaysAgo(3),
    },
    {
      id: '88888888-8888-4888-8888-000000000007',
      userId: DEMO_IDS.users.candidate,
      action: 'document.upload',
      entityType: 'document',
      entityId: documents[2].id,
      details: {
        targetName: documents[2].fileName,
        metadata: { riskLevel: 'critical' },
      },
      ipAddress: '172.16.4.19',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(3),
    },
    {
      id: '88888888-8888-4888-8888-000000000008',
      userId: DEMO_IDS.users.candidate,
      action: 'fraud_report.create',
      entityType: 'fraud_report',
      entityId: fraudReports[0].id,
      details: {
        targetName: 'hr.novatech.onboarding@gmail.com',
        newStatus: 'submitted',
      },
      ipAddress: '172.16.4.19',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(3),
    },
    {
      id: '88888888-8888-4888-8888-000000000009',
      userId: DEMO_IDS.users.admin,
      action: 'fraud_report.review',
      entityType: 'fraud_report',
      entityId: fraudReports[0].id,
      details: {
        previousStatus: 'under_investigation',
        newStatus: 'evidence_confirmed',
        reason: 'Confirmed impersonation of NovaTech Solutions',
      },
      ipAddress: '10.24.8.14',
      userAgent: 'OfferTrust-AdminConsole/1.0',
      isDemo: true,
      createdAt: isoDaysAgo(1),
    },
    {
      id: '88888888-8888-4888-8888-000000000010',
      userId: DEMO_IDS.users.candidate,
      action: 'fraud_report.create',
      entityType: 'fraud_report',
      entityId: fraudReports[1].id,
      details: {
        targetName: 'meridian-systms-hr.com',
        newStatus: 'submitted',
      },
      ipAddress: '172.16.4.19',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(2),
    },
    {
      id: '88888888-8888-4888-8888-000000000011',
      userId: DEMO_IDS.users.company,
      action: 'appeal.submit',
      entityType: 'appeal',
      entityId: appeals[0].id,
      details: {
        targetName: 'Forge Dynamics',
        newStatus: 'submitted',
        reason: 'Submitted security remediation proof',
      },
      ipAddress: '198.51.100.42',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(1),
    },
    {
      id: '88888888-8888-4888-8888-000000000012',
      userId: DEMO_IDS.users.candidate,
      action: 'compensation.submit',
      entityType: 'compensation_record',
      entityId: compensationRecords[0].id,
      details: {
        targetName: 'Senior Distributed Systems Engineer',
        metadata: { isPublic: false, isAnonymized: true },
      },
      ipAddress: '172.16.4.19',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(14),
    },
    {
      id: '88888888-8888-4888-8888-000000000013',
      userId: DEMO_IDS.users.candidate,
      action: 'consent.update',
      entityType: 'consent_record',
      entityId: consentRecords[1].id,
      details: {
        previousStatus: 'private',
        newStatus: 'anonymized_public',
      },
      ipAddress: '172.16.4.19',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(13),
    },
    {
      id: '88888888-8888-4888-8888-000000000014',
      userId: DEMO_IDS.users.admin,
      action: 'user.login',
      entityType: 'user',
      entityId: DEMO_IDS.users.admin,
      details: {
        targetName: 'admin@demo.com',
      },
      ipAddress: '10.24.8.14',
      userAgent: 'Mozilla/5.0',
      isDemo: true,
      createdAt: isoDaysAgo(0, 1),
    },
  ];

  const db = createEmptyDatabase();
  db.users = users;
  db.userProfiles = userProfiles;
  db.organizations = organizations;
  db.organizationVerifications = organizationVerifications;
  db.recruiters = recruiters;
  db.documents = documents;
  db.documentFingerprints = documentFingerprints;
  db.documentAnalysis = documentAnalysis;
  db.verificationReports = verificationReports;
  db.fraudReports = fraudReports;
  db.evidence = evidence;
  db.compensationRecords = compensationRecords;
  db.consentRecords = consentRecords;
  db.notifications = notifications;
  db.auditLogs = auditLogs;
  db.appeals = appeals;

  return db;
}

function getCollectionCounts(db: DatabaseSchema): Record<keyof DatabaseSchema, number> {
  return {
    users: db.users.length,
    userProfiles: db.userProfiles.length,
    sessions: db.sessions.length,
    organizations: db.organizations.length,
    organizationVerifications: db.organizationVerifications.length,
    recruiters: db.recruiters.length,
    documents: db.documents.length,
    documentFingerprints: db.documentFingerprints.length,
    documentAnalysis: db.documentAnalysis.length,
    verificationReports: db.verificationReports.length,
    fraudReports: db.fraudReports.length,
    evidence: db.evidence.length,
    compensationRecords: db.compensationRecords.length,
    consentRecords: db.consentRecords.length,
    notifications: db.notifications.length,
    auditLogs: db.auditLogs.length,
    appeals: db.appeals.length,
  };
}

/**
 * Seeds the OfferTrust JSON database with realistic demo data.
 * Skips seeding if users already exist unless `options.force` is true.
 */
export async function seedDatabase(options: SeedOptions = {}): Promise<SeedResult> {
  const { force = false } = options;
  const dbPath = getDbFilePath();

  if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
    const empty = createEmptyDatabase();
    return {
      seeded: false,
      reason: 'Demo data seeding is disabled in production.',
      dbPath,
      counts: getCollectionCounts(empty),
    };
  }

  const existing = await readDb();

  if (!force && existing.users.length > 0) {
    return {
      seeded: false,
      reason: 'Database already contains user records. Pass force: true to reseed.',
      dbPath,
      counts: getCollectionCounts(existing),
    };
  }

  const seededDb = await buildSeedData();
  await writeDb(seededDb);

  return {
    seeded: true,
    dbPath,
    counts: getCollectionCounts(seededDb),
  };
}
