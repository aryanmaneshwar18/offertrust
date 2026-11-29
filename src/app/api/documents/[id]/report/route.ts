import type { NextRequest } from 'next/server';
import { ApiException, apiSuccess, handleApiError } from '@/lib/api/response';
import { readDb } from '@/lib/db/index';
import {
  getAuthorizedDocument,
  requireSession,
  sanitizeDocument,
  sanitizeFingerprint,
} from '@/lib/verification/document-access';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const doc = await getAuthorizedDocument(id, session);

    const db = await readDb();
    const report =
      db.verificationReports
        .filter((item) => item.documentId === doc.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;

    if (!report) {
      throw new ApiException(
        'Verification report has not been generated for this document yet.',
        404,
        'REPORT_NOT_FOUND'
      );
    }

    const analysis =
      db.documentAnalysis
        .filter((item) => item.documentId === doc.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;

    const fingerprint =
      db.documentFingerprints.find((item) => item.documentId === doc.id) ?? null;

    const matchedOrg = analysis?.domainAnalysis?.matchedOrganizationId
      ? db.organizations.find((o) => o.id === analysis.domainAnalysis?.matchedOrganizationId) ?? null
      : null;

    return apiSuccess({
      document: sanitizeDocument(doc),
      report,
      analysis,
      fingerprint: sanitizeFingerprint(fingerprint),
      organization: matchedOrg
        ? {
            id: matchedOrg.id,
            name: matchedOrg.name,
            website: matchedOrg.website,
            officialDomains: matchedOrg.officialDomains,
            verificationStatus: matchedOrg.verificationStatus,
            industry: matchedOrg.industry,
          }
        : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
