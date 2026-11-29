import type { NextRequest } from "next/server";
import { z } from "zod";
import { recordAuditLog, requireAuth } from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { updateConsentSchema } from "@/lib/api/validation";
import { updateRecord } from "@/lib/db";

const consentPutSchema = updateConsentSchema.extend({
  consentId: z.string().trim().min(1).optional(),
  compensationId: z.string().trim().min(1).optional(),
});

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const compById = new Map(
      db.compensationRecords
        .filter((c) => c.userId === userId)
        .map((c) => [c.id, c])
    );

    const records = db.consentRecords
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((consent) => ({
        ...consent,
        compensation: compById.get(consent.compensationId) ?? null,
      }));

    return apiSuccess({ consents: records, total: records.length });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const body = await request.json();
    const parsed = consentPutSchema.safeParse(body);
    if (!parsed.success) {
      throw parsed.error;
    }

    const { consentId, compensationId, revoke, ...fields } = parsed.data;

    if (!consentId && !compensationId) {
      return apiError(
        "Either consentId or compensationId is required.",
        400,
        "MISSING_IDENTIFIER"
      );
    }

    const existing = db.consentRecords.find((c) =>
      consentId ? c.id === consentId : c.compensationId === compensationId
    );

    if (!existing) {
      return apiError("Consent record not found.", 404, "NOT_FOUND");
    }

    if (existing.userId !== userId) {
      return apiError(
        "You do not have permission to modify this consent record.",
        403,
        "FORBIDDEN"
      );
    }

    const now = new Date().toISOString();
    const updates: Partial<typeof existing> = {
      ...fields,
      updatedAt: now,
    };

    if (revoke === true) {
      updates.revokedAt = now;
      updates.isPublic = false;
    } else if (revoke === false) {
      updates.revokedAt = null;
    }

    const updated = await updateRecord("consentRecords", existing.id, updates);

    await recordAuditLog({
      userId,
      action: revoke ? "consent.revoke" : "consent.update",
      entityType: "consent",
      entityId: existing.id,
      details: {
        previousStatus: existing.revokedAt
          ? "revoked"
          : existing.isPublic
            ? "public"
            : "private",
        newStatus: updated?.revokedAt
          ? "revoked"
          : updated?.isPublic
            ? "public"
            : "private",
        metadata: { compensationId: existing.compensationId },
      },
      request,
    });

    return apiSuccess({ consent: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
