import { promises as fsp } from 'node:fs';
import path from 'node:path';
import type { NextRequest } from 'next/server';
import { ApiException, apiSuccess, handleApiError } from '@/lib/api/response';
import { checkRateLimit, getClientIp } from '@/lib/api/rate-limit';
import { uploadDocumentMetadataSchema } from '@/lib/api/validation';
import { insertRecord } from '@/lib/db/index';
import type { Document } from '@/lib/db/types';
import { generateId } from '@/lib/utils';
import { requireSession, sanitizeDocument } from '@/lib/verification/document-access';
import { generateSHA256 } from '@/lib/verification/fingerprint';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

const ALLOWED_MIME_TYPES: Record<string, { ext: string; fileType: string }> = {
  'application/pdf': { ext: 'pdf', fileType: 'pdf' },
  'image/png': { ext: 'png', fileType: 'png' },
  'image/jpeg': { ext: 'jpg', fileType: 'jpg' },
};

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.byteLength < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return false;
}

function optionalFormValue(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const ip = getClientIp(request.headers);
    const rate = checkRateLimit(`upload:${session.user.id}:${ip}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiException(
        `Upload rate limit exceeded. Please retry in ${rate.retryAfterSeconds}s.`,
        429,
        'RATE_LIMIT_EXCEEDED'
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new ApiException(
        'Invalid multipart form data payload.',
        400,
        'INVALID_FORM_DATA'
      );
    }

    const uploaded = formData.get('file');
    if (!(uploaded instanceof File)) {
      throw new ApiException('A document file is required.', 400, 'FILE_REQUIRED');
    }

    if (uploaded.size <= 0) {
      throw new ApiException('Uploaded file is empty.', 400, 'EMPTY_FILE');
    }

    if (uploaded.size > MAX_FILE_SIZE_BYTES) {
      throw new ApiException(
        'File exceeds maximum allowed size of 10 MB.',
        400,
        'FILE_TOO_LARGE'
      );
    }

    const mimeSpec = ALLOWED_MIME_TYPES[uploaded.type];
    const ext = path.extname(uploaded.name).toLowerCase();
    if (!mimeSpec || (ext && !ALLOWED_EXTENSIONS.has(ext))) {
      throw new ApiException(
        'Unsupported file type. Only PDF, PNG, and JPG files are accepted.',
        400,
        'UNSUPPORTED_FILE_TYPE'
      );
    }

    const metadataParsed = uploadDocumentMetadataSchema.parse({
      companyName: optionalFormValue(formData, 'companyName'),
      recruiterName: optionalFormValue(formData, 'recruiterName'),
      recruiterEmail: optionalFormValue(formData, 'recruiterEmail'),
      jobTitle: optionalFormValue(formData, 'jobTitle'),
      referenceId: optionalFormValue(formData, 'referenceId'),
    });

    const arrayBuffer = await uploaded.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!matchesMagicBytes(buffer, uploaded.type)) {
      throw new ApiException(
        'File signature does not match declared MIME type.',
        400,
        'INVALID_FILE_SIGNATURE'
      );
    }

    const documentId = crypto.randomUUID();
    const storedFileName = `${documentId}.${mimeSpec.ext}`;
    const isVercel = process.env.VERCEL === '1';
    const uploadsDir = isVercel
      ? '/tmp/offertrust-uploads'
      : path.join(process.cwd(), 'data', 'uploads');
    const absoluteTargetPath = path.join(uploadsDir, storedFileName);
    const relativeStoragePath = isVercel
      ? path.join('/tmp/offertrust-uploads', storedFileName)
      : path.join('data', 'uploads', storedFileName);

    await fsp.mkdir(uploadsDir, { recursive: true });
    await fsp.writeFile(absoluteTargetPath, buffer);

    const now = new Date().toISOString();
    const safeDisplayName = path.basename(uploaded.name).slice(0, 200) || storedFileName;

    const documentRecord: Document = {
      id: documentId,
      uploadedBy: session.user.id,
      fileName: safeDisplayName,
      fileType: mimeSpec.fileType,
      fileSize: buffer.byteLength,
      storagePath: relativeStoragePath,
      mimeType: uploaded.type,
      status: 'uploaded',
      companyName: metadataParsed.companyName ?? null,
      recruiterName: metadataParsed.recruiterName ?? null,
      recruiterEmail: metadataParsed.recruiterEmail ?? null,
      jobTitle: metadataParsed.jobTitle ?? null,
      referenceId: metadataParsed.referenceId ?? null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    await insertRecord('documents', documentRecord);

    const sha256Hash = generateSHA256(buffer);
    await insertRecord('documentFingerprints', {
      id: generateId('fp'),
      documentId,
      sha256Hash,
      normalizedTextHash: null,
      contentLength: null,
      extractedText: null,
      metadata: null,
      isDemo: false,
      createdAt: now,
    });

    await insertRecord('auditLogs', {
      id: generateId('audit'),
      userId: session.user.id,
      action: 'document.upload',
      entityType: 'document',
      entityId: documentId,
      details: {
        targetName: safeDisplayName,
        newStatus: 'uploaded',
        metadata: {
          fileType: mimeSpec.fileType,
          fileSize: buffer.byteLength,
          sha256Prefix: sha256Hash.slice(0, 12),
        },
      },
      ipAddress:
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      userAgent: request.headers.get('user-agent') ?? null,
      createdAt: now,
    });

    return apiSuccess(
      {
        document: sanitizeDocument(documentRecord),
        sha256Hash,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
