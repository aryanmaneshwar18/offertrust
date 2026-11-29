import type { Finding, RiskLevel } from './types';

const SEVERITY_WEIGHTS: Record<Finding['severity'], number> = {
  critical: 0.42,
  high: 0.24,
  medium: 0.12,
  low: 0.05,
  info: 0,
};

export function normalizeRiskScore(
  riskScore: number | null | undefined,
  fallback = 0
): number {
  const score =
    typeof riskScore === 'number' && Number.isFinite(riskScore)
      ? riskScore
      : Number.isFinite(fallback)
        ? fallback
        : 0;
  const percentage = score >= 0 && score <= 1 ? score * 100 : score;
  return Math.round(Math.min(100, Math.max(0, percentage)));
}

/**
 * Calculates a normalized risk score (0.0 - 1.0), risk level, and executive summary
 * from verification findings.
 */
export function calculateRisk(findings: Finding[]): {
  score: number;
  level: RiskLevel;
  summary: string;
} {
  let criticalCount = 0;
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let rawScore = 0;

  for (const finding of findings) {
    if (finding.severity === 'critical') criticalCount += 1;
    else if (finding.severity === 'high') highCount += 1;
    else if (finding.severity === 'medium') mediumCount += 1;
    else if (finding.severity === 'low') lowCount += 1;

    rawScore += SEVERITY_WEIGHTS[finding.severity];
  }

  // Apply gentle saturation above 0.75 while keeping low-risk baseline around 0.05
  const normalized =
    rawScore === 0
      ? 0.05
      : rawScore <= 0.75
      ? rawScore
      : 0.75 + (rawScore - 0.75) * 0.45;

  const score = Number(Math.min(0.98, Math.max(0.04, normalized)).toFixed(2));

  let level: RiskLevel;
  if (criticalCount > 0 || score >= 0.78) {
    level = 'critical';
  } else if (highCount >= 2 || score >= 0.55) {
    level = 'high';
  } else if (highCount === 1 || mediumCount >= 2 || score >= 0.25) {
    level = 'medium';
  } else {
    level = 'low';
  }

  const topRiskTitles = findings
    .filter((f) => f.severity === 'critical' || f.severity === 'high' || f.severity === 'medium')
    .slice(0, 2)
    .map((f) => f.title);

  let summary: string;
  if (level === 'critical') {
    summary = `CRITICAL RISK (${Math.round(score * 100)}/100): ${criticalCount} critical and ${highCount} high-severity fraud indicators detected${topRiskTitles.length ? ` (${topRiskTitles.join('; ')})` : ''}. Do not transfer funds or sensitive PII.`;
  } else if (level === 'high') {
    summary = `HIGH RISK (${Math.round(score * 100)}/100): Significant authenticity anomalies identified${topRiskTitles.length ? ` including ${topRiskTitles.join(' and ')}` : ''}. Independent corporate verification is strongly advised.`;
  } else if (level === 'medium') {
    summary = `MODERATE RISK (${Math.round(score * 100)}/100): ${mediumCount + lowCount + highCount} verification warning(s) require manual review before accepting this offer.`;
  } else {
    summary = `LOW RISK (${Math.round(score * 100)}/100): No severe fraud indicators detected across domain, content, and integrity checks. This is a triage signal, not proof of authenticity; independently confirm the employer and recruiter before acting.`;
  }

  return { score, level, summary };
}
