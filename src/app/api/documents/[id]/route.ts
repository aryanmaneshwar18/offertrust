import { promises as fsp } from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import { apiSuccess, handleApiError } from '@/lib/api/response';
import { deleteRecord, insertRecord, readDb } from '@/lib/db/index';
import { generateId } from '@/lib/utils';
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
    const analysis =
      db.documentAnalysis
        .filter((item) => item.documentId === doc.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;

    const report =
      db.verificationReports
        .filter((item) => item.documentId === doc.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;

    const fingerprint =
      db.documentFingerprints.find((item) => item.documentId === doc.id) ?? null;

    return apiSuccess({
      document: sanitizeDocument(doc),
      analysis,
      report,
      fingerprint: sanitizeFingerprint(fingerprint),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const doc = await getAuthorizedDocument(id, session);

    const db = await readDb();

    // Remove associated fingerprint, analysis, and report records
    const fingerprints = db.documentFingerprints.filter((fp) => fp.documentId === doc.id);
    for (const fp of fingerprints) {
      await deleteRecord('documentFingerprints', fp.id);
    }

    const analyses = db.documentAnalysis.filter((a) => a.documentId === doc.id);
    for (const a of analyses) {
      await deleteRecord('documentAnalysis', a.id);
    }

    const reports = db.verificationReports.filter((r) => r.documentId === doc.id);
    for (const r of reports) {
      await deleteRecord('verificationReports', r.id);
    }

    // Safely delete file inside data/uploads if it exists
    const uploadsRoot = path.resolve(process.cwd(), 'data', 'uploads');
    const candidatePath = path.resolve(process.cwd(), doc.storagePath);
    if (candidatePath.startsWith(uploadsRoot + path.sep)) {
      await fsp.unlink(candidatePath).catch(() => undefined);
    }

    await deleteRecord('documents', doc.id);

    await insertRecord('auditLogs', {
      id: generateId('audit'),
      userId: session.user.id,
      action: 'document.delete',
      entityType: 'document',
      entityId: doc.id,
      details: {
        previousStatus: doc.status,
        targetName: doc.fileName,
      },
      ipAddress:
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      userAgent: request.headers.get('user-agent') ?? null,
      createdAt: new Date().toISOString(),
    });

    return apiSuccess({
      deleted: true,
      id: doc.id,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
