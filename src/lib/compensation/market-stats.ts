import type { CompensationRecord, ConsentRecord } from '@/lib/db/types';

export const MIN_K_ANONYMITY = 3;

export interface RoleMarketAggregate {
  jobRole: string;
  count: number;
  minSalary: number;
  maxSalary: number;
  averageMidpoint: number;
  currency: string;
  compensationType: CompensationRecord['compensationType'];
}

export interface IndustryMarketAggregate {
  industry: string;
  count: number;
  averageMidpoint: number;
  currency: string;
  compensationType: CompensationRecord['compensationType'];
}

export interface CompensationMarketStats {
  totalPublicBenchmarks: number;
  medianSalary: number | null;
  averageSalary: number | null;
  currency: string | null;
  byRole: RoleMarketAggregate[];
  byIndustry: IndustryMarketAggregate[];
}

interface SalaryGroup {
  count: number;
  minSalary: number;
  maxSalary: number;
  midpointTotal: number;
  currency: string;
  compensationType: CompensationRecord['compensationType'];
}

interface EligibleRecord {
  record: CompensationRecord & { salaryMin: number; salaryMax: number };
  consent: ConsentRecord;
}

function groupKey(
  label: string,
  currency: string,
  compensationType: CompensationRecord['compensationType']
): string {
  return JSON.stringify([label, currency, compensationType]);
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function isValidSalaryRecord(
  record: CompensationRecord
): record is CompensationRecord & { salaryMin: number; salaryMax: number } {
  return (
    record.salaryMin !== null &&
    record.salaryMax !== null &&
    Number.isFinite(record.salaryMin) &&
    Number.isFinite(record.salaryMax) &&
    record.salaryMin >= 0 &&
    record.salaryMax >= record.salaryMin &&
    /^[A-Z]{3}$/.test(record.currency)
  );
}

export function buildCompensationMarketStats(
  records: CompensationRecord[],
  consentRecords: ConsentRecord[],
  now = Date.now()
): CompensationMarketStats {
  const consentByCompensationId = new Map<string, ConsentRecord | null>();
  for (const consent of consentRecords) {
    if (consentByCompensationId.has(consent.compensationId)) {
      consentByCompensationId.set(consent.compensationId, null);
    } else {
      consentByCompensationId.set(consent.compensationId, consent);
    }
  }
  const eligible: EligibleRecord[] = [];

  for (const record of records) {
    if (record.isDemo || !isValidSalaryRecord(record)) continue;

    const consent = consentByCompensationId.get(record.id);
    if (
      !consent ||
      consent.isDemo ||
      consent.userId !== record.userId ||
      !consent.isPublic ||
      !consent.shareSalaryRange ||
      consent.revokedAt
    ) {
      continue;
    }

    if (consent.expiresAt) {
      const expiresAt = Date.parse(consent.expiresAt);
      if (!Number.isFinite(expiresAt) || expiresAt <= now) continue;
    }

    eligible.push({ record, consent });
  }

  const roleGroups = new Map<string, SalaryGroup & { jobRole: string }>();
  const industryGroups = new Map<string, SalaryGroup & { industry: string }>();

  for (const { record, consent } of eligible) {
    const midpoint = Math.round((record.salaryMin + record.salaryMax) / 2);

    if (consent.shareRole && record.jobRole) {
      const key = groupKey(
        record.jobRole,
        record.currency,
        record.compensationType
      );
      const group = roleGroups.get(key) ?? {
        jobRole: record.jobRole,
        count: 0,
        minSalary: record.salaryMin,
        maxSalary: record.salaryMax,
        midpointTotal: 0,
        currency: record.currency,
        compensationType: record.compensationType,
      };
      group.count += 1;
      group.minSalary = Math.min(group.minSalary, record.salaryMin);
      group.maxSalary = Math.max(group.maxSalary, record.salaryMax);
      group.midpointTotal += midpoint;
      roleGroups.set(key, group);
    }

    if (consent.shareIndustry && record.industry) {
      const key = groupKey(
        record.industry,
        record.currency,
        record.compensationType
      );
      const group = industryGroups.get(key) ?? {
        industry: record.industry,
        count: 0,
        minSalary: record.salaryMin,
        maxSalary: record.salaryMax,
        midpointTotal: 0,
        currency: record.currency,
        compensationType: record.compensationType,
      };
      group.count += 1;
      group.minSalary = Math.min(group.minSalary, record.salaryMin);
      group.maxSalary = Math.max(group.maxSalary, record.salaryMax);
      group.midpointTotal += midpoint;
      industryGroups.set(key, group);
    }
  }

  const byRole = Array.from(roleGroups.values())
    .filter((group) => group.count >= MIN_K_ANONYMITY)
    .map((group) => ({
      jobRole: group.jobRole,
      count: group.count,
      minSalary: group.minSalary,
      maxSalary: group.maxSalary,
      averageMidpoint: Math.round(group.midpointTotal / group.count),
      currency: group.currency,
      compensationType: group.compensationType,
    }))
    .sort((a, b) => a.jobRole.localeCompare(b.jobRole));

  const byIndustry = Array.from(industryGroups.values())
    .filter((group) => group.count >= MIN_K_ANONYMITY)
    .map((group) => ({
      industry: group.industry,
      count: group.count,
      averageMidpoint: Math.round(group.midpointTotal / group.count),
      currency: group.currency,
      compensationType: group.compensationType,
    }))
    .sort((a, b) => a.industry.localeCompare(b.industry));

  const isComparableCohort =
    eligible.length >= MIN_K_ANONYMITY &&
    eligible.every(
      ({ record }) =>
        record.currency === eligible[0].record.currency &&
        record.compensationType === eligible[0].record.compensationType
    );
  const midpoints = isComparableCohort
    ? eligible.map(({ record }) =>
        Math.round((record.salaryMin + record.salaryMax) / 2)
      )
    : [];

  return {
    totalPublicBenchmarks:
      eligible.length >= MIN_K_ANONYMITY ? eligible.length : 0,
    medianSalary: midpoints.length > 0 ? median(midpoints) : null,
    averageSalary:
      midpoints.length > 0
        ? Math.round(
            midpoints.reduce((sum, value) => sum + value, 0) / midpoints.length
          )
        : null,
    currency: isComparableCohort ? eligible[0].record.currency : null,
    byRole,
    byIndustry,
  };
}
