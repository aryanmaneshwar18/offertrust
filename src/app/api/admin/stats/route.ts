import { requireAuth } from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const authResult = await requireAuth(["admin"]);
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;

    const usersByRole = {
      candidate: 0,
      hr: 0,
      company: 0,
      admin: 0,
    };
    let activeUsers = 0;

    for (const u of db.users) {
      usersByRole[u.role] = (usersByRole[u.role] ?? 0) + 1;
      if (u.isActive) activeUsers += 1;
    }

    const orgsByStatus = {
      verified: 0,
      pending: 0,
      incomplete: 0,
      unverified: 0,
      expired: 0,
      revoked: 0,
    };
    for (const o of db.organizations) {
      orgsByStatus[o.verificationStatus] =
        (orgsByStatus[o.verificationStatus] ?? 0) + 1;
    }

    const reportsByStatus = {
      verified: 0,
      needs_review: 0,
      unable_to_verify: 0,
      suspicious: 0,
    };
    for (const r of db.verificationReports) {
      reportsByStatus[r.status] = (reportsByStatus[r.status] ?? 0) + 1;
    }

    const fraudByStatus = {
      submitted: 0,
      pending_review: 0,
      under_investigation: 0,
      evidence_confirmed: 0,
      rejected: 0,
      resolved: 0,
    };
    for (const fr of db.fraudReports) {
      fraudByStatus[fr.status] = (fraudByStatus[fr.status] ?? 0) + 1;
    }

    const appealsByStatus = {
      submitted: 0,
      under_review: 0,
      upheld: 0,
      overturned: 0,
      dismissed: 0,
    };
    for (const ap of db.appeals) {
      appealsByStatus[ap.status] = (appealsByStatus[ap.status] ?? 0) + 1;
    }

    const userById = new Map(db.users.map((u) => [u.id, u]));
    const recentAuditLogs = [...db.auditLogs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10)
      .map((log) => {
        const actor = log.userId ? userById.get(log.userId) : undefined;
        return {
          ...log,
          actorEmail: actor?.email ?? null,
          actorRole: actor?.role ?? null,
        };
      });

    return apiSuccess({
      users: {
        total: db.users.length,
        active: activeUsers,
        inactive: db.users.length - activeUsers,
        byRole: usersByRole,
      },
      organizations: {
        total: db.organizations.length,
        ...orgsByStatus,
      },
      documents: {
        total: db.documents.length,
        analyzed: db.documents.filter((d) => d.status === "analyzed").length,
        processing: db.documents.filter((d) => d.status === "processing")
          .length,
        failed: db.documents.filter((d) => d.status === "failed").length,
      },
      verificationReports: {
        total: db.verificationReports.length,
        ...reportsByStatus,
      },
      fraudReports: {
        total: db.fraudReports.length,
        pendingQueue:
          fraudByStatus.submitted +
          fraudByStatus.pending_review +
          fraudByStatus.under_investigation,
        ...fraudByStatus,
      },
      appeals: {
        total: db.appeals.length,
        openQueue: appealsByStatus.submitted + appealsByStatus.under_review,
        ...appealsByStatus,
      },
      recruiters: {
        total: db.recruiters.length,
        authorized: db.recruiters.filter((r) => r.isAuthorized).length,
      },
      auditLogsCount: db.auditLogs.length,
      recentAuditLogs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
