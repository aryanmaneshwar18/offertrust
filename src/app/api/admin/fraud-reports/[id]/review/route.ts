import type { NextRequest } from "next/server";
import {
  createNotification,
  recordAuditLog,
  requireAuth,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { reviewFraudReportSchema } from "@/lib/api/validation";
import { updateRecord } from "@/lib/db";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(["admin"]);
    if (!authResult.ok) return authResult.response;

    const { id } = await context.params;
    const { userId, db } = authResult.ctx;

    const report = db.fraudReports.find((r) => r.id === id);
    if (!report) {
      return apiError("Fraud report not found.", 404, "NOT_FOUND");
    }

    const body = await request.json();
    const parsed = reviewFraudReportSchema.safeParse(body);
    if (!parsed.success) {
      throw parsed.error;
    }

    const { status, reviewNotes } = parsed.data;
    const previousStatus = report.status;
    const now = new Date().toISOString();

    const updated = await updateRecord("fraudReports", report.id, {
      status,
      reviewNotes,
      reviewerId: userId,
      reviewedAt: now,
      updatedAt: now,
    });

    await recordAuditLog({
      userId,
      action: "admin.fraud_report.review",
      entityType: "fraud_report",
      entityId: report.id,
      details: {
        previousStatus,
        newStatus: status,
        reason: reviewNotes,
        targetName: report.companyName ?? report.reportType,
      },
      request,
    });

    await createNotification({
      userId: report.reporterId,
      type: "fraud_report_update",
      title: `Fraud Report Updated: ${status.replace(/_/g, " ")}`,
      message: `Trust & Safety updated your report${
        report.companyName ? ` (${report.companyName})` : ""
      } to ${status.replace(/_/g, " ")}.`,
      link: `/fraud-reports/${report.id}`,
    });

    return apiSuccess({ report: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
