import type { NextRequest } from 'next/server';
import { apiSuccess, handleApiError } from '@/lib/api/response';
import { getAuthorizedDocument, requireSession } from '@/lib/verification/document-access';
import { processDocument } from '@/lib/verification/engine';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    await getAuthorizedDocument(id, session);

    const result = await processDocument(id);

    return apiSuccess({
      ...result,
      reportId: result.reportId,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
