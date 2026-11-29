import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  createNotification,
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { insertRecord } from "@/lib/db";
import type { Appeal } from "@/lib/db/types";

const appealOnReportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(20, "Appeal reason must be at least 20 characters")
    .max(4000),
  evidence: z
    .object({
      statement: z.string().trim().min(10).max(3000),
      supportingDocs: z.array(z.string().trim().max(200)).max(10).optional(),
      domainVerificationCode: z.string().trim().max(200).optional(),
    })
    .optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { id } = await context.params;
    const { userId, role, db } = authResult.ctx;

    const report = db.fraudReports.find((r) => r.id === id);
    if (!report) {
      return apiError("Fraud report not found.", 404, "NOT_FOUND");
    }

    if (report.reporterId !== userId && role !== "admin") {
      return apiError(
        "You do not have permission to view this fraud report.",
        403,
        "FORBIDDEN"
      );
    }

    const evidence = db.evidence.filter((e) => e.fraudReportId === id);
    const appeals = db.appeals
      .filter((a) => a.fraudReportId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const reviewerProfile = report.reviewerId
      ? db.userProfiles.find((p) => p.userId === report.reviewerId)
      : null;

    return apiSuccess({
      report,
      evidence,
      appeals,
      reviewer: report.reviewerId
        ? {
            id: report.reviewerId,
            displayName: reviewerProfile?.displayName ?? "Trust & Safety Lead",
          }
        : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { id } = await context.params;
    const { userId, role, db } = authResult.ctx;

    const report = db.fraudReports.find((r) => r.id === id);
    if (!report) {
      return apiError("Fraud report not found.", 404, "NOT_FOUND");
    }

    const hasStanding =
      report.reporterId === userId ||
      role === "admin" ||
      role === "hr" ||
      role === "company";

    if (!hasStanding) {
      return apiError(
        "You do not have permission to appeal this report.",
        403,
        "FORBIDDEN"
      );
    }

    const rawBody = (await request.json()) as Record<string, unknown>;
    const normalized = stripEmptyStrings(rawBody);
    if (
      normalized.evidence &&
      typeof normalized.evidence === "object" &&
      !Array.isArray(normalized.evidence)
    ) {
      normalized.evidence = stripEmptyStrings(
        normalized.evidence as Record<string, unknown>
      );
    }

    const parsed = appealOnReportSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const now = new Date().toISOString();
    const appealId = crypto.randomUUID();

    const newAppeal: Appeal = {
      id: appealId,
      fraudReportId: id,
      organizationVerificationId: null,
      appellantId: userId,
      reason: parsed.data.reason,
      evidence: parsed.data.evidence ?? null,
      status: "submitted",
      reviewerId: null,
      decision: null,
      decidedAt: null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    await insertRecord("appeals", newAppeal);

    await recordAuditLog({
      userId,
      action: "appeal.submit",
      entityType: "appeal",
      entityId: appealId,
      details: {
        newStatus: "submitted",
        targetName: report.companyName ?? id,
        metadata: { fraudReportId: id },
      },
      request,
    });

    await createNotification({
      userId,
      type: "report_update",
      title: "Appeal Submitted",
      message: `Your appeal for fraud report ${id.slice(0, 8)} is queued for Trust & Safety review.`,
      link: `/fraud-reports/${id}`,
    });

    const activeAdmins = db.users.filter(
      (u) => u.role === "admin" && u.isActive && u.id !== userId
    );
    await Promise.all(
      activeAdmins.map((admin) =>
        createNotification({
          userId: admin.id,
          type: "report_update",
          title: "New Appeal Queued",
          message: `An appeal was filed on fraud report ${id.slice(0, 8)}.`,
          link: `/appeals`,
        })
      )
    );

    return apiSuccess({ appeal: newAppeal }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
