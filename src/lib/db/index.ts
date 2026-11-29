import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import type { CollectionName, CollectionRecord, DatabaseSchema } from './types';

export type RecordPredicate<T> = ((record: T) => boolean) | Partial<T>;

const DEFAULT_DB_DIR = path.join(process.cwd(), 'data');
const DEFAULT_DB_FILE = path.join(DEFAULT_DB_DIR, 'offertrust-db.json');

export function getDbFilePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.join(process.cwd(), configured);
  }
  if (process.env.VERCEL === '1') {
    const tmpDb = '/tmp/offertrust-db.json';
    if (!fs.existsSync(tmpDb) && fs.existsSync(DEFAULT_DB_FILE)) {
      fs.copyFileSync(DEFAULT_DB_FILE, tmpDb);
    }
    return tmpDb;
  }
  return DEFAULT_DB_FILE;
}

export function createEmptyDatabase(): DatabaseSchema {
  return {
    users: [],
    userProfiles: [],
    sessions: [],
    organizations: [],
    organizationVerifications: [],
    recruiters: [],
    documents: [],
    documentFingerprints: [],
    documentAnalysis: [],
    verificationReports: [],
    fraudReports: [],
    evidence: [],
    compensationRecords: [],
    consentRecords: [],
    notifications: [],
    auditLogs: [],
    appeals: [],
  };
}

// Serializes mutations within the Node process so concurrent route handlers
// never overwrite each other's updates.
let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function normalizeDatabase(raw: Partial<DatabaseSchema> | null | undefined): DatabaseSchema {
  const empty = createEmptyDatabase();
  if (!raw || typeof raw !== 'object') {
    return empty;
  }

  const normalized: DatabaseSchema = { ...empty };
  (Object.keys(empty) as CollectionName[]).forEach((key) => {
    const value = raw[key];
    if (Array.isArray(value)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (normalized as any)[key] = value;
    }
  });

  return normalized;
}

async function ensureDbDirExists(filePath: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fsp.mkdir(dir, { recursive: true });
}

async function writeAtomic(filePath: string, payload: string): Promise<void> {
  await ensureDbDirExists(filePath);
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2, 8)}.tmp`;

  try {
    await fsp.writeFile(tempPath, payload, 'utf8');
    await fsp.rename(tempPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tempPath)) {
        await fsp.unlink(tempPath);
      }
    } catch {
      // Ignore cleanup failures
    }
    throw err;
  }
}

function matchesPredicate<T extends object>(
  record: T,
  predicate: RecordPredicate<T>
): boolean {
  if (typeof predicate === 'function') {
    return predicate(record);
  }

  for (const [key, expected] of Object.entries(predicate)) {
    if (expected === undefined) continue;
    const actual = (record as Record<string, unknown>)[key];
    if (actual !== expected) {
      return false;
    }
  }
  return true;
}

let cachedDb: DatabaseSchema | null = null;
let cachedDbPath: string | null = null;

/**
 * Reads the entire JSON database from disk (with in-memory cache for speed),
 * initializing an empty database file if one does not yet exist.
 */
export async function readDb(): Promise<DatabaseSchema> {
  const filePath = getDbFilePath();
  if (cachedDb && cachedDbPath === filePath) {
    return cachedDb;
  }

  try {
    const raw = await fsp.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    cachedDb = normalizeDatabase(parsed);
    cachedDbPath = filePath;
    return cachedDb;
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr?.code === 'ENOENT') {
      const empty = createEmptyDatabase();
      await writeAtomic(filePath, JSON.stringify(empty, null, 2));
      cachedDb = empty;
      cachedDbPath = filePath;
      return empty;
    }
    throw err;
  }
}

/**
 * Writes the complete database snapshot to disk atomically under a write lock.
 */
export async function writeDb(data: DatabaseSchema): Promise<void> {
  return withWriteLock(async () => {
    const filePath = getDbFilePath();
    const normalized = normalizeDatabase(data);
    await writeAtomic(filePath, JSON.stringify(normalized, null, 2));
    cachedDb = normalized;
    cachedDbPath = filePath;
  });
}

/**
 * Returns all records in the requested collection.
 */
export async function getCollection<K extends CollectionName>(
  collection: K
): Promise<DatabaseSchema[K]> {
  const db = await readDb();
  return [...db[collection]] as DatabaseSchema[K];
}

/**
 * Inserts a new record into the specified collection and persists the change.
 */
export async function insertRecord<K extends CollectionName>(
  collection: K,
  record: CollectionRecord<K>
): Promise<CollectionRecord<K>> {
  return withWriteLock(async () => {
    const db = await readDb();
    const existingList = db[collection] as Array<CollectionRecord<K>>;
    const recordId = (record as { id?: string }).id;

    if (recordId && existingList.some((item) => (item as { id?: string }).id === recordId)) {
      throw new Error(
        `Duplicate record ID "${recordId}" in collection "${collection}".`
      );
    }

    existingList.push(record);
    await writeAtomic(getDbFilePath(), JSON.stringify(db, null, 2));
    return record;
  });
}

/**
 * Updates an existing record by ID in the specified collection.
 * Returns the updated record, or `null` if no record matched `id`.
 */
export async function updateRecord<K extends CollectionName>(
  collection: K,
  id: string,
  updates: Partial<Omit<CollectionRecord<K>, 'id'>>
): Promise<CollectionRecord<K> | null> {
  return withWriteLock(async () => {
    const db = await readDb();
    const list = db[collection] as Array<CollectionRecord<K>>;
    const index = list.findIndex((item) => (item as { id?: string }).id === id);

    if (index === -1) {
      return null;
    }

    const current = list[index];
    const hasUpdatedAt =
      Object.prototype.hasOwnProperty.call(current, 'updatedAt') ||
      Object.prototype.hasOwnProperty.call(updates, 'updatedAt');

    const updated = {
      ...current,
      ...updates,
      id: (current as { id: string }).id,
      ...(hasUpdatedAt
        ? {
            updatedAt:
              (updates as { updatedAt?: string }).updatedAt ??
              new Date().toISOString(),
          }
        : {}),
    } as CollectionRecord<K>;

    list[index] = updated;
    await writeAtomic(getDbFilePath(), JSON.stringify(db, null, 2));
    return updated;
  });
}

/**
 * Finds the first record in a collection matching a predicate function or partial object.
 */
export async function findRecord<K extends CollectionName>(
  collection: K,
  predicate: RecordPredicate<CollectionRecord<K>>
): Promise<CollectionRecord<K> | null> {
  const db = await readDb();
  const list = db[collection] as Array<CollectionRecord<K>>;
  const match = list.find((item) => matchesPredicate(item, predicate));
  return match ?? null;
}

/**
 * Finds all records in a collection matching an optional predicate function or partial object.
 */
export async function findRecords<K extends CollectionName>(
  collection: K,
  predicate?: RecordPredicate<CollectionRecord<K>>
): Promise<DatabaseSchema[K]> {
  const db = await readDb();
  const list = db[collection] as Array<CollectionRecord<K>>;
  if (!predicate) {
    return [...list] as DatabaseSchema[K];
  }
  return list.filter((item) => matchesPredicate(item, predicate)) as DatabaseSchema[K];
}

/**
 * Deletes a record by ID from the specified collection.
 * Returns `true` if a record was removed, `false` if not found.
 */
export async function deleteRecord<K extends CollectionName>(
  collection: K,
  id: string
): Promise<boolean> {
  return withWriteLock(async () => {
    const db = await readDb();
    const list = db[collection] as Array<CollectionRecord<K>>;
    const initialLength = list.length;
    const filtered = list.filter((item) => (item as { id?: string }).id !== id);

    if (filtered.length === initialLength) {
      return false;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (db as any)[collection] = filtered;
    await writeAtomic(getDbFilePath(), JSON.stringify(db, null, 2));
    return true;
  });
}

export * from './types';
