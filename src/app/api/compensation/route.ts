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
import { buildCompensationMarketStats } from "@/lib/compensation/market-stats";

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

    const marketStats = buildCompensationMarketStats(
      db.compensationRecords,
      db.consentRecords,
      now
    );

    return apiSuccess({
      userRecords,
      marketStats,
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
