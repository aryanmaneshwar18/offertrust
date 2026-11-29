// OfferTrust Database Schema - Drizzle ORM with SQLite
// Normalized schema with proper relationships, constraints, and indexes

import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// ============================================================
// USERS & AUTHENTICATION
// ============================================================

export const users = sqliteTable('users', {
  id: text('id').primaryKey(), // UUID
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['candidate', 'hr', 'company', 'admin'] }).notNull().default('candidate'),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
  lastLoginAt: text('last_login_at'),
}, (table) => [
  index('idx_users_email').on(table.email),
  index('idx_users_role').on(table.role),
]);

export const userProfiles = sqliteTable('user_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  phone: text('phone'),
  location: text('location'),
  industry: text('industry'),
  experience: text('experience'), // years range e.g. "3-5"
  bio: text('bio'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_sessions_token').on(table.token),
  index('idx_sessions_user').on(table.userId),
]);

// ============================================================
// ORGANIZATIONS & VERIFICATION
// ============================================================

export const organizations = sqliteTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  website: text('website'),
  officialDomains: text('official_domains'), // JSON array of domains
  description: text('description'),
  industry: text('industry'),
  size: text('size'), // e.g. "1-50", "51-200", etc.
  contactEmail: text('contact_email'),
  contactPhone: text('contact_phone'),
  logoUrl: text('logo_url'),
  verificationStatus: text('verification_status', { 
    enum: ['unverified', 'pending', 'verified', 'incomplete', 'expired', 'revoked'] 
  }).notNull().default('unverified'),
  verifiedAt: text('verified_at'),
  verificationMethod: text('verification_method'),
  verifiedBy: text('verified_by').references(() => users.id),
  registeredBy: text('registered_by').references(() => users.id),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_orgs_name').on(table.name),
  index('idx_orgs_status').on(table.verificationStatus),
]);

export const organizationVerifications = sqliteTable('organization_verifications', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  verifierId: text('verifier_id').references(() => users.id),
  status: text('status', { 
    enum: ['pending', 'in_review', 'approved', 'rejected', 'expired'] 
  }).notNull().default('pending'),
  method: text('method'), // domain, document, manual
  evidence: text('evidence'), // JSON - what evidence was provided
  notes: text('notes'),
  decidedAt: text('decided_at'),
  expiresAt: text('expires_at'),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_org_verif_org').on(table.organizationId),
  index('idx_org_verif_status').on(table.status),
]);

// ============================================================
// RECRUITERS
// ============================================================

export const recruiters = sqliteTable('recruiters', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id),
  organizationId: text('organization_id').references(() => organizations.id),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  title: text('title'),
  isAuthorized: integer('is_authorized', { mode: 'boolean' }).notNull().default(false),
  authorizedAt: text('authorized_at'),
  authorizedBy: text('authorized_by').references(() => users.id),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_recruiters_org').on(table.organizationId),
  index('idx_recruiters_email').on(table.email),
]);

// ============================================================
// DOCUMENTS & ANALYSIS
// ============================================================

export const documents = sqliteTable('documents', {
  id: text('id').primaryKey(),
  uploadedBy: text('uploaded_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull(), // pdf, png, jpg
  fileSize: integer('file_size').notNull(),
  storagePath: text('storage_path').notNull(), // internal path, never exposed
  mimeType: text('mime_type').notNull(),
  status: text('status', { 
    enum: ['uploaded', 'processing', 'analyzed', 'failed', 'archived'] 
  }).notNull().default('uploaded'),
  companyName: text('company_name'),
  recruiterName: text('recruiter_name'),
  recruiterEmail: text('recruiter_email'),
  jobTitle: text('job_title'),
  referenceId: text('reference_id'),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_docs_user').on(table.uploadedBy),
  index('idx_docs_status').on(table.status),
  index('idx_docs_company').on(table.companyName),
]);

export const documentFingerprints = sqliteTable('document_fingerprints', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }).unique(),
  sha256Hash: text('sha256_hash').notNull(),
  normalizedTextHash: text('normalized_text_hash'), // hash of normalized extracted text
  contentLength: integer('content_length'),
  extractedText: text('extracted_text'), // stored encrypted/hashed for comparison
  metadata: text('metadata'), // JSON - PDF metadata, image EXIF etc.
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_fingerprints_hash').on(table.sha256Hash),
  index('idx_fingerprints_text_hash').on(table.normalizedTextHash),
]);

export const documentAnalysis = sqliteTable('document_analysis', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }).unique(),
  
  // Extracted entities
  extractedCompanyName: text('extracted_company_name'),
  extractedCandidateName: text('extracted_candidate_name'),
  extractedJobTitle: text('extracted_job_title'),
  extractedDepartment: text('extracted_department'),
  extractedRecruiterName: text('extracted_recruiter_name'),
  extractedRecruiterEmail: text('extracted_recruiter_email'),
  extractedPhone: text('extracted_phone'),
  extractedCompensation: text('extracted_compensation'), // JSON
  extractedJoiningDate: text('extracted_joining_date'),
  extractedOfferDate: text('extracted_offer_date'),
  extractedReferenceId: text('extracted_reference_id'),
  
  // Analysis results
  overallRiskScore: real('overall_risk_score'), // 0-1
  riskLevel: text('risk_level', { enum: ['low', 'medium', 'high', 'critical'] }),
  findings: text('findings'), // JSON array of finding objects
  consistencyScore: real('consistency_score'), // 0-1
  completenessScore: real('completeness_score'), // 0-1
  
  // Duplicate detection
  duplicateCount: integer('duplicate_count').notNull().default(0),
  similarDocuments: text('similar_documents'), // JSON array of document IDs with similarity scores
  
  // Domain analysis
  domainAnalysis: text('domain_analysis'), // JSON
  emailAnalysis: text('email_analysis'), // JSON
  
  // AI analysis
  aiAnalysis: text('ai_analysis'), // JSON - structured AI findings
  aiProvider: text('ai_provider'), // which AI was used
  aiConfidence: real('ai_confidence'),
  
  // Processing info
  processingStages: text('processing_stages'), // JSON - stage results
  processingDuration: integer('processing_duration'), // ms
  analysisVersion: text('analysis_version').notNull().default('1.0'),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_analysis_doc').on(table.documentId),
  index('idx_analysis_risk').on(table.riskLevel),
]);

// ============================================================
// VERIFICATION REPORTS
// ============================================================

export const verificationReports = sqliteTable('verification_reports', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id),
  reportCode: text('report_code').notNull().unique(), // Human-readable reference
  
  status: text('status', { 
    enum: ['verified', 'needs_review', 'unable_to_verify', 'suspicious'] 
  }).notNull(),
  
  summary: text('summary').notNull(),
  
  // Verification details
  companyVerified: integer('company_verified', { mode: 'boolean' }),
  recruiterVerified: integer('recruiter_verified', { mode: 'boolean' }),
  domainVerified: integer('domain_verified', { mode: 'boolean' }),
  documentIntegrity: text('document_integrity'), // JSON
  duplicateStatus: text('duplicate_status'),
  
  // Evidence
  evidenceChecklist: text('evidence_checklist'), // JSON
  limitations: text('limitations'), // JSON array
  recommendedActions: text('recommended_actions'), // JSON array
  
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_reports_doc').on(table.documentId),
  index('idx_reports_user').on(table.userId),
  index('idx_reports_code').on(table.reportCode),
  index('idx_reports_status').on(table.status),
]);

// ============================================================
// FRAUD REPORTS
// ============================================================

export const fraudReports = sqliteTable('fraud_reports', {
  id: text('id').primaryKey(),
  reporterId: text('reporter_id').notNull().references(() => users.id),
  
  reportType: text('report_type', { 
    enum: ['fake_offer', 'recruiter_impersonation', 'company_impersonation', 
           'payment_request', 'suspicious_domain', 'fraudulent_website', 
           'suspicious_interview', 'duplicate_document', 'other'] 
  }).notNull(),
  
  // Target info
  companyName: text('company_name'),
  recruiterName: text('recruiter_name'),
  contactInfo: text('contact_info'),
  emailDomain: text('email_domain'),
  websiteUrl: text('website_url'),
  
  description: text('description').notNull(),
  evidence: text('evidence'), // JSON - evidence details
  incidentDate: text('incident_date'),
  
  // Status
  status: text('status', { 
    enum: ['submitted', 'pending_review', 'under_investigation', 
           'evidence_confirmed', 'rejected', 'resolved'] 
  }).notNull().default('submitted'),
  
  // Privacy
  isAnonymous: integer('is_anonymous', { mode: 'boolean' }).notNull().default(false),
  consentToShare: integer('consent_to_share', { mode: 'boolean' }).notNull().default(false),
  
  // Review
  reviewerId: text('reviewer_id').references(() => users.id),
  reviewNotes: text('review_notes'),
  reviewedAt: text('reviewed_at'),
  
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_fraud_reporter').on(table.reporterId),
  index('idx_fraud_status').on(table.status),
  index('idx_fraud_type').on(table.reportType),
]);

// ============================================================
// EVIDENCE
// ============================================================

export const evidence = sqliteTable('evidence', {
  id: text('id').primaryKey(),
  fraudReportId: text('fraud_report_id').references(() => fraudReports.id, { onDelete: 'cascade' }),
  verificationReportId: text('verification_report_id').references(() => verificationReports.id),
  
  type: text('type', { enum: ['document', 'screenshot', 'email', 'url', 'text', 'other'] }).notNull(),
  description: text('description').notNull(),
  storagePath: text('storage_path'), // internal path
  contentHash: text('content_hash'),
  
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_evidence_fraud').on(table.fraudReportId),
  index('idx_evidence_verif').on(table.verificationReportId),
]);

// ============================================================
// COMPENSATION RECORDS
// ============================================================

export const compensationRecords = sqliteTable('compensation_records', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  jobRole: text('job_role').notNull(),
  industry: text('industry'),
  location: text('location'),
  experienceYears: integer('experience_years'),
  companyName: text('company_name'),
  
  // Compensation (stored as ranges, never exact unless user chooses)
  salaryMin: real('salary_min'),
  salaryMax: real('salary_max'),
  currency: text('currency').notNull().default('USD'),
  compensationType: text('compensation_type', { 
    enum: ['annual', 'monthly', 'hourly'] 
  }).notNull().default('annual'),
  
  additionalComp: text('additional_comp'), // JSON - bonuses, equity, etc.
  
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_comp_user').on(table.userId),
  index('idx_comp_role').on(table.jobRole),
]);

export const consentRecords = sqliteTable('consent_records', {
  id: text('id').primaryKey(),
  compensationId: text('compensation_id').notNull().references(() => compensationRecords.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // What is shared
  shareRole: integer('share_role', { mode: 'boolean' }).notNull().default(true),
  shareIndustry: integer('share_industry', { mode: 'boolean' }).notNull().default(true),
  shareLocation: integer('share_location', { mode: 'boolean' }).notNull().default(true),
  shareCompany: integer('share_company', { mode: 'boolean' }).notNull().default(false),
  shareExperience: integer('share_experience', { mode: 'boolean' }).notNull().default(true),
  shareSalaryRange: integer('share_salary_range', { mode: 'boolean' }).notNull().default(true),
  
  // Access control
  isAnonymized: integer('is_anonymized', { mode: 'boolean' }).notNull().default(true),
  isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false), // Always defaults false
  expiresAt: text('expires_at'),
  revokedAt: text('revoked_at'),
  
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_consent_comp').on(table.compensationId),
  index('idx_consent_user').on(table.userId),
]);

// ============================================================
// NOTIFICATIONS
// ============================================================

export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  type: text('type', { 
    enum: ['verification_complete', 'report_update', 'security_alert', 
           'company_verified', 'consent_request', 'system', 'fraud_report_update'] 
  }).notNull(),
  
  title: text('title').notNull(),
  message: text('message').notNull(),
  link: text('link'),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_notif_user').on(table.userId),
  index('idx_notif_read').on(table.isRead),
]);

// ============================================================
// AUDIT LOGS
// ============================================================

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id),
  
  action: text('action').notNull(), // e.g. "document.upload", "report.create", "admin.verify_org"
  entityType: text('entity_type'), // e.g. "document", "organization", "fraud_report"
  entityId: text('entity_id'),
  
  details: text('details'), // JSON - action details
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_audit_user').on(table.userId),
  index('idx_audit_action').on(table.action),
  index('idx_audit_entity').on(table.entityType, table.entityId),
  index('idx_audit_created').on(table.createdAt),
]);

// ============================================================
// APPEALS
// ============================================================

export const appeals = sqliteTable('appeals', {
  id: text('id').primaryKey(),
  fraudReportId: text('fraud_report_id').references(() => fraudReports.id),
  organizationVerificationId: text('org_verification_id').references(() => organizationVerifications.id),
  
  appellantId: text('appellant_id').notNull().references(() => users.id),
  
  reason: text('reason').notNull(),
  evidence: text('evidence'), // JSON
  
  status: text('status', { 
    enum: ['submitted', 'under_review', 'upheld', 'overturned', 'dismissed'] 
  }).notNull().default('submitted'),
  
  reviewerId: text('reviewer_id').references(() => users.id),
  decision: text('decision'),
  decidedAt: text('decided_at'),
  
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
  updatedAt: text('updated_at').notNull().default(sql`(datetime('now'))`),
}, (table) => [
  index('idx_appeals_fraud').on(table.fraudReportId),
  index('idx_appeals_status').on(table.status),
]);

// Type exports for use in application
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserProfile = typeof userProfiles.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type Document = typeof documents.$inferSelect;
export type DocumentFingerprint = typeof documentFingerprints.$inferSelect;
export type DocumentAnalysisRecord = typeof documentAnalysis.$inferSelect;
export type VerificationReport = typeof verificationReports.$inferSelect;
export type FraudReport = typeof fraudReports.$inferSelect;
export type CompensationRecord = typeof compensationRecords.$inferSelect;
export type ConsentRecord = typeof consentRecords.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type Appeal = typeof appeals.$inferSelect;
