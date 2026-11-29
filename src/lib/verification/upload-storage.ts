import path from 'node:path';

export function getUploadDirectory(): string {
  return process.env.VERCEL === '1'
    ? '/tmp/offertrust-uploads'
    : path.join(process.cwd(), 'data', 'uploads');
}

export function resolveSafeUploadPath(storagePath: string): string {
  const uploadsRoot = path.resolve(getUploadDirectory());
  const resolved = path.isAbsolute(storagePath)
    ? path.resolve(storagePath)
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), storagePath);

  if (resolved.startsWith(uploadsRoot + path.sep) || resolved === uploadsRoot) {
    return resolved;
  }

  return path.join(uploadsRoot, path.basename(storagePath));
}
