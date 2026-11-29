import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(["admin"]);
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;
    const { searchParams } = request.nextUrl;

    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const entityType = searchParams.get("entityType")?.trim() ?? "";
    const actionFilter = searchParams.get("action")?.trim().toLowerCase() ?? "";
    const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(searchParams.get("limit") ?? "50") || 50)
    );

    const userById = new Map(db.users.map((u) => [u.id, u]));
    const profileByUserId = new Map(
      db.userProfiles.map((p) => [p.userId, p])
    );

    const entityTypes = Array.from(
      new Set(
        db.auditLogs
          .map((l) => l.entityType)
          .filter((v): v is string => Boolean(v))
      )
    ).sort();

    const filtered = [...db.auditLogs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((log) => {
        if (
          entityType &&
          entityType !== "all" &&
          log.entityType !== entityType
        ) {
          return false;
        }
        if (actionFilter && !log.action.toLowerCase().includes(actionFilter)) {
          return false;
        }
        if (search) {
          const actor = log.userId ? userById.get(log.userId) : undefined;
          const hay = [
            log.action,
            log.entityType,
            log.entityId,
            actor?.email,
            JSON.stringify(log.details ?? {}),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    const logs = filtered.slice(offset, offset + limit).map((log) => {
      const actor = log.userId ? userById.get(log.userId) : undefined;
      const actorProfile = log.userId
        ? profileByUserId.get(log.userId)
        : undefined;
      return {
        ...log,
        actorEmail: actor?.email ?? null,
        actorRole: actor?.role ?? null,
        actorName: actorProfile?.displayName ?? actor?.email ?? "System",
      };
    });

    return apiSuccess({
      logs,
      entityTypes,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
