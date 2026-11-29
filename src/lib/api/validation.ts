import { z } from 'zod';

// ============================================================
// COMMON / SHARED SCHEMAS
// ============================================================

export const userRoleSchema = z.enum(['candidate', 'hr', 'company', 'admin']);

export const orgVerificationStatusSchema = z.enum([
  'unverified',
  'pending',
  'verified',
  'incomplete',
  'expired',
  'revoked',
]);

export const orgVerificationStepStatusSchema = z.enum([
  'pending',
  'in_review',
  'approved',
  'rejected',
  'expired',
]);

export const verificationMethodSchema = z.enum(['domain', 'document', 'manual']);

export const documentStatusSchema = z.enum([
  'uploaded',
  'processing',
  'analyzed',
  'failed',
  'archived',
]);

export const riskLevelSchema = z.enum(['low', 'medium', 'high', 'critical']);

export const verificationReportStatusSchema = z.enum([
  'verified',
  'needs_review',
  'unable_to_verify',
  'suspicious',
]);

export const fraudReportTypeSchema = z.enum([
  'fake_offer',
  'recruiter_impersonation',
  'company_impersonation',
  'payment_request',
  'suspicious_domain',
  'fraudulent_website',
  'suspicious_interview',
  'duplicate_document',
  'other',
]);

export const fraudReportStatusSchema = z.enum([
  'submitted',
  'pending_review',
  'under_investigation',
  'evidence_confirmed',
  'rejected',
  'resolved',
]);

export const evidenceTypeSchema = z.enum([
  'document',
  'screenshot',
  'email',
  'url',
  'text',
  'other',
]);

export const compensationTypeSchema = z.enum(['annual', 'monthly', 'hourly']);

export const notificationTypeSchema = z.enum([
  'verification_complete',
  'report_update',
  'security_alert',
  'company_verified',
  'consent_request',
  'system',
  'fraud_report_update',
]);

export const appealStatusSchema = z.enum([
  'submitted',
  'under_review',
  'upheld',
  'overturned',
  'dismissed',
]);

export const idParamSchema = z.object({
  id: z.string().trim().min(1, 'ID is required').max(128),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================================
// AUTHENTICATION & PROFILE SCHEMAS
// ============================================================

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  role: z.enum(['candidate', 'hr', 'company']).default('candidate'),
  organizationName: z.string().trim().min(2).max(160).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  displayName: z.string().trim().min(1).max(120).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  industry: z.string().trim().max(120).nullable().optional(),
  experience: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
});

// ============================================================
// ORGANIZATIONS & RECRUITERS SCHEMAS
// ============================================================

const domainStringSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/,
    'Must be a valid domain name (e.g. novatech.io)'
  );

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name is required').max(160),
  website: z.string().trim().url('Must be a valid URL').max(300).optional(),
  officialDomains: z
    .array(domainStringSchema)
    .min(1, 'At least one official domain is required')
    .max(20),
  description: z.string().trim().max(2000).optional(),
  industry: z.string().trim().min(2).max(120).optional(),
  size: z.string().trim().max(50).optional(),
  contactEmail: z.string().trim().email().toLowerCase().optional(),
  contactPhone: z.string().trim().max(40).optional(),
});

export const updateOrganizationSchema = createOrganizationSchema.partial();

export const verifyOrganizationSchema = z.object({
  status: orgVerificationStatusSchema,
  method: verificationMethodSchema.optional(),
  notes: z.string().trim().max(2000).optional(),
  evidence: z
    .object({
      domainTxtVerified: z.boolean().optional(),
      dnsRecord: z.string().trim().max(500).optional(),
      businessRegistrationId: z.string().trim().max(120).optional(),
      registrationJurisdiction: z.string().trim().max(120).optional(),
      officialWebsiteChecked: z.boolean().optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .optional(),
});

export const createRecruiterSchema = z.object({
  organizationId: z.string().trim().min(1, 'Organization ID is required'),
  name: z.string().trim().min(2, 'Recruiter name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().max(40).optional(),
  title: z.string().trim().max(120).optional(),
  isAuthorized: z.boolean().optional(),
});

export const updateRecruiterSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  title: z.string().trim().max(120).nullable().optional(),
  isAuthorized: z.boolean().optional(),
});

export const authorizeRecruiterSchema = z.object({
  isAuthorized: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

// ============================================================
// DOCUMENTS & VERIFICATION SCHEMAS
// ============================================================

export const uploadDocumentMetadataSchema = z.object({
  companyName: z.string().trim().min(1).max(160).optional(),
  recruiterName: z.string().trim().min(1).max(120).optional(),
  recruiterEmail: z.string().trim().email().toLowerCase().optional(),
  jobTitle: z.string().trim().min(1).max(160).optional(),
  referenceId: z.string().trim().max(120).optional(),
});

export const analyzeDocumentSchema = z.object({
  documentId: z.string().trim().min(1, 'Document ID is required'),
  forceReanalyze: z.boolean().default(false),
  companyName: z.string().trim().max(160).optional(),
  recruiterEmail: z.string().trim().email().toLowerCase().optional(),
});

export const documentQuerySchema = paginationSchema.extend({
  status: documentStatusSchema.optional(),
  riskLevel: riskLevelSchema.optional(),
  companyName: z.string().trim().max(160).optional(),
});

export const verifyDomainLookupSchema = z.object({
  query: z.string().trim().min(2, 'Enter a company name, domain, or recruiter email').max(200),
});

// ============================================================
// FRAUD REPORTS, EVIDENCE & APPEALS SCHEMAS
// ============================================================

export const createFraudReportSchema = z.object({
  reportType: fraudReportTypeSchema,
  companyName: z.string().trim().max(160).optional(),
  recruiterName: z.string().trim().max(120).optional(),
  contactInfo: z.string().trim().max(200).optional(),
  emailDomain: z.string().trim().toLowerCase().max(160).optional(),
  websiteUrl: z.string().trim().url('Must be a valid URL').max(300).optional(),
  description: z
    .string()
    .trim()
    .min(20, 'Please provide at least 20 characters describing the incident')
    .max(5000),
  incidentDate: z.string().trim().max(40).optional(),
  isAnonymous: z.boolean().default(false),
  consentToShare: z.boolean().default(false),
  evidence: z
    .object({
      urls: z.array(z.string().trim().max(300)).max(10).optional(),
      emailHeaders: z.string().trim().max(4000).optional(),
      requestedAmount: z.string().trim().max(100).optional(),
      paymentMethod: z.string().trim().max(120).optional(),
      attachmentNames: z.array(z.string().trim().max(200)).max(10).optional(),
      additionalNotes: z.string().trim().max(2000).optional(),
    })
    .optional(),
});

export const reviewFraudReportSchema = z.object({
  status: fraudReportStatusSchema,
  reviewNotes: z.string().trim().min(5, 'Review notes are required').max(3000),
});

export const fraudReportQuerySchema = paginationSchema.extend({
  status: fraudReportStatusSchema.optional(),
  reportType: fraudReportTypeSchema.optional(),
  companyName: z.string().trim().max(160).optional(),
});

export const createEvidenceSchema = z.object({
  fraudReportId: z.string().trim().min(1).optional(),
  verificationReportId: z.string().trim().min(1).optional(),
  type: evidenceTypeSchema,
  description: z.string().trim().min(3).max(2000),
  contentHash: z.string().trim().max(128).optional(),
}).refine(
  (data) => Boolean(data.fraudReportId || data.verificationReportId),
  { message: 'Either fraudReportId or verificationReportId must be provided' }
);

export const createAppealSchema = z.object({
  fraudReportId: z.string().trim().min(1).optional(),
  organizationVerificationId: z.string().trim().min(1).optional(),
  reason: z.string().trim().min(20, 'Appeal reason must be at least 20 characters').max(4000),
  evidence: z
    .object({
      statement: z.string().trim().min(10).max(3000),
      supportingDocs: z.array(z.string().trim().max(200)).max(10).optional(),
      domainVerificationCode: z.string().trim().max(200).optional(),
    })
    .optional(),
}).refine(
  (data) => Boolean(data.fraudReportId || data.organizationVerificationId),
  { message: 'Either fraudReportId or organizationVerificationId must be provided' }
);

export const reviewAppealSchema = z.object({
  status: z.enum(['under_review', 'upheld', 'overturned', 'dismissed']),
  decision: z.string().trim().min(5, 'Decision explanation is required').max(3000),
});

// ============================================================
// COMPENSATION & CONSENT SCHEMAS
// ============================================================

export const createCompensationSchema = z
  .object({
    jobRole: z.string().trim().min(2, 'Job role is required').max(140),
    industry: z.string().trim().max(120).optional(),
    location: z.string().trim().max(140).optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    companyName: z.string().trim().max(160).optional(),
    salaryMin: z.coerce.number().min(0).max(10_000_000),
    salaryMax: z.coerce.number().min(0).max(10_000_000),
    currency: z.string().trim().toUpperCase().length(3).default('USD'),
    compensationType: compensationTypeSchema.default('annual'),
    additionalComp: z
      .object({
        signingBonus: z.coerce.number().min(0).optional(),
        annualBonus: z.coerce.number().min(0).optional(),
        equityValue: z.coerce.number().min(0).optional(),
        equitySchedule: z.string().trim().max(120).optional(),
        relocation: z.coerce.number().min(0).optional(),
        notes: z.string().trim().max(500).optional(),
      })
      .optional(),
    consent: z
      .object({
        shareRole: z.boolean().default(true),
        shareIndustry: z.boolean().default(true),
        shareLocation: z.boolean().default(true),
        shareCompany: z.boolean().default(false),
        shareExperience: z.boolean().default(true),
        shareSalaryRange: z.boolean().default(true),
        isAnonymized: z.boolean().default(true),
        isPublic: z.boolean().default(false),
      })
      .optional(),
  })
  .refine((data) => data.salaryMax >= data.salaryMin, {
    message: 'Maximum salary must be greater than or equal to minimum salary',
    path: ['salaryMax'],
  });

export const updateCompensationSchema = z
  .object({
    jobRole: z.string().trim().min(2).max(140).optional(),
    industry: z.string().trim().max(120).nullable().optional(),
    location: z.string().trim().max(140).nullable().optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).nullable().optional(),
    companyName: z.string().trim().max(160).nullable().optional(),
    salaryMin: z.coerce.number().min(0).max(10_000_000).optional(),
    salaryMax: z.coerce.number().min(0).max(10_000_000).optional(),
    currency: z.string().trim().toUpperCase().length(3).optional(),
    compensationType: compensationTypeSchema.optional(),
  })
  .refine(
    (data) =>
      data.salaryMin === undefined ||
      data.salaryMax === undefined ||
      data.salaryMax >= data.salaryMin,
    {
      message: 'Maximum salary must be greater than or equal to minimum salary',
      path: ['salaryMax'],
    }
  );

export const updateConsentSchema = z.object({
  shareRole: z.boolean().optional(),
  shareIndustry: z.boolean().optional(),
  shareLocation: z.boolean().optional(),
  shareCompany: z.boolean().optional(),
  shareExperience: z.boolean().optional(),
  shareSalaryRange: z.boolean().optional(),
  isAnonymized: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  revoke: z.boolean().optional(),
});

// ============================================================
// NOTIFICATIONS & AUDIT SCHEMAS
// ============================================================

export const markNotificationReadSchema = z.object({
  notificationIds: z.array(z.string().trim().min(1)).max(100).optional(),
  markAll: z.boolean().default(false),
});

export const notificationQuerySchema = paginationSchema.extend({
  unreadOnly: z.coerce.boolean().default(false),
  type: notificationTypeSchema.optional(),
});

export const auditLogQuerySchema = paginationSchema.extend({
  action: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(80).optional(),
  userId: z.string().trim().max(128).optional(),
});

export const createAuditLogSchema = z.object({
  action: z.string().trim().min(2).max(120),
  entityType: z.string().trim().max(80).optional(),
  entityId: z.string().trim().max(128).optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});
