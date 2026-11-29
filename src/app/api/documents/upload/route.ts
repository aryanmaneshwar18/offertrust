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
import { getUploadDirectory } from '@/lib/verification/upload-storage';
import {
  validateUploadMetadata,
  validateUploadSignature,
} from '@/lib/verification/upload-validation';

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

    const mimeSpec = validateUploadMetadata(uploaded);

    const metadataParsed = uploadDocumentMetadataSchema.parse({
      companyName: optionalFormValue(formData, 'companyName'),
      recruiterName: optionalFormValue(formData, 'recruiterName'),
      recruiterEmail: optionalFormValue(formData, 'recruiterEmail'),
      jobTitle: optionalFormValue(formData, 'jobTitle'),
      referenceId: optionalFormValue(formData, 'referenceId'),
    });

    const arrayBuffer = await uploaded.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    validateUploadSignature(buffer, uploaded.type, uploaded.size);

    const documentId = crypto.randomUUID();
    const storedFileName = `${documentId}.${mimeSpec.ext}`;
    const uploadsDir = getUploadDirectory();
    const absoluteTargetPath = path.join(
      /*turbopackIgnore: true*/ uploadsDir,
      storedFileName
    );
    const relativeStoragePath =
      process.env.VERCEL === '1'
        ? absoluteTargetPath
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
