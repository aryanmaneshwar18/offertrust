import type { ExtractedCompensationInfo, ExtractedEntities } from './types';

const EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;

// Supports US (+1 / 10-digit) and India (+91 / 10-digit starting 6-9) phone formats
const US_PHONE_REGEX = /(?:\+?1[\s.-]?)?\(?\b[2-9]\d{2}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g;
const IN_PHONE_REGEX = /(?:\+?91[\s.-]?|0)?\b[6-9]\d{4}[\s.-]?\d{5}\b/g;

// ISO dates, slash/dash numeric dates, and spelled-out month dates
const DATE_PATTERNS: RegExp[] = [
  /\b20\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b/g,
  /\b(?:0?[1-9]|1[0-2])[/-](?:0?[1-9]|[12]\d|3[01])[/-](?:19|20)\d{2}\b/g,
  /\b(?:0?[1-9]|[12]\d|3[01])[/-](?:0?[1-9]|1[0-2])[/-](?:19|20)\d{2}\b/g,
  /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+(?:19|20)\d{2}\b/gi,
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(?:19|20)\d{2}\b/gi,
];

function uniqueStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function parseNumericAmount(raw: string): number | undefined {
  const cleaned = raw.replace(/,/g, '').trim();
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function cleanCapturedValue(value: string | undefined): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/\s+/g, ' ')
    .replace(/[|•]+$/g, '')
    .trim();
  if (cleaned.length < 2 || cleaned.length > 140) return null;
  return cleaned;
}

function extractFirstMatch(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match?.[1]) {
      const cleaned = cleanCapturedValue(match[1]);
      if (cleaned) return cleaned;
    }
  }
  return null;
}

function extractCompensation(text: string): ExtractedCompensationInfo {
  const rawMatches: string[] = [];
  let currency: string | undefined;
  let frequency: ExtractedCompensationInfo['frequency'] = 'annual';
  let baseSalary: number | undefined;
  let salaryMin: number | undefined;
  let salaryMax: number | undefined;
  let signingBonus: number | undefined;
  let equityGrant: string | undefined;

  // USD patterns: $190,000, $190k, USD 190,000, $85/hr, $12,000/month
  const usdRegex =
    /(?:USD\s*\$?|\$)\s*(\d{1,3}(?:,\d{3})+|\d{4,7})(?:\s*[-–to]+\s*(?:USD\s*\$?|\$)?\s*(\d{1,3}(?:,\d{3})+|\d{4,7}))?(?:\s*\/?\s*(yr|year|annual|annually|annum|month|mo|monthly|hr|hour|hourly|week|weekly))?/gi;
  for (const match of text.matchAll(usdRegex)) {
    rawMatches.push(match[0].trim());
    const amount1 = parseNumericAmount(match[1]);
    const amount2 = match[2] ? parseNumericAmount(match[2]) : undefined;
    const unit = (match[3] ?? '').toLowerCase();
    const contextWindow = text.slice(Math.max(0, (match.index ?? 0) - 45), (match.index ?? 0) + 20).toLowerCase();

    if (/sign[- ]?on|signing\s+bonus/.test(contextWindow) && amount1) {
      signingBonus = signingBonus ?? amount1;
      continue;
    }

    if (amount1 && !/deposit|fee|laptop|equipment|training/.test(contextWindow)) {
      currency = currency ?? 'USD';
      if (unit.startsWith('hr') || unit.startsWith('hour')) {
        frequency = 'hourly';
      } else if (unit.startsWith('mo')) {
        frequency = 'monthly';
      }

      if (amount2 && amount2 >= amount1) {
        salaryMin = salaryMin ?? amount1;
        salaryMax = salaryMax ?? amount2;
        baseSalary = baseSalary ?? Math.round((amount1 + amount2) / 2);
      } else if (baseSalary === undefined) {
        baseSalary = amount1;
        salaryMin = amount1;
        salaryMax = amount1;
      }
    }
  }

  // Shorthand USD k notation e.g. $180k
  const usdKRegex = /\$\s*(\d{2,3})\s*[kK]\b(?:\s*[-–to]+\s*\$?\s*(\d{2,3})\s*[kK]\b)?/g;
  for (const match of text.matchAll(usdKRegex)) {
    rawMatches.push(match[0].trim());
    const minVal = parseNumericAmount(match[1]) ? parseNumericAmount(match[1])! * 1000 : undefined;
    const maxVal = match[2] && parseNumericAmount(match[2]) ? parseNumericAmount(match[2])! * 1000 : undefined;
    if (minVal && baseSalary === undefined) {
      currency = currency ?? 'USD';
      frequency = 'annual';
      salaryMin = minVal;
      salaryMax = maxVal ?? minVal;
      baseSalary = maxVal ? Math.round((minVal + maxVal) / 2) : minVal;
    }
  }

  // INR & CTC patterns: ₹18,00,000, INR 24,00,000, Rs. 15,00,000, 18.5 LPA, CTC 24 LPA
  const lpaRegex = /(?:CTC\s*[:\-]?\s*)?(?:₹|INR|Rs\.?)?\s*(\d{1,3}(?:\.\d{1,2})?)\s*(?:LPA|Lakhs?\s*(?:per\s*annum|p\.?a\.?))/gi;
  for (const match of text.matchAll(lpaRegex)) {
    rawMatches.push(match[0].trim());
    const lpa = parseNumericAmount(match[1]);
    if (lpa && baseSalary === undefined) {
      currency = 'INR';
      frequency = 'annual';
      const inrValue = Math.round(lpa * 100_000);
      baseSalary = inrValue;
      salaryMin = inrValue;
      salaryMax = inrValue;
    }
  }

  const inrRegex = /(?:₹|INR|Rs\.?)\s*(\d{1,2}(?:,\d{2})*(?:,\d{3})+|\d{5,8})(?:\s*[-–to]+\s*(?:₹|INR|Rs\.?)?\s*(\d{1,2}(?:,\d{2})*(?:,\d{3})+|\d{5,8}))?/gi;
  for (const match of text.matchAll(inrRegex)) {
    rawMatches.push(match[0].trim());
    const v1 = parseNumericAmount(match[1]);
    const v2 = match[2] ? parseNumericAmount(match[2]) : undefined;
    if (v1 && baseSalary === undefined) {
      currency = 'INR';
      frequency = 'annual';
      salaryMin = v1;
      salaryMax = v2 && v2 >= v1 ? v2 : v1;
      baseSalary = v2 && v2 >= v1 ? Math.round((v1 + v2) / 2) : v1;
    }
  }

  const equityMatch = text.match(/\b(\d{1,3}(?:,\d{3})*\s+(?:RSUs?|stock\s+options?|shares?)(?:\s+over\s+\d+\s+years?)?)/i);
  if (equityMatch?.[1]) {
    equityGrant = equityMatch[1].trim();
  }

  return {
    rawMatches: uniqueStrings(rawMatches).slice(0, 10),
    baseSalary,
    salaryMin,
    salaryMax,
    currency,
    frequency,
    signingBonus,
    equityGrant,
  };
}

/**
 * Extracts structured entities from offer letter text using deterministic regex heuristics.
 */
export function extractEntities(text: string): ExtractedEntities {
  const safeText = text ?? '';

  const emails = uniqueStrings(
    (safeText.match(EMAIL_REGEX) ?? []).map((e) => e.toLowerCase())
  );

  const phones = uniqueStrings([
    ...(safeText.match(US_PHONE_REGEX) ?? []),
    ...(safeText.match(IN_PHONE_REGEX) ?? []),
  ]);

  const dateMatches: string[] = [];
  for (const regex of DATE_PATTERNS) {
    const found = safeText.match(regex);
    if (found) dateMatches.push(...found);
  }
  const dates = uniqueStrings(dateMatches);

  const companyName = extractFirstMatch(safeText, [
    /(?:company|organization|employer)\s*(?:name)?\s*[:\-]\s*([^\n|;]+)/i,
    /welcome\s+to\s+([A-Z][A-Za-z0-9&.,' -]{2,60}(?:Inc\.?|LLC|Ltd\.?|Corp\.?|Solutions|Systems|Technologies|Labs|Analytics)?)/,
    /([A-Z][A-Za-z0-9&.' -]{2,50}\s+(?:Solutions|Systems|Technologies|Analytics|Dynamics|Corp\.?|Inc\.?|LLC|Pvt\.?\s*Ltd\.?))/,
  ]);

  const jobTitle = extractFirstMatch(safeText, [
    /(?:job\s*title|position|role|designation|title)\s*[:\-]\s*([^\n|;]+)/i,
    /offer\s+(?:of\s+employment\s+)?(?:for|as)\s+(?:the\s+)?(?:position|role)\s+of\s+([^\n.,;|]+)/i,
  ]);

  const referenceId = extractFirstMatch(safeText, [
    /(?:reference\s*(?:id|no\.?|number|#)?|ref(?:erence)?\s*id|offer\s*(?:id|code|no\.?)|req(?:uisition)?\s*(?:id|no\.?))\s*[:\-#]\s*([A-Za-z0-9][A-Za-z0-9\-_/]{3,40})/i,
    /\b([A-Z]{2,5}-(?:OFF-|20\d{2}-)?\d{3,6}(?:-[A-Z0-9]+)?)\b/,
  ]);

  const joiningDate = extractFirstMatch(safeText, [
    /(?:joining\s*date|start\s*date|date\s*of\s*joining|commencement\s*date|doj)\s*[:\-]\s*([A-Za-z0-9, /.-]{4,35})/i,
    /(?:start|join(?:ing)?)\s+(?:on|date\s+of)\s+([A-Za-z]+\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/i,
  ]);

  const offerDate = extractFirstMatch(safeText, [
    /(?:offer\s*date|issued\s*(?:on|date)|date\s*of\s*issue)\s*[:\-]\s*([A-Za-z0-9, /.-]{4,35})/i,
  ]);

  const candidateName = extractFirstMatch(safeText, [
    /(?:candidate(?:\s*name)?|offered\s*to)\s*[:\-]\s*([A-Z][A-Za-z.' -]{2,60}?)(?=\s*(?:\||$|\n|Position|Role|Title|Email))/,
    /dear\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*,/,
  ]);

  const recruiterName = extractFirstMatch(safeText, [
    /(?:recruiter(?:\s*name)?|signatory|hiring\s*manager|contact(?:\s*person)?)\s*[:\-]\s*([A-Z][A-Za-z.' -]{2,60}?)(?=\s*(?:\||$|\n|,|\(|<|[a-z0-9._%+-]+@))/,
  ]);

  const compensation = extractCompensation(safeText);

  return {
    emails,
    phones,
    dates,
    compensation,
    companyName,
    jobTitle,
    referenceId,
    joiningDate,
    offerDate,
    candidateName,
    recruiterName,
  };
}
