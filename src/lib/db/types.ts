// OfferTrust Database Entity & Domain Types

export type UserRole = 'candidate' | 'hr' | 'company' | 'admin';

export type OrganizationVerificationStatus =
  | 'unverified'
  | 'pending'
  | 'verified'
  | 'incomplete'
  | 'expired'
  | 'revoked';

export type OrganizationVerificationStepStatus =
  | 'pending'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'expired';

export type VerificationMethod = 'domain' | 'document' | 'manual';

export type DocumentStatus =
  | 'uploaded'
  | 'processing'
  | 'analyzed'
  | 'failed'
  | 'archived';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type VerificationReportStatus =
  | 'verified'
  | 'needs_review'
  | 'unable_to_verify'
  | 'suspicious';

export type FraudReportType =
  | 'fake_offer'
  | 'recruiter_impersonation'
  | 'company_impersonation'
  | 'payment_request'
  | 'suspicious_domain'
  | 'fraudulent_website'
  | 'suspicious_interview'
  | 'duplicate_document'
  | 'other';

export type FraudReportStatus =
  | 'submitted'
  | 'pending_review'
  | 'under_investigation'
  | 'evidence_confirmed'
  | 'rejected'
  | 'resolved';

export type EvidenceType =
  | 'document'
  | 'screenshot'
  | 'email'
  | 'url'
  | 'text'
  | 'other';

export type CompensationType = 'annual' | 'monthly' | 'hourly';

export type NotificationType =
  | 'verification_complete'
  | 'report_update'
  | 'security_alert'
  | 'company_verified'
  | 'consent_request'
  | 'system'
  | 'fraud_report_update';

export type AppealStatus =
  | 'submitted'
  | 'under_review'
  | 'upheld'
  | 'overturned'
  | 'dismissed';

// ============================================================
// NESTED / STRUCTURED SUB-TYPES
// ============================================================

export interface VerificationEvidence {
  domainTxtVerified?: boolean;
  dnsRecord?: string;
  businessRegistrationId?: string;
  registrationJurisdiction?: string;
  officialWebsiteChecked?: boolean;
  submittedDocuments?: string[];
  notes?: string;
}

export interface DocumentMetadata {
  pageCount?: number;
  author?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
  pdfVersion?: string;
  hasDigitalSignature?: boolean;
  imageDimensions?: { width: number; height: number };
  suspiciousSoftware?: string[];
}

export interface ExtractedCompensation {
  baseSalary?: number;
  salaryMin?: number;
  salaryMax?: number;
  currency: string;
  frequency: CompensationType;
  signingBonus?: number;
  annualBonusPercent?: number;
  equityGrant?: string;
  benefitsSummary?: string;
}

export interface AnalysisFinding {
  id: string;
  category:
    | 'domain'
    | 'email'
    | 'metadata'
    | 'content'
    | 'compensation'
    | 'duplicate'
    | 'recruiter'
    | 'compliance';
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidence?: string;
  recommendation?: string;
}

export interface SimilarDocumentMatch {
  documentId: string;
  fileName: string;
  similarityScore: number;
  matchType: 'exact_hash' | 'normalized_text' | 'template_structure';
  matchedAt: string;
}

export interface DomainAnalysis {
  domain: string;
  isCorporateDomain: boolean;
  isFreeEmailProvider: boolean;
  matchesVerifiedOrg: boolean;
  matchedOrganizationId?: string;
  matchedOrganizationName?: string;
  lookalikeScore: number;
  lookalikeTarget?: string;
  hasValidMx?: boolean;
  hasValidSpf?: boolean;
  domainAgeDays?: number;
  riskFlags: string[];
}

export interface EmailAnalysis {
  email: string;
  localPart: string;
  domain: string;
  isFreeProvider: boolean;
  isDisposable: boolean;
  matchesAuthorizedRecruiter: boolean;
  recruiterId?: string;
  roleBasedPrefix: boolean;
  riskFlags: string[];
}

export interface AiAnalysis {
  summary: string;
  authenticityAssessment: 'likely_authentic' | 'inconclusive' | 'suspicious' | 'likely_fraudulent';
  redFlags: string[];
  positiveSignals: string[];
  toneAnalysis: string;
  unusualClauses: string[];
}

export interface ProcessingStage {
  stage: string;
  status: 'completed' | 'skipped' | 'failed';
  durationMs: number;
  details?: string;
}

export interface DocumentIntegrity {
  sha256Verified: boolean;
  hasMetadataAnomalies: boolean;
  metadataNotes: string[];
  textExtractionQuality: 'high' | 'medium' | 'low';
  tamperingIndicators: string[];
}

export interface EvidenceChecklistItem {
  id: string;
  label: string;
  status: 'passed' | 'warning' | 'failed' | 'not_applicable';
  detail: string;
}

export interface FraudEvidencePayload {
  urls?: string[];
  emailHeaders?: string;
  requestedAmount?: string;
  paymentMethod?: string;
  attachmentNames?: string[];
  additionalNotes?: string;
}

export interface AdditionalCompensation {
  signingBonus?: number;
  annualBonus?: number;
  equityValue?: number;
  equitySchedule?: string;
  relocation?: number;
  notes?: string;
}

export interface AuditLogDetails {
  previousStatus?: string;
  newStatus?: string;
  reason?: string;
  targetName?: string;
  metadata?: Record<string, unknown>;
}

export interface AppealEvidence {
  statement: string;
  supportingDocs?: string[];
  domainVerificationCode?: string;
}

// ============================================================
// CORE DATABASE ENTITIES (Matching Drizzle Schema)
// ============================================================

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  emailVerified: boolean;
  isActive: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface UserProfile {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  avatarUrl: string | null;
  phone: string | null;
  location: string | null;
  industry: string | null;
  experience: string | null;
  bio: string | null;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  expiresAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  isDemo?: boolean;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  website: string | null;
  officialDomains: string[];
  description: string | null;
  industry: string | null;
  size: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  logoUrl: string | null;
  verificationStatus: OrganizationVerificationStatus;
  verifiedAt: string | null;
  verificationMethod: VerificationMethod | string | null;
  verifiedBy: string | null;
  registeredBy: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationVerification {
  id: string;
  organizationId: string;
  verifierId: string | null;
  status: OrganizationVerificationStepStatus;
  method: VerificationMethod | string | null;
  evidence: VerificationEvidence | null;
  notes: string | null;
  decidedAt: string | null;
  expiresAt: string | null;
  isDemo?: boolean;
  createdAt: string;
}

export interface Recruiter {
  id: string;
  userId: string | null;
  organizationId: string | null;
  name: string;
  email: string;
  phone: string | null;
  title: string | null;
  isAuthorized: boolean;
  authorizedAt: string | null;
  authorizedBy: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Document {
  id: string;
  uploadedBy: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
  mimeType: string;
  status: DocumentStatus;
  companyName: string | null;
  recruiterName: string | null;
  recruiterEmail: string | null;
  jobTitle: string | null;
  referenceId: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentFingerprint {
  id: string;
  documentId: string;
  sha256Hash: string;
  normalizedTextHash: string | null;
  contentLength: number | null;
  extractedText: string | null;
  metadata: DocumentMetadata | null;
  isDemo?: boolean;
  createdAt: string;
}

export interface DocumentAnalysis {
  id: string;
  documentId: string;
  extractedCompanyName: string | null;
  extractedCandidateName: string | null;
  extractedJobTitle: string | null;
  extractedDepartment: string | null;
  extractedRecruiterName: string | null;
  extractedRecruiterEmail: string | null;
  extractedPhone: string | null;
  extractedCompensation: ExtractedCompensation | null;
  extractedJoiningDate: string | null;
  extractedOfferDate: string | null;
  extractedReferenceId: string | null;
  overallRiskScore: number | null;
  riskLevel: RiskLevel | null;
  findings: AnalysisFinding[];
  consistencyScore: number | null;
  completenessScore: number | null;
  duplicateCount: number;
  similarDocuments: SimilarDocumentMatch[];
  domainAnalysis: DomainAnalysis | null;
  emailAnalysis: EmailAnalysis | null;
  aiAnalysis: AiAnalysis | null;
  aiProvider: string | null;
  aiConfidence: number | null;
  processingStages: ProcessingStage[];
  processingDuration: number | null;
  analysisVersion: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationReport {
  id: string;
  documentId: string;
  userId: string;
  reportCode: string;
  status: VerificationReportStatus;
  summary: string;
  companyVerified: boolean | null;
  recruiterVerified: boolean | null;
  domainVerified: boolean | null;
  documentIntegrity: DocumentIntegrity | null;
  duplicateStatus: string | null;
  evidenceChecklist: EvidenceChecklistItem[];
  limitations: string[];
  recommendedActions: string[];
  isDemo: boolean;
  createdAt: string;
}

export interface FraudReport {
  id: string;
  reporterId: string;
  reportType: FraudReportType;
  companyName: string | null;
  recruiterName: string | null;
  contactInfo: string | null;
  emailDomain: string | null;
  websiteUrl: string | null;
  description: string;
  evidence: FraudEvidencePayload | null;
  incidentDate: string | null;
  status: FraudReportStatus;
  isAnonymous: boolean;
  consentToShare: boolean;
  reviewerId: string | null;
  reviewNotes: string | null;
  reviewedAt: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Evidence {
  id: string;
  fraudReportId: string | null;
  verificationReportId: string | null;
  type: EvidenceType;
  description: string;
  storagePath: string | null;
  contentHash: string | null;
  submittedBy: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface CompensationRecord {
  id: string;
  userId: string;
  jobRole: string;
  industry: string | null;
  location: string | null;
  experienceYears: number | null;
  companyName: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  compensationType: CompensationType;
  additionalComp: AdditionalCompensation | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConsentRecord {
  id: string;
  compensationId: string;
  userId: string;
  shareRole: boolean;
  shareIndustry: boolean;
  shareLocation: boolean;
  shareCompany: boolean;
  shareExperience: boolean;
  shareSalaryRange: boolean;
  isAnonymized: boolean;
  isPublic: boolean;
  expiresAt: string | null;
  revokedAt: string | null;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: AuditLogDetails | Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  isDemo?: boolean;
  createdAt: string;
}

export interface Appeal {
  id: string;
  fraudReportId: string | null;
  organizationVerificationId: string | null;
  appellantId: string;
  reason: string;
  evidence: AppealEvidence | null;
  status: AppealStatus;
  reviewerId: string | null;
  decision: string | null;
  decidedAt: string | null;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// DATABASE CONTAINER & COLLECTION HELPERS
// ============================================================

export interface DatabaseSchema {
  users: User[];
  userProfiles: UserProfile[];
  sessions: Session[];
  organizations: Organization[];
  organizationVerifications: OrganizationVerification[];
  recruiters: Recruiter[];
  documents: Document[];
  documentFingerprints: DocumentFingerprint[];
  documentAnalysis: DocumentAnalysis[];
  verificationReports: VerificationReport[];
  fraudReports: FraudReport[];
  evidence: Evidence[];
  compensationRecords: CompensationRecord[];
  consentRecords: ConsentRecord[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  appeals: Appeal[];
}

export type CollectionName = keyof DatabaseSchema;

export type CollectionRecord<K extends CollectionName> = DatabaseSchema[K][number];

export type PublicUser = Omit<User, 'passwordHash'> & {
  profile?: UserProfile | null;
};
