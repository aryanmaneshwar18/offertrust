import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import {
  createNotification,
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { checkRateLimit, getClientIp } from "@/lib/api/rate-limit";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { createFraudReportSchema } from "@/lib/api/validation";
import { insertRecord } from "@/lib/db";
import type { FraudReport } from "@/lib/db/types";

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, role, db } = authResult.ctx;
    const { searchParams } = request.nextUrl;

    const status = searchParams.get("status")?.trim() ?? "";
    const reportType = searchParams.get("reportType")?.trim() ?? "";
    const search = (searchParams.get("search") ?? "").trim().toLowerCase();

    const scoped =
      role === "admin"
        ? db.fraudReports
        : db.fraudReports.filter((r) => r.reporterId === userId);

    const filtered = scoped
      .filter((report) => {
        if (status && status !== "all" && report.status !== status) {
          return false;
        }
        if (
          reportType &&
          reportType !== "all" &&
          report.reportType !== reportType
        ) {
          return false;
        }
        if (search) {
          const hay = [
            report.companyName,
            report.recruiterName,
            report.emailDomain,
            report.contactInfo,
            report.description,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return apiSuccess({
      reports: filtered,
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

    const { userId, db } = authResult.ctx;
    const ip = getClientIp(request.headers);
    const rate = checkRateLimit(`fraud-report:${userId}:${ip}`, 15, 60 * 60 * 1000);
    if (!rate.allowed) {
      return Response.json(
        {
          success: false,
          error: `Too many report submissions. Please retry in ${rate.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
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

    const parsed = createFraudReportSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = parsed.data;
    const now = new Date().toISOString();
    const reportId = crypto.randomUUID();

    const newReport: FraudReport = {
      id: reportId,
      reporterId: userId,
      reportType: data.reportType,
      companyName: data.companyName ?? null,
      recruiterName: data.recruiterName ?? null,
      contactInfo: data.contactInfo ?? null,
      emailDomain: data.emailDomain ?? null,
      websiteUrl: data.websiteUrl ?? null,
      description: data.description,
      evidence: data.evidence ?? null,
      incidentDate: data.incidentDate ?? null,
      status: "submitted",
      isAnonymous: data.isAnonymous,
      consentToShare: data.consentToShare,
      reviewerId: null,
      reviewNotes: null,
      reviewedAt: null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    await insertRecord("fraudReports", newReport);

    await recordAuditLog({
      userId,
      action: "fraud_report.create",
      entityType: "fraud_report",
      entityId: reportId,
      details: {
        newStatus: "submitted",
        targetName: data.companyName ?? data.emailDomain ?? data.reportType,
        metadata: {
          reportType: data.reportType,
          isAnonymous: data.isAnonymous,
          consentToShare: data.consentToShare,
        },
      },
      request,
    });

    await createNotification({
      userId,
      type: "fraud_report_update",
      title: "Fraud Report Received",
      message: `Your ${data.reportType.replace(/_/g, " ")} report${
        data.companyName ? ` regarding ${data.companyName}` : ""
      } has been logged for Trust & Safety triage.`,
      link: `/fraud-reports/${reportId}`,
    });

    const activeAdmins = db.users.filter(
      (u) => u.role === "admin" && u.isActive && u.id !== userId
    );
    await Promise.all(
      activeAdmins.map((admin) =>
        createNotification({
          userId: admin.id,
          type: "security_alert",
          title: "New Fraud Report Submitted",
          message: `A new ${data.reportType.replace(/_/g, " ")} report requires triage review.`,
          link: `/fraud-reports/${reportId}`,
        })
      )
    );

    return apiSuccess({ report: newReport }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
