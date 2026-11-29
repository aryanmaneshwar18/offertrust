import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import {
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { createOrganizationSchema } from "@/lib/api/validation";
import { insertRecord } from "@/lib/db";
import type { Organization, OrganizationVerification } from "@/lib/db/types";

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;
    const { searchParams } = request.nextUrl;

    const search = (
      searchParams.get("search") ??
      searchParams.get("q") ??
      ""
    )
      .trim()
      .toLowerCase();
    const status = searchParams.get("status")?.trim() ?? "";
    const industry = searchParams.get("industry")?.trim().toLowerCase() ?? "";

    const countsByStatus: Record<string, number> = {
      all: db.organizations.length,
      verified: 0,
      pending: 0,
      incomplete: 0,
      unverified: 0,
      expired: 0,
      revoked: 0,
    };

    for (const org of db.organizations) {
      countsByStatus[org.verificationStatus] =
        (countsByStatus[org.verificationStatus] ?? 0) + 1;
    }

    let filtered = db.organizations.filter((org) => {
      if (status && status !== "all" && org.verificationStatus !== status) {
        return false;
      }
      if (
        industry &&
        !(org.industry ?? "").toLowerCase().includes(industry)
      ) {
        return false;
      }
      if (search) {
        const matchesName = org.name.toLowerCase().includes(search);
        const matchesDomain = org.officialDomains.some((d) =>
          d.toLowerCase().includes(search)
        );
        const matchesIndustry = (org.industry ?? "")
          .toLowerCase()
          .includes(search);
        const matchesDescription = (org.description ?? "")
          .toLowerCase()
          .includes(search);
        return (
          matchesName ||
          matchesDomain ||
          matchesIndustry ||
          matchesDescription
        );
      }
      return true;
    });

    const statusOrder: Record<string, number> = {
      verified: 0,
      pending: 1,
      incomplete: 2,
      unverified: 3,
      expired: 4,
      revoked: 5,
    };

    filtered = filtered.sort((a, b) => {
      const orderDiff =
        (statusOrder[a.verificationStatus] ?? 9) -
        (statusOrder[b.verificationStatus] ?? 9);
      if (orderDiff !== 0) return orderDiff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    const enriched = filtered.map((org) => {
      const authorizedRecruitersCount = db.recruiters.filter(
        (r) => r.organizationId === org.id && r.isAuthorized
      ).length;
      const advisoryCount = db.fraudReports.filter(
        (fr) =>
          (fr.status === "evidence_confirmed" || fr.status === "resolved") &&
          (fr.companyName ?? "").toLowerCase() === org.name.toLowerCase()
      ).length;
      return {
        ...org,
        authorizedRecruitersCount,
        advisoryCount,
      };
    });

    return apiSuccess({
      organizations: enriched,
      total: enriched.length,
      countsByStatus,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(["company", "hr", "admin"]);
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const rawBody = (await request.json()) as Record<string, unknown>;
    const normalized = stripEmptyStrings(rawBody);

    const parsed = createOrganizationSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = parsed.data;
    const lowerName = data.name.toLowerCase();
    const normalizedDomains = Array.from(
      new Set(data.officialDomains.map((d) => d.toLowerCase()))
    );

    const nameConflict = db.organizations.some(
      (org) => org.name.toLowerCase() === lowerName
    );
    if (nameConflict) {
      return apiError(
        "An organization with this name is already registered.",
        409,
        "ORGANIZATION_EXISTS"
      );
    }

    const domainConflict = db.organizations.find((org) =>
      org.officialDomains.some((d) =>
        normalizedDomains.includes(d.toLowerCase())
      )
    );
    if (domainConflict) {
      return apiError(
        `One or more domains are already claimed by ${domainConflict.name}.`,
        409,
        "DOMAIN_CONFLICT"
      );
    }

    const now = new Date().toISOString();
    const orgId = crypto.randomUUID();

    const newOrg: Organization = {
      id: orgId,
      name: data.name,
      website: data.website ?? null,
      officialDomains: normalizedDomains,
      description: data.description ?? null,
      industry: data.industry ?? null,
      size: data.size ?? null,
      contactEmail: data.contactEmail ?? null,
      contactPhone: data.contactPhone ?? null,
      logoUrl: null,
      verificationStatus: "pending",
      verifiedAt: null,
      verificationMethod: "domain",
      verifiedBy: null,
      registeredBy: userId,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    const initialVerification: OrganizationVerification = {
      id: crypto.randomUUID(),
      organizationId: orgId,
      verifierId: null,
      status: "pending",
      method: "domain",
      evidence: {
        domainTxtVerified: false,
        notes: "Initial registration submitted; awaiting DNS & business review.",
      },
      notes: "Organization registered and queued for verification.",
      decidedAt: null,
      expiresAt: null,
      isDemo: false,
      createdAt: now,
    };

    await insertRecord("organizations", newOrg);
    await insertRecord("organizationVerifications", initialVerification);

    await recordAuditLog({
      userId,
      action: "organization.register",
      entityType: "organization",
      entityId: orgId,
      details: {
        newStatus: "pending",
        targetName: newOrg.name,
        metadata: { officialDomains: normalizedDomains },
      },
      request,
    });

    return apiSuccess(
      {
        organization: newOrg,
        verification: initialVerification,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
