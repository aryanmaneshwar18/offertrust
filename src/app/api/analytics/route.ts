import { requireAuth } from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const authResult = await requireAuth(["hr", "company", "admin"]);
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;

    const verificationBreakdown: Record<string, number> = {
      verified: 0,
      needs_review: 0,
      unable_to_verify: 0,
      suspicious: 0,
    };

    for (const rep of db.verificationReports) {
      verificationBreakdown[rep.status] =
        (verificationBreakdown[rep.status] ?? 0) + 1;
    }

    const riskDistribution: Record<string, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    for (const analysis of db.documentAnalysis) {
      if (analysis.riskLevel) {
        riskDistribution[analysis.riskLevel] =
          (riskDistribution[analysis.riskLevel] ?? 0) + 1;
      }
    }

    const fraudByType: Record<string, number> = {};
    const fraudByStatus: Record<string, number> = {};
    for (const fr of db.fraudReports) {
      fraudByType[fr.reportType] = (fraudByType[fr.reportType] ?? 0) + 1;
      fraudByStatus[fr.status] = (fraudByStatus[fr.status] ?? 0) + 1;
    }

    const reportByDocId = new Map(
      db.verificationReports.map((r) => [r.documentId, r])
    );
    const analysisByDocId = new Map(
      db.documentAnalysis.map((a) => [a.documentId, a])
    );

    const organizationMetrics = db.organizations.map((org) => {
      const orgRecruiters = db.recruiters.filter(
        (r) => r.organizationId === org.id
      );
      const authorizedRecruiters = orgRecruiters.filter(
        (r) => r.isAuthorized
      ).length;

      const orgNameLower = org.name.toLowerCase();
      const matchedDocs = db.documents.filter((doc) => {
        const analysis = analysisByDocId.get(doc.id);
        return (
          analysis?.domainAnalysis?.matchedOrganizationId === org.id ||
          (doc.companyName ?? "").toLowerCase() === orgNameLower ||
          (analysis?.extractedCompanyName ?? "").toLowerCase() === orgNameLower
        );
      });

      let verifiedOffers = 0;
      let suspiciousOffers = 0;
      for (const doc of matchedDocs) {
        const rep = reportByDocId.get(doc.id);
        if (rep?.status === "verified") verifiedOffers += 1;
        if (rep?.status === "suspicious" || rep?.status === "needs_review") {
          suspiciousOffers += 1;
        }
      }

      const confirmedThreats = db.fraudReports.filter(
        (fr) =>
          (fr.status === "evidence_confirmed" || fr.status === "resolved") &&
          (fr.companyName ?? "").toLowerCase() === orgNameLower
      ).length;

      return {
        id: org.id,
        name: org.name,
        verificationStatus: org.verificationStatus,
        industry: org.industry,
        officialDomains: org.officialDomains,
        totalRecruiters: orgRecruiters.length,
        authorizedRecruiters,
        matchedDocuments: matchedDocs.length,
        verifiedOffers,
        suspiciousOffers,
        confirmedThreats,
      };
    });

    return apiSuccess({
      overview: {
        totalOrganizations: db.organizations.length,
        verifiedOrganizations: db.organizations.filter(
          (o) => o.verificationStatus === "verified"
        ).length,
        pendingOrganizations: db.organizations.filter(
          (o) => o.verificationStatus === "pending"
        ).length,
        revokedOrganizations: db.organizations.filter(
          (o) => o.verificationStatus === "revoked"
        ).length,
        totalRecruiters: db.recruiters.length,
        authorizedRecruiters: db.recruiters.filter((r) => r.isAuthorized)
          .length,
        totalDocuments: db.documents.length,
        totalVerificationReports: db.verificationReports.length,
        verifiedOffersCount: verificationBreakdown.verified,
        suspiciousOffersCount: verificationBreakdown.suspicious,
        totalFraudReports: db.fraudReports.length,
        confirmedFraudCount:
          (fraudByStatus.evidence_confirmed ?? 0) +
          (fraudByStatus.resolved ?? 0),
      },
      verificationBreakdown,
      riskDistribution,
      fraudTrends: {
        byType: fraudByType,
        byStatus: fraudByStatus,
      },
      organizationMetrics,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
