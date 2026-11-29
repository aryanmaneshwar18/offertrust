import type { Finding } from './types';

const DEMO_SOURCE_LABEL = 'Rule-based Analysis (Demo Mode)';

function extractSnippet(text: string, match: RegExpMatchArray): string {
  const index = match.index ?? 0;
  const start = Math.max(0, index - 35);
  const end = Math.min(text.length, index + match[0].length + 55);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

/**
 * Executes deterministic heuristic & regex fraud pattern checks labeled as
 * Rule-based Analysis (Demo Mode).
 */
export function runDemoAnalysis(text: string): Finding[] {
  const findings: Finding[] = [];
  const safeText = (text ?? '').trim();

  if (safeText.length < 25) {
    findings.push({
      id: 'demo-limited-text',
      category: 'content',
      severity: 'low',
      title: 'Limited Text Available for Rule-based Inspection',
      description:
        'Rule-based Analysis (Demo Mode): Insufficient readable text layer was extracted from the artifact. Image-based or scanned documents should be cross-checked alongside original offer emails.',
      recommendation: 'Upload the original text-selectable PDF offer letter or verify recruiter domain directly.',
      source: DEMO_SOURCE_LABEL,
    });
    return findings;
  }

  // 1. Payment / deposit / crypto / equipment fee requests
  const paymentPattern =
    /\b(?:wire\s+transfer|zelle|venmo|cashapp|western\s+union|moneygram|gift\s*cards?|crypto(?:currency)?|bitcoin|btc|eth(?:ereum)?|usdt|refundable\s+(?:deposit|fee)|equipment\s+(?:deposit|fee)|laptop\s+(?:deposit|fee)|training\s+(?:certification\s+)?fee|registration\s+fee|processing\s+fee|security\s+deposit|fund\s+(?:a\s+)?(?:test\s+)?wallet|reimburs(?:ed|ement)\s+on\s+first\s+paycheck)\b/i;
  const paymentMatch = safeText.match(paymentPattern);
  if (paymentMatch) {
    findings.push({
      id: 'demo-payment-request',
      category: 'compliance',
      severity: 'critical',
      title: 'Advance Payment, Deposit, or Fee Request Detected',
      description:
        'Rule-based Analysis (Demo Mode): Document references upfront fees, vendor deposits, wire transfers, or cryptocurrency funding. Legitimate employers never require candidates to pay for equipment, training, or onboarding.',
      evidence: extractSnippet(safeText, paymentMatch),
      recommendation: 'Do not send any funds, gift cards, or cryptocurrency under any circumstances.',
      source: DEMO_SOURCE_LABEL,
    });
  }

  // 2. Urgency / coercion pressure
  const urgencyPattern =
    /\b(?:within\s+(?:12|24|48)\s+hours?|immediate\s+(?:action|response|payment|onboarding)|act\s+now|expires?\s+today|mandatory\s+(?:immediate|step)|forfeit\s+(?:your\s+)?(?:offer|position|slot)|urgent(?:ly)?\s+(?:reply|send|transfer|confirm))\b/i;
  const urgencyMatch = safeText.match(urgencyPattern);
  if (urgencyMatch) {
    findings.push({
      id: 'demo-urgency-pressure',
      category: 'content',
      severity: 'high',
      title: 'High-Pressure Urgency or Coercive Deadline',
      description:
        'Rule-based Analysis (Demo Mode): Language pressures the candidate into immediate action or threatens forfeiture within hours, a common social-engineering tactic.',
      evidence: extractSnippet(safeText, urgencyMatch),
      recommendation: 'Legitimate organizations allow reasonable time to review employment agreements.',
      source: DEMO_SOURCE_LABEL,
    });
  }

  // 3. Premature personal / financial / identity harvesting
  const piiPattern =
    /\b(?:passport\s+(?:scan|copy)|bank\s+(?:account|routing)\s+number|social\s+security\s+number|ssn\b|credit\s+card|cvv\b|aadhaar|pan\s+card|one[- ]time\s+password|otp\b|pin\s+number|tax\s+transcript)\b/i;
  const piiMatch = safeText.match(piiPattern);
  if (piiMatch) {
    findings.push({
      id: 'demo-pii-harvesting',
      category: 'content',
      severity: 'high',
      title: 'Premature Sensitive PII or Banking Request',
      description:
        'Rule-based Analysis (Demo Mode): Offer text requests highly sensitive identity documents or banking details directly instead of through a verified HRIS portal.',
      evidence: extractSnippet(safeText, piiMatch),
      recommendation: 'Never email passport scans, SSN/Aadhaar, or bank routing numbers before verifying the employer.',
      source: DEMO_SOURCE_LABEL,
    });
  }

  // 4. Unprofessional language / off-platform chat / no-interview claims
  const unprofessionalPattern =
    /\b(?:whatsapp|telegram|signal\s+app|hangouts|no\s+interview\s+required|without\s+interview|selected\s+without|kindly\s+do\s+the\s+needful|dear\s+applicant|congratulations\s+you\s+(?:have\s+been\s+)?selected)\b/i;
  const unprofessionalMatch = safeText.match(unprofessionalPattern);
  const excessiveExclamations = /!{2,}/.test(safeText);
  const allCapsBlocks = (safeText.match(/\b[A-Z]{5,}\b/g) ?? []).length >= 5;

  if (unprofessionalMatch || excessiveExclamations || allCapsBlocks) {
    findings.push({
      id: 'demo-unprofessional-language',
      category: 'content',
      severity: 'medium',
      title: 'Unprofessional Phrasing or Informal Messaging Channel',
      description:
        'Rule-based Analysis (Demo Mode): Detected informal messaging references (e.g. Telegram/WhatsApp), no-interview hiring claims, or atypical formatting such as excessive capitalization/exclamation marks.',
      evidence: unprofessionalMatch
        ? extractSnippet(safeText, unprofessionalMatch)
        : 'Excessive uppercase tokens or multiple exclamation marks detected',
      recommendation: 'Verify all interview and offer communications occur over official corporate channels.',
      source: DEMO_SOURCE_LABEL,
    });
  }

  // 5. Unrealistic compensation check
  const highUsdMatch = safeText.match(/\$\s*(\d{3},\d{3}|\d{6,})(?:\s*\/\s*(?:yr|year|annual))?/i);
  const highHourlyMatch = safeText.match(/\$\s*(\d{3,4})\s*\/\s*(?:hr|hour)/i);
  const weeklyGuaranteedMatch = safeText.match(/\$\s*(\d{1,2},?\d{3})\s*(?:per\s+week|\/\s*week|weekly)/i);

  const parsedHighUsd = highUsdMatch ? Number.parseInt(highUsdMatch[1].replace(/,/g, ''), 10) : 0;
  const parsedHourly = highHourlyMatch ? Number.parseInt(highHourlyMatch[1], 10) : 0;

  if (parsedHighUsd >= 400_000 || parsedHourly >= 200 || weeklyGuaranteedMatch) {
    findings.push({
      id: 'demo-unrealistic-compensation',
      category: 'compensation',
      severity: 'medium',
      title: 'Outlier or Unusually Inflated Compensation Claim',
      description:
        'Rule-based Analysis (Demo Mode): Stated compensation appears significantly above standard market bands or uses guaranteed weekly payout phrasing common in recruitment lures.',
      evidence:
        weeklyGuaranteedMatch?.[0] ??
        highHourlyMatch?.[0] ??
        highUsdMatch?.[0] ??
        'Elevated compensation band',
      recommendation: 'Benchmark the stated salary against verified market ranges in OfferTrust Compensation Intelligence.',
      source: DEMO_SOURCE_LABEL,
    });
  }

  // 6. Missing standard offer letter fields
  const hasCompensation = /\$\s*\d|₹\s*\d|\b(?:salary|compensation|ctc|lpa|inr|usd|stipend|wage)\b/i.test(safeText);
  const hasDates = /\b(?:20\d{2}|start\s*date|joining\s*date|offer\s*date|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(safeText);
  const hasEmploymentTerms = /\b(?:at[- ]will|employment|full[- ]time|part[- ]time|contract|benefits|responsibilities|position|role|title|reporting)\b/i.test(safeText);

  const missingFields: string[] = [];
  if (!hasCompensation) missingFields.push('compensation terms');
  if (!hasDates) missingFields.push('offer or joining dates');
  if (!hasEmploymentTerms) missingFields.push('standard employment terms');

  if (missingFields.length > 0) {
    findings.push({
      id: 'demo-missing-standard-fields',
      category: 'content',
      severity: missingFields.length >= 2 ? 'medium' : 'low',
      title: 'Missing Standard Offer Letter Elements',
      description: `Rule-based Analysis (Demo Mode): Document text lacks expected standard offer fields (${missingFields.join(', ')}).`,
      evidence: `Missing: ${missingFields.join(', ')}`,
      recommendation: 'Request a complete formal employment agreement detailing role, dates, and compensation breakdown.',
      source: DEMO_SOURCE_LABEL,
    });
  }

  return findings;
}
