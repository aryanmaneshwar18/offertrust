import type { NextRequest } from 'next/server';
import { apiPaginated, handleApiError } from '@/lib/api/response';
import { documentQuerySchema } from '@/lib/api/validation';
import { readDb } from '@/lib/db/index';
import type { DocumentAnalysis, VerificationReport } from '@/lib/db/types';
import { requireSession, sanitizeDocument } from '@/lib/verification/document-access';

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);

    const parsed = documentQuerySchema.parse({
      page: searchParams.get('page') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
      search: searchParams.get('search') ?? undefined,
      sortBy: searchParams.get('sortBy') ?? undefined,
      sortOrder: searchParams.get('sortOrder') ?? undefined,
      status: searchParams.get('status') ?? undefined,
      riskLevel: searchParams.get('riskLevel') ?? undefined,
      companyName: searchParams.get('companyName') ?? undefined,
    });

    const db = await readDb();
    const isAdmin = session.user.role === 'admin';

    const analysisByDoc = new Map<string, DocumentAnalysis>();
    for (const item of db.documentAnalysis) {
      const existing = analysisByDoc.get(item.documentId);
      if (!existing || item.createdAt > existing.createdAt) {
        analysisByDoc.set(item.documentId, item);
      }
    }

    const reportByDoc = new Map<string, VerificationReport>();
    for (const rep of db.verificationReports) {
      const existing = reportByDoc.get(rep.documentId);
      if (!existing || rep.createdAt > existing.createdAt) {
        reportByDoc.set(rep.documentId, rep);
      }
    }

    const searchLower = parsed.search?.toLowerCase();
    const companyFilter = parsed.companyName?.toLowerCase();

    const filtered = db.documents.filter((doc) => {
      if (!isAdmin && doc.uploadedBy !== session.user.id) {
        return false;
      }
      if (parsed.status && doc.status !== parsed.status) {
        return false;
      }
      if (companyFilter && !(doc.companyName ?? '').toLowerCase().includes(companyFilter)) {
        return false;
      }

      const analysis = analysisByDoc.get(doc.id);
      if (parsed.riskLevel && analysis?.riskLevel !== parsed.riskLevel) {
        return false;
      }

      if (searchLower) {
        const haystack = [
          doc.fileName,
          doc.companyName,
          doc.recruiterName,
          doc.recruiterEmail,
          doc.jobTitle,
          doc.referenceId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchLower)) {
          return false;
        }
      }

      return true;
    });

    filtered.sort((a, b) => {
      const cmp = a.createdAt.localeCompare(b.createdAt);
      return parsed.sortOrder === 'asc' ? cmp : -cmp;
    });

    const total = filtered.length;
    const start = (parsed.page - 1) * parsed.limit;
    const paged = filtered.slice(start, start + parsed.limit).map((doc) => {
      const analysis = analysisByDoc.get(doc.id) ?? null;
      const report = reportByDoc.get(doc.id) ?? null;
      return {
        ...sanitizeDocument(doc),
        riskScore: analysis?.overallRiskScore ?? null,
        riskLevel: analysis?.riskLevel ?? null,
        reportId: report?.id ?? null,
        reportCode: report?.reportCode ?? null,
        verificationStatus: report?.status ?? null,
      };
    });

    return apiPaginated(paged, {
      page: parsed.page,
      limit: parsed.limit,
      total,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
