import type { Session } from 'next-auth';
import { ApiException } from '@/lib/api/response';
import { auth } from '@/lib/auth';
import { readDb } from '@/lib/db/index';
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

  const db = await readDb();
  const user =
    db.users.find((item) => item.id === session.user.id) ??
    db.users.find(
      (item) =>
        item.email.toLowerCase() === (session.user.email ?? '').toLowerCase()
    );

  if (!user) {
    throw new ApiException('Authenticated account no longer exists.', 401, 'UNAUTHORIZED');
  }
  if (!user.isActive) {
    throw new ApiException(
      'Your account has been deactivated. Contact an administrator.',
      403,
      'ACCOUNT_INACTIVE'
    );
  }

  return {
    ...session,
    user: {
      ...session.user,
      id: user.id,
      email: user.email,
      role: user.role,
    },
  };
}

export function canAccessDocument(
  doc: Pick<Document, 'uploadedBy'>,
  user: Pick<NonNullable<Session['user']>, 'id' | 'role'> | null | undefined
): boolean {
  return doc.uploadedBy === user?.id || user?.role === 'admin';
}

export async function getAuthorizedDocument(
  documentId: string,
  session: Session
): Promise<Document> {
  const cleanId = documentId.trim();
  if (!cleanId) {
    throw new ApiException('Document ID is required.', 400, 'INVALID_DOCUMENT_ID');
  }

  const db = await readDb();
  const doc = db.documents.find((item) => item.id === cleanId) ?? null;
  if (!doc) {
    throw new ApiException('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  if (!canAccessDocument(doc, session.user)) {
    throw new ApiException(
      'You do not have permission to access this document.',
      403,
      'FORBIDDEN'
    );
  }

  return doc;
}
