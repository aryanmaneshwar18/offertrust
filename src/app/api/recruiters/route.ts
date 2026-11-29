import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  recordAuditLog,
  requireAuth,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { createRecruiterSchema } from "@/lib/api/validation";
import { insertRecord, updateRecord } from "@/lib/db";
import type { Recruiter } from "@/lib/db/types";

const authorizePayloadSchema = z.object({
  recruiterId: z.string().trim().min(1),
  isAuthorized: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(["hr", "company", "admin"]);
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;
    const { searchParams } = request.nextUrl;

    const organizationId = searchParams.get("organizationId")?.trim() ?? "";
    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const authorizedParam = searchParams.get("authorized")?.trim() ?? "";

    const orgById = new Map(db.organizations.map((o) => [o.id, o]));

    const filtered = db.recruiters
      .filter((rec) => {
        if (organizationId && rec.organizationId !== organizationId) {
          return false;
        }
        if (authorizedParam === "true" && !rec.isAuthorized) return false;
        if (authorizedParam === "false" && rec.isAuthorized) return false;
        if (search) {
          const orgName = rec.organizationId
            ? orgById.get(rec.organizationId)?.name ?? ""
            : "";
          const hay = [rec.name, rec.email, rec.title, orgName]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((rec) => {
        const org = rec.organizationId
          ? orgById.get(rec.organizationId)
          : undefined;
        return {
          ...rec,
          organizationName: org?.name ?? null,
          organizationStatus: org?.verificationStatus ?? null,
        };
      });

    return apiSuccess({
      recruiters: filtered,
      total: filtered.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(["hr", "company", "admin"]);
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const rawBody = (await request.json()) as Record<string, unknown>;

    // Support authorizing/revoking an existing recruiter if `recruiterId` is passed
    if (typeof rawBody.recruiterId === "string" && rawBody.recruiterId.trim()) {
      const parsedAuth = authorizePayloadSchema.safeParse(rawBody);
      if (!parsedAuth.success) {
        throw parsedAuth.error;
      }

      const existing = db.recruiters.find(
        (r) => r.id === parsedAuth.data.recruiterId
      );
      if (!existing) {
        return apiError("Recruiter not found.", 404, "NOT_FOUND");
      }

      const now = new Date().toISOString();
      const updated = await updateRecord("recruiters", existing.id, {
        isAuthorized: parsedAuth.data.isAuthorized,
        authorizedAt: parsedAuth.data.isAuthorized ? now : null,
        authorizedBy: parsedAuth.data.isAuthorized ? userId : null,
        updatedAt: now,
      });

      await recordAuditLog({
        userId,
        action: parsedAuth.data.isAuthorized
          ? "recruiter.authorize"
          : "recruiter.revoke",
        entityType: "recruiter",
        entityId: existing.id,
        details: {
          previousStatus: existing.isAuthorized ? "authorized" : "revoked",
          newStatus: parsedAuth.data.isAuthorized ? "authorized" : "revoked",
          reason: parsedAuth.data.reason,
          targetName: existing.email,
        },
        request,
      });

      return apiSuccess({ recruiter: updated });
    }

    const normalized = stripEmptyStrings(rawBody);
    const parsed = createRecruiterSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = parsed.data;
    const org = db.organizations.find((o) => o.id === data.organizationId);
    if (!org) {
      return apiError("Target organization not found.", 404, "NOT_FOUND");
    }

    const duplicate = db.recruiters.some(
      (r) =>
        r.email.toLowerCase() === data.email.toLowerCase() &&
        r.organizationId === data.organizationId
    );
    if (duplicate) {
      return apiError(
        "A recruiter with this email is already registered for this organization.",
        409,
        "RECRUITER_EXISTS"
      );
    }

    const now = new Date().toISOString();
    const isAuthorized = data.isAuthorized ?? true;

    const recruiter: Recruiter = {
      id: crypto.randomUUID(),
      userId: null,
      organizationId: data.organizationId,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      title: data.title ?? null,
      isAuthorized,
      authorizedAt: isAuthorized ? now : null,
      authorizedBy: isAuthorized ? userId : null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    await insertRecord("recruiters", recruiter);

    await recordAuditLog({
      userId,
      action: "recruiter.create",
      entityType: "recruiter",
      entityId: recruiter.id,
      details: {
        newStatus: isAuthorized ? "authorized" : "pending",
        targetName: recruiter.email,
        metadata: { organizationId: org.id, organizationName: org.name },
      },
      request,
    });

    return apiSuccess(
      {
        recruiter: {
          ...recruiter,
          organizationName: org.name,
          organizationStatus: org.verificationStatus,
        },
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authResult = await requireAuth(["hr", "company", "admin"]);
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const body = await request.json();
    const parsed = authorizePayloadSchema.safeParse(body);
    if (!parsed.success) {
      throw parsed.error;
    }

    const existing = db.recruiters.find(
      (r) => r.id === parsed.data.recruiterId
    );
    if (!existing) {
      return apiError("Recruiter not found.", 404, "NOT_FOUND");
    }

    const now = new Date().toISOString();
    const updated = await updateRecord("recruiters", existing.id, {
      isAuthorized: parsed.data.isAuthorized,
      authorizedAt: parsed.data.isAuthorized ? now : null,
      authorizedBy: parsed.data.isAuthorized ? userId : null,
      updatedAt: now,
    });

    await recordAuditLog({
      userId,
      action: parsed.data.isAuthorized
        ? "recruiter.authorize"
        : "recruiter.revoke",
      entityType: "recruiter",
      entityId: existing.id,
      details: {
        previousStatus: existing.isAuthorized ? "authorized" : "revoked",
        newStatus: parsed.data.isAuthorized ? "authorized" : "revoked",
        reason: parsed.data.reason,
        targetName: existing.email,
      },
      request,
    });

    return apiSuccess({ recruiter: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
