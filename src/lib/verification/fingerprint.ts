import crypto from 'node:crypto';
import { readDb } from '@/lib/db/index';
import type { SimilarDocumentMatch } from '@/lib/db/types';
import type { DuplicateResult } from './types';

export function normalizeText(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateSHA256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function generateTextHash(text: string): string {
  const normalized = normalizeText(text);
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

function tokenizeForJaccard(text: string): Set<string> {
  const tokens = normalizeText(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);

  const shingles = new Set<string>(tokens);
  for (let i = 0; i < tokens.length - 1; i += 1) {
    shingles.add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return shingles;
}

/**
 * Computes Jaccard similarity coefficient (0.0 to 1.0) across normalized tokens and bigrams.
 */
export function calculateSimilarity(text1: string, text2: string): number {
  const setA = tokenizeForJaccard(text1);
  const setB = tokenizeForJaccard(text2);

  if (setA.size === 0 || setB.size === 0) {
    return 0;
  }

  let intersection = 0;
  const smaller = setA.size <= setB.size ? setA : setB;
  const larger = setA.size <= setB.size ? setB : setA;

  for (const token of smaller) {
    if (larger.has(token)) {
      intersection += 1;
    }
  }

  const union = setA.size + setB.size - intersection;
  if (union <= 0) return 0;

  return Number((intersection / union).toFixed(3));
}

/**
 * Searches existing document fingerprints for exact SHA-256, normalized text hash,
 * or structural template similarity matches.
 */
export async function findDuplicates(
  sha256: string,
  normalizedText: string,
  documentId: string
): Promise<DuplicateResult> {
  const db = await readDb();
  const cleanNormalized = normalizeText(normalizedText);
  const targetTextHash = cleanNormalized ? generateTextHash(cleanNormalized) : '';

  const docNameById = new Map<string, string>();
  for (const doc of db.documents) {
    docNameById.set(doc.id, doc.fileName);
  }

  const matches: SimilarDocumentMatch[] = [];
  let exactFileMatch = false;
  let exactTextMatch = false;
  let highestSimilarity = 0;

  for (const fp of db.documentFingerprints) {
    if (fp.documentId === documentId) continue;

    const fileName = docNameById.get(fp.documentId) ?? 'Archived Document';
    const matchedAt = fp.createdAt;

    if (sha256 && fp.sha256Hash === sha256) {
      exactFileMatch = true;
      highestSimilarity = 1;
      matches.push({
        documentId: fp.documentId,
        fileName,
        similarityScore: 1,
        matchType: 'exact_hash',
        matchedAt,
      });
      continue;
    }

    if (targetTextHash && fp.normalizedTextHash && fp.normalizedTextHash === targetTextHash) {
      exactTextMatch = true;
      highestSimilarity = Math.max(highestSimilarity, 0.99);
      matches.push({
        documentId: fp.documentId,
        fileName,
        similarityScore: 0.99,
        matchType: 'normalized_text',
        matchedAt,
      });
      continue;
    }

    if (cleanNormalized.length >= 40 && fp.extractedText && fp.extractedText.length >= 40) {
      const similarity = calculateSimilarity(cleanNormalized, fp.extractedText);
      if (similarity >= 0.6) {
        highestSimilarity = Math.max(highestSimilarity, similarity);
        matches.push({
          documentId: fp.documentId,
          fileName,
          similarityScore: similarity,
          matchType: 'template_structure',
          matchedAt,
        });
      }
    }
  }

  matches.sort((a, b) => b.similarityScore - a.similarityScore);

  const duplicateCount = matches.length;
  let statusLabel = 'unique';
  if (exactFileMatch) {
    statusLabel = 'exact_file_duplicate';
  } else if (exactTextMatch) {
    statusLabel = 'exact_text_duplicate';
  } else if (duplicateCount > 0) {
    statusLabel = `${duplicateCount}_template_matches`;
  }

  return {
    duplicateCount,
    exactFileMatch,
    exactTextMatch,
    highestSimilarity,
    statusLabel,
    matches: matches.slice(0, 10),
  };
}
