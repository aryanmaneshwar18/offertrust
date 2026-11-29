import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import {
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { createCompensationSchema } from "@/lib/api/validation";
import { insertRecord } from "@/lib/db";
import type { CompensationRecord, ConsentRecord } from "@/lib/db/types";

interface AnonymizedBenchmark {
  benchmarkId: string;
  jobRole: string | null;
  industry: string | null;
  location: string | null;
  experienceYears: number | null;
  companyName: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  compensationType: string;
  createdAt: string;
}

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const now = Date.now();

    const consentByCompId = new Map<string, ConsentRecord>();
    for (const c of db.consentRecords) {
      consentByCompId.set(c.compensationId, c);
    }

    const userRecords = db.compensationRecords
      .filter((rec) => rec.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((rec) => ({
        ...rec,
        consent: consentByCompId.get(rec.id) ?? null,
      }));

    // Strict privacy gate: only aggregate records where consent.isPublic && !consent.revokedAt
    const publicEntries: Array<{
      record: CompensationRecord;
      consent: ConsentRecord;
    }> = [];

    for (const rec of db.compensationRecords) {
      const consent = consentByCompId.get(rec.id);
      if (!consent) continue;
      if (!consent.isPublic || consent.revokedAt) continue;
      if (consent.expiresAt && new Date(consent.expiresAt).getTime() <= now) {
        continue;
      }
      publicEntries.push({ record: rec, consent });
    }

    const anonymizedBenchmarks: AnonymizedBenchmark[] = publicEntries.map(
      ({ record, consent }, index) => ({
        benchmarkId: `bm-${index + 1}`,
        jobRole: consent.shareRole ? record.jobRole : null,
        industry: consent.shareIndustry ? record.industry : null,
        location: consent.shareLocation ? record.location : null,
        experienceYears: consent.shareExperience
          ? record.experienceYears
          : null,
        companyName:
          consent.shareCompany && !consent.isAnonymized
            ? record.companyName
            : null,
        salaryMin: consent.shareSalaryRange ? record.salaryMin : null,
        salaryMax: consent.shareSalaryRange ? record.salaryMax : null,
        currency: record.currency,
        compensationType: record.compensationType,
        createdAt: record.createdAt,
      })
    );

    const roleBuckets = new Map<
      string,
      { mins: number[]; maxes: number[]; mids: number[] }
    >();
    const industryBuckets = new Map<string, { mids: number[]; count: number }>();

    for (const { record, consent } of publicEntries) {
      if (
        !consent.shareSalaryRange ||
        record.salaryMin === null ||
        record.salaryMax === null
      ) {
        continue;
      }
      const mid = Math.round((record.salaryMin + record.salaryMax) / 2);

      if (consent.shareRole && record.jobRole) {
        const key = record.jobRole;
        const bucket = roleBuckets.get(key) ?? {
          mins: [],
          maxes: [],
          mids: [],
        };
        bucket.mins.push(record.salaryMin);
        bucket.maxes.push(record.salaryMax);
        bucket.mids.push(mid);
        roleBuckets.set(key, bucket);
      }

      if (consent.shareIndustry && record.industry) {
        const indBucket = industryBuckets.get(record.industry) ?? {
          mids: [],
          count: 0,
        };
        indBucket.mids.push(mid);
        indBucket.count += 1;
        industryBuckets.set(record.industry, indBucket);
      }
    }

    const MIN_K_ANONYMITY = 3;

    const byRole = Array.from(roleBuckets.entries())
      .filter(([, data]) => data.mids.length >= MIN_K_ANONYMITY)
      .map(([jobRole, data]) => {
        const avgMid = Math.round(
          data.mids.reduce((acc, v) => acc + v, 0) / data.mids.length
        );
        return {
          jobRole,
          count: data.mids.length,
          minSalary: Math.min(...data.mins),
          maxSalary: Math.max(...data.maxes),
          averageMidpoint: avgMid,
        };
      });

    const byIndustry = Array.from(industryBuckets.entries())
      .filter(([, data]) => data.count >= MIN_K_ANONYMITY)
      .map(([industry, data]) => ({
        industry,
        count: data.count,
        averageMidpoint: Math.round(
          data.mids.reduce((acc, v) => acc + v, 0) / data.mids.length
        ),
      }));

    const allMids = publicEntries
      .filter(
        ({ record, consent }) =>
          consent.shareSalaryRange &&
          record.salaryMin !== null &&
          record.salaryMax !== null
      )
      .map(({ record }) =>
        Math.round(((record.salaryMin ?? 0) + (record.salaryMax ?? 0)) / 2)
      )
      .sort((a, b) => a - b);

    const medianSalary =
      allMids.length > 0 ? allMids[Math.floor(allMids.length / 2)] : null;
    const averageSalary =
      allMids.length > 0
        ? Math.round(allMids.reduce((a, b) => a + b, 0) / allMids.length)
        : null;

    return apiSuccess({
      userRecords,
      marketStats: {
        totalPublicBenchmarks: anonymizedBenchmarks.length,
        medianSalary,
        averageSalary,
        byRole,
        byIndustry,
        anonymizedBenchmarks,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId } = authResult.ctx;
    const rawBody = (await request.json()) as Record<string, unknown>;
    const normalized = stripEmptyStrings(rawBody);

    const parsed = createCompensationSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = parsed.data;
    const now = new Date().toISOString();
    const compId = crypto.randomUUID();
    const consentId = crypto.randomUUID();

    const record: CompensationRecord = {
      id: compId,
      userId,
      jobRole: data.jobRole,
      industry: data.industry ?? null,
      location: data.location ?? null,
      experienceYears: data.experienceYears ?? null,
      companyName: data.companyName ?? null,
      salaryMin: data.salaryMin,
      salaryMax: data.salaryMax,
      currency: data.currency,
      compensationType: data.compensationType,
      additionalComp: data.additionalComp ?? null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    const expiresAt = new Date(
      Date.now() + 365 * 86_400_000
    ).toISOString();

    // Default-private consent record unless explicitly opted in
    const consent: ConsentRecord = {
      id: consentId,
      compensationId: compId,
      userId,
      shareRole: data.consent?.shareRole ?? true,
      shareIndustry: data.consent?.shareIndustry ?? true,
      shareLocation: data.consent?.shareLocation ?? true,
      shareCompany: data.consent?.shareCompany ?? false,
      shareExperience: data.consent?.shareExperience ?? true,
      shareSalaryRange: data.consent?.shareSalaryRange ?? true,
      isAnonymized: data.consent?.isAnonymized ?? true,
      isPublic: data.consent?.isPublic ?? false,
      expiresAt,
      revokedAt: null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    await insertRecord("compensationRecords", record);
    await insertRecord("consentRecords", consent);

    await recordAuditLog({
      userId,
      action: "compensation.create",
      entityType: "compensation",
      entityId: compId,
      details: {
        targetName: data.jobRole,
        metadata: {
          isPublic: consent.isPublic,
          isAnonymized: consent.isAnonymized,
        },
      },
      request,
    });

    return apiSuccess({ record, consent }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
