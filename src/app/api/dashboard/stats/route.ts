import { requireAuth } from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;

    const userDocuments = db.documents
      .filter((doc) => doc.uploadedBy === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const userReports = db.verificationReports.filter(
      (rep) => rep.userId === userId
    );
    const reportByDocId = new Map(userReports.map((r) => [r.documentId, r]));
    const analysisByDocId = new Map(
      db.documentAnalysis.map((a) => [a.documentId, a])
    );

    const userFraudReports = db.fraudReports
      .filter((fr) => fr.reporterId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const userNotifications = db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unreadNotifications = userNotifications.filter((n) => !n.isRead);

    const verifiedDocuments = userReports.filter(
      (r) => r.status === "verified"
    ).length;
    const flaggedDocuments = userReports.filter(
      (r) => r.status === "suspicious" || r.status === "needs_review"
    ).length;

    const activeFraudReports = userFraudReports.filter((r) =>
      ["submitted", "pending_review", "under_investigation"].includes(r.status)
    ).length;
    const confirmedFraudReports = userFraudReports.filter(
      (r) => r.status === "evidence_confirmed" || r.status === "resolved"
    ).length;

    const verifiedOrganizations = db.organizations.filter(
      (o) => o.verificationStatus === "verified"
    ).length;

    const compensationRecordsCount = db.compensationRecords.filter(
      (c) => c.userId === userId
    ).length;

    const recentDocuments = userDocuments.slice(0, 5).map((doc) => {
      const report = reportByDocId.get(doc.id);
      const analysis = analysisByDocId.get(doc.id);
      return {
        ...doc,
        reportId: report?.id ?? null,
        reportCode: report?.reportCode ?? null,
        reportStatus: report?.status ?? null,
        riskScore: analysis?.overallRiskScore ?? null,
        riskLevel: analysis?.riskLevel ?? null,
        extractedCompanyName:
          analysis?.extractedCompanyName ?? doc.companyName ?? null,
        extractedJobTitle: analysis?.extractedJobTitle ?? doc.jobTitle ?? null,
      };
    });

    interface ActivityEvent {
      id: string;
      type: "verification" | "document" | "fraud_report" | "audit";
      title: string;
      description: string;
      timestamp: string;
      status: string;
      link: string | null;
    }

    const activityEvents: ActivityEvent[] = [];

    for (const doc of userDocuments.slice(0, 6)) {
      const report = reportByDocId.get(doc.id);
      if (report) {
        activityEvents.push({
          id: `rep-${report.id}`,
          type: "verification",
          title: `Verification ${report.reportCode}`,
          description: `${doc.companyName ?? doc.fileName} — ${report.status.replace(/_/g, " ")}`,
          timestamp: report.createdAt,
          status: report.status,
          link: `/verify/${doc.id}`,
        });
      } else {
        activityEvents.push({
          id: `doc-${doc.id}`,
          type: "document",
          title: `Uploaded ${doc.fileName}`,
          description: doc.companyName
            ? `Offer from ${doc.companyName}`
            : "Document queued for trust analysis",
          timestamp: doc.createdAt,
          status: doc.status,
          link: `/verify/${doc.id}`,
        });
      }
    }

    for (const fr of userFraudReports.slice(0, 5)) {
      activityEvents.push({
        id: `fr-${fr.id}`,
        type: "fraud_report",
        title: `Fraud Report: ${fr.companyName ?? fr.reportType.replace(/_/g, " ")}`,
        description: `Status updated to ${fr.status.replace(/_/g, " ")}`,
        timestamp: fr.updatedAt || fr.createdAt,
        status: fr.status,
        link: `/fraud-reports/${fr.id}`,
      });
    }

    const userAudits = db.auditLogs
      .filter((log) => log.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    for (const log of userAudits) {
      activityEvents.push({
        id: `aud-${log.id}`,
        type: "audit",
        title: log.action.replace(/\./g, " · "),
        description:
          (log.details as { targetName?: string } | null)?.targetName ??
          log.entityType ??
          "Security event recorded",
        timestamp: log.createdAt,
        status: "recorded",
        link: null,
      });
    }

    activityEvents.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    return apiSuccess({
      stats: {
        totalDocuments: userDocuments.length,
        analyzedDocuments: userDocuments.filter((d) => d.status === "analyzed")
          .length,
        verifiedDocuments,
        flaggedDocuments,
        totalFraudReports: userFraudReports.length,
        activeFraudReports,
        confirmedFraudReports,
        verifiedOrganizations,
        totalOrganizations: db.organizations.length,
        compensationRecordsCount,
        unreadNotificationsCount: unreadNotifications.length,
      },
      recentDocuments,
      recentActivity: activityEvents.slice(0, 8),
      unreadNotifications: unreadNotifications.slice(0, 5),
      notifications: userNotifications.slice(0, 5),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
