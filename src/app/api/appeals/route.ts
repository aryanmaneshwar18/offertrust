import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import {
  createNotification,
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { createAppealSchema } from "@/lib/api/validation";
import { insertRecord } from "@/lib/db";
import type { Appeal } from "@/lib/db/types";

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, role, db } = authResult.ctx;
    const status = request.nextUrl.searchParams.get("status")?.trim() ?? "";

    const scoped =
      role === "admin"
        ? db.appeals
        : db.appeals.filter((a) => a.appellantId === userId);

    const profileByUserId = new Map(
      db.userProfiles.map((p) => [p.userId, p])
    );
    const userById = new Map(db.users.map((u) => [u.id, u]));
    const fraudById = new Map(db.fraudReports.map((f) => [f.id, f]));
    const orgVerifById = new Map(
      db.organizationVerifications.map((ov) => [ov.id, ov])
    );
    const orgById = new Map(db.organizations.map((o) => [o.id, o]));

    const filtered = scoped
      .filter((a) => (!status || status === "all" ? true : a.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((appeal) => {
        const appellantUser = userById.get(appeal.appellantId);
        const appellantProfile = profileByUserId.get(appeal.appellantId);
        const linkedReport = appeal.fraudReportId
          ? fraudById.get(appeal.fraudReportId)
          : undefined;
        const linkedOrgVerif = appeal.organizationVerificationId
          ? orgVerifById.get(appeal.organizationVerificationId)
          : undefined;
        const linkedOrg = linkedOrgVerif
          ? orgById.get(linkedOrgVerif.organizationId)
          : undefined;

        return {
          ...appeal,
          appellant: appellantUser
            ? {
                id: appellantUser.id,
                email: appellantUser.email,
                role: appellantUser.role,
                displayName:
                  appellantProfile?.displayName ?? appellantUser.email,
              }
            : null,
          targetSummary: linkedReport
            ? {
                kind: "fraud_report" as const,
                id: linkedReport.id,
                label:
                  linkedReport.companyName ??
                  linkedReport.reportType.replace(/_/g, " "),
                status: linkedReport.status,
              }
            : linkedOrgVerif
              ? {
                  kind: "organization_verification" as const,
                  id: linkedOrgVerif.id,
                  label: linkedOrg?.name ?? "Organization Verification",
                  status: linkedOrgVerif.status,
                }
              : null,
        };
      });

    return apiSuccess({
      appeals: filtered,
      total: filtered.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, role, db } = authResult.ctx;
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

    const parsed = createAppealSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = parsed.data;

    if (data.fraudReportId) {
      const report = db.fraudReports.find((r) => r.id === data.fraudReportId);
      if (!report) {
        return apiError("Target fraud report not found.", 404, "NOT_FOUND");
      }
      if (
        report.reporterId !== userId &&
        !["admin", "hr", "company"].includes(role)
      ) {
        return apiError(
          "You do not have permission to appeal this fraud report.",
          403,
          "FORBIDDEN"
        );
      }
    }

    if (data.organizationVerificationId) {
      const verif = db.organizationVerifications.find(
        (v) => v.id === data.organizationVerificationId
      );
      if (!verif) {
        return apiError(
          "Target organization verification record not found.",
          404,
          "NOT_FOUND"
        );
      }
      if (!["admin", "hr", "company"].includes(role)) {
        return apiError(
          "Only organization representatives or admins can appeal verification decisions.",
          403,
          "FORBIDDEN"
        );
      }
    }

    const now = new Date().toISOString();
    const appealId = crypto.randomUUID();

    const newAppeal: Appeal = {
      id: appealId,
      fraudReportId: data.fraudReportId ?? null,
      organizationVerificationId: data.organizationVerificationId ?? null,
      appellantId: userId,
      reason: data.reason,
      evidence: data.evidence ?? null,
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
        metadata: {
          fraudReportId: data.fraudReportId ?? null,
          organizationVerificationId: data.organizationVerificationId ?? null,
        },
      },
      request,
    });

    await createNotification({
      userId,
      type: "report_update",
      title: "Appeal Submitted",
      message: "Your appeal has been logged for governance review.",
      link: data.fraudReportId
        ? `/fraud-reports/${data.fraudReportId}`
        : "/appeals",
    });

    return apiSuccess({ appeal: newAppeal }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
