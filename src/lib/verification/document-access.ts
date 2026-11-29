import type { Session } from 'next-auth';
import { ApiException } from '@/lib/api/response';
import { auth } from '@/lib/auth';
import { findRecord } from '@/lib/db/index';
import type { Document, DocumentFingerprint } from '@/lib/db/types';

export type SafeDocument = Omit<Document, 'storagePath'>;

export interface SafeFingerprint {
  id: string;
  documentId: string;
  sha256Hash: string;
  normalizedTextHash: string | null;
  contentLength: number | null;
  metadata: DocumentFingerprint['metadata'];
  createdAt: string;
}

export function sanitizeDocument(doc: Document): SafeDocument {
  const { storagePath: _omit, ...safeDoc } = doc;
  void _omit;
  return safeDoc;
}

export function sanitizeFingerprint(
  fp: DocumentFingerprint | null | undefined
): SafeFingerprint | null {
  if (!fp) return null;
  return {
    id: fp.id,
    documentId: fp.documentId,
    sha256Hash: fp.sha256Hash,
    normalizedTextHash: fp.normalizedTextHash,
    contentLength: fp.contentLength,
    metadata: fp.metadata,
    createdAt: fp.createdAt,
  };
}

export async function requireSession(): Promise<Session & { user: NonNullable<Session['user']> }> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new ApiException('Authentication required.', 401, 'UNAUTHORIZED');
  }
  return session as Session & { user: NonNullable<Session['user']> };
}

export async function getAuthorizedDocument(
  documentId: string,
  session: Session
): Promise<Document> {
  const cleanId = documentId.trim();
  if (!cleanId) {
    throw new ApiException('Document ID is required.', 400, 'INVALID_DOCUMENT_ID');
  }

  const doc = await findRecord('documents', { id: cleanId });
  if (!doc) {
    throw new ApiException('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  const isOwner = doc.uploadedBy === session.user?.id;
  const isAdmin = session.user?.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new ApiException(
      'You do not have permission to access this document.',
      403,
      'FORBIDDEN'
    );
  }

  return doc;
}
