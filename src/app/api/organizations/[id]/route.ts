import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { id } = await context.params;
    const { userId, role, db } = authResult.ctx;

    const organization = db.organizations.find((org) => org.id === id);
    if (!organization) {
      return apiError("Organization not found.", 404, "NOT_FOUND");
    }

    const canSeeAllRecruiters =
      role === "admin" || organization.registeredBy === userId;

    const recruiters = db.recruiters
      .filter(
        (r) =>
          r.organizationId === id &&
          (canSeeAllRecruiters ? true : r.isAuthorized)
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const verificationHistory = db.organizationVerifications
      .filter((v) => v.organizationId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((entry) => {
        const verifierProfile = entry.verifierId
          ? db.userProfiles.find((p) => p.userId === entry.verifierId)
          : null;
        return {
          ...entry,
          verifierName: verifierProfile?.displayName ?? null,
        };
      });

    const orgDomains = new Set(
      organization.officialDomains.map((d) => d.toLowerCase())
    );
    const orgNameLower = organization.name.toLowerCase();

    const verifiedOfferCount = db.verificationReports.filter((rep) => {
      if (rep.status !== "verified") return false;
      const doc = db.documents.find((d) => d.id === rep.documentId);
      const analysis = db.documentAnalysis.find(
        (a) => a.documentId === rep.documentId
      );
      const matchedByOrgId =
        analysis?.domainAnalysis?.matchedOrganizationId === organization.id;
      const matchedByName =
        (doc?.companyName ?? "").toLowerCase() === orgNameLower ||
        (analysis?.extractedCompanyName ?? "").toLowerCase() === orgNameLower;
      return matchedByOrgId || matchedByName;
    }).length;

    const confirmedAdvisories = db.fraudReports
      .filter((fr) => {
        if (
          fr.status !== "evidence_confirmed" &&
          fr.status !== "resolved"
        ) {
          return false;
        }
        const nameMatch =
          (fr.companyName ?? "").toLowerCase() === orgNameLower;
        const domainMatch = fr.emailDomain
          ? orgDomains.has(fr.emailDomain.toLowerCase())
          : false;
        return nameMatch || domainMatch;
      })
      .map((fr) => ({
        id: fr.id,
        reportType: fr.reportType,
        emailDomain: fr.emailDomain,
        status: fr.status,
        reviewNotes: fr.reviewNotes,
        reviewedAt: fr.reviewedAt,
        createdAt: fr.createdAt,
      }));

    return apiSuccess({
      organization,
      recruiters,
      verificationHistory,
      stats: {
        authorizedRecruitersCount: recruiters.filter((r) => r.isAuthorized)
          .length,
        verifiedOfferCount,
        confirmedAdvisoryCount: confirmedAdvisories.length,
      },
      confirmedAdvisories,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
