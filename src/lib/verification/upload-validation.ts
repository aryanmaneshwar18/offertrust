import path from 'node:path';
import { ApiException } from '@/lib/api/response';

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_MIME_TYPES: Record<
  string,
  { extensions: readonly string[]; ext: string; fileType: string }
> = {
  'application/pdf': { extensions: ['.pdf'], ext: 'pdf', fileType: 'pdf' },
  'image/png': { extensions: ['.png'], ext: 'png', fileType: 'png' },
  'image/jpeg': {
    extensions: ['.jpg', '.jpeg'],
    ext: 'jpg',
    fileType: 'jpg',
  },
};

export interface UploadFileMetadata {
  name: string;
  size: number;
  type: string;
}

export function validateUploadMetadata(
  file: UploadFileMetadata
): (typeof ALLOWED_MIME_TYPES)[string] {
  if (file.size <= 0) {
    throw new ApiException('Uploaded file is empty.', 400, 'EMPTY_FILE');
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new ApiException(
      'File exceeds maximum allowed size of 10 MB.',
      400,
      'FILE_TOO_LARGE'
    );
  }

  const mimeSpec = ALLOWED_MIME_TYPES[file.type];
  const extension = path.extname(file.name).toLowerCase();
  if (!mimeSpec || !mimeSpec.extensions.includes(extension)) {
    throw new ApiException(
      'File type and extension must match. Only PDF, PNG, and JPG files are accepted.',
      400,
      'UNSUPPORTED_FILE_TYPE'
    );
  }

  return mimeSpec;
}

export function validateUploadSignature(
  buffer: Buffer,
  mimeType: string,
  expectedSize: number
): void {
  if (buffer.byteLength !== expectedSize) {
    throw new ApiException(
      'Uploaded file size does not match its content.',
      400,
      'INVALID_FILE_SIZE'
    );
  }

  const matchesSignature =
    mimeType === 'application/pdf'
      ? buffer.subarray(0, 4).toString('ascii') === '%PDF'
      : mimeType === 'image/png'
        ? buffer.length >= 8 &&
          buffer[0] === 0x89 &&
          buffer[1] === 0x50 &&
          buffer[2] === 0x4e &&
          buffer[3] === 0x47 &&
          buffer[4] === 0x0d &&
          buffer[5] === 0x0a &&
          buffer[6] === 0x1a &&
          buffer[7] === 0x0a
        : mimeType === 'image/jpeg'
          ? buffer.length >= 3 &&
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff
          : false;

  if (!matchesSignature) {
    throw new ApiException(
      'File signature does not match declared MIME type.',
      400,
      'INVALID_FILE_SIGNATURE'
    );
  }
}
