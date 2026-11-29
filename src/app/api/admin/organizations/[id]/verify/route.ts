import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import {
  createNotification,
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { verifyOrganizationSchema } from "@/lib/api/validation";
import { insertRecord, updateRecord } from "@/lib/db";
import type {
  OrganizationVerification,
  OrganizationVerificationStepStatus,
  OrganizationVerificationStatus,
} from "@/lib/db/types";

function mapToStepStatus(
  status: OrganizationVerificationStatus
): OrganizationVerificationStepStatus {
  switch (status) {
    case "verified":
      return "approved";
    case "pending":
      return "in_review";
    case "expired":
      return "expired";
    case "revoked":
    case "incomplete":
    case "unverified":
    default:
      return "rejected";
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(["admin"]);
    if (!authResult.ok) return authResult.response;

    const { id } = await context.params;
    const { userId, db } = authResult.ctx;

    const org = db.organizations.find((o) => o.id === id);
    if (!org) {
      return apiError("Organization not found.", 404, "NOT_FOUND");
    }

    const rawBody = (await request.json()) as Record<string, unknown>;
    const normalized = stripEmptyStrings(rawBody);
    const parsed = verifyOrganizationSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const { status, method, notes, evidence } = parsed.data;
    const now = new Date().toISOString();
    const previousStatus = org.verificationStatus;

    const updatedOrg = await updateRecord("organizations", org.id, {
      verificationStatus: status,
      verificationMethod: method ?? org.verificationMethod,
      verifiedAt:
        status === "verified"
          ? now
          : status === "revoked" || status === "unverified"
            ? null
            : org.verifiedAt,
      verifiedBy: userId,
      updatedAt: now,
    });

    const verificationEntry: OrganizationVerification = {
      id: crypto.randomUUID(),
      organizationId: org.id,
      verifierId: userId,
      status: mapToStepStatus(status),
      method: method ?? org.verificationMethod ?? "manual",
      evidence: evidence ?? null,
      notes: notes ?? `Status changed from ${previousStatus} to ${status}.`,
      decidedAt: now,
      expiresAt:
        status === "verified"
          ? new Date(Date.now() + 365 * 86_400_000).toISOString()
          : null,
      isDemo: false,
      createdAt: now,
    };

    await insertRecord("organizationVerifications", verificationEntry);

    await recordAuditLog({
      userId,
      action: "admin.organization.verify",
      entityType: "organization",
      entityId: org.id,
      details: {
        previousStatus,
        newStatus: status,
        reason: notes,
        targetName: org.name,
        metadata: {
          method: method ?? org.verificationMethod,
          verificationId: verificationEntry.id,
        },
      },
      request,
    });

    if (org.registeredBy) {
      await createNotification({
        userId: org.registeredBy,
        type: status === "verified" ? "company_verified" : "system",
        title: `Organization Verification: ${status.toUpperCase()}`,
        message: `${org.name} verification status updated to ${status}${
          notes ? ` — ${notes}` : "."
        }`,
        link: `/organizations/${org.id}`,
      });
    }

    return apiSuccess({
      organization: updatedOrg,
      verification: verificationEntry,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
