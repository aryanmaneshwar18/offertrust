import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  recordAuditLog,
  requireAuth,
  sanitizeUser,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { userRoleSchema } from "@/lib/api/validation";
import { updateRecord } from "@/lib/db";

const adminUpdateUserSchema = z
  .object({
    userId: z.string().trim().min(1, "userId is required"),
    role: userRoleSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => data.role !== undefined || data.isActive !== undefined,
    { message: "Provide role or isActive to update." }
  );

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(["admin"]);
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;
    const { searchParams } = request.nextUrl;

    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const roleFilter = searchParams.get("role")?.trim() ?? "";
    const activeFilter = searchParams.get("isActive")?.trim() ?? "";

    const profileByUserId = new Map(
      db.userProfiles.map((p) => [p.userId, p])
    );

    const sanitizedUsers = db.users
      .filter((u) => {
        if (roleFilter && roleFilter !== "all" && u.role !== roleFilter) {
          return false;
        }
        if (activeFilter === "true" && !u.isActive) return false;
        if (activeFilter === "false" && u.isActive) return false;
        if (search) {
          const profile = profileByUserId.get(u.id);
          const hay = [
            u.email,
            u.role,
            profile?.firstName,
            profile?.lastName,
            profile?.displayName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => sanitizeUser(u, profileByUserId.get(u.id) ?? null));

    return apiSuccess({
      users: sanitizedUsers,
      total: sanitizedUsers.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authResult = await requireAuth(["admin"]);
    if (!authResult.ok) return authResult.response;

    const { userId: adminId, db } = authResult.ctx;
    const body = await request.json();
    const parsed = adminUpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      throw parsed.error;
    }

    const { userId: targetUserId, role, isActive } = parsed.data;
    const targetUser = db.users.find((u) => u.id === targetUserId);
    if (!targetUser) {
      return apiError("User not found.", 404, "NOT_FOUND");
    }

    if (targetUserId === adminId) {
      if (isActive === false) {
        return apiError(
          "You cannot deactivate your own administrator account.",
          400,
          "SELF_MODIFICATION_DENIED"
        );
      }
      if (role && role !== "admin") {
        return apiError(
          "You cannot revoke your own administrator role.",
          400,
          "SELF_MODIFICATION_DENIED"
        );
      }
    }

    const updates: Partial<typeof targetUser> = {
      updatedAt: new Date().toISOString(),
    };
    if (role !== undefined) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;

    const updated = await updateRecord("users", targetUserId, updates);
    if (!updated) {
      return apiError("Failed to update user.", 500, "UPDATE_FAILED");
    }

    await recordAuditLog({
      userId: adminId,
      action: "admin.user.update",
      entityType: "user",
      entityId: targetUserId,
      details: {
        previousStatus: `${targetUser.role}:${targetUser.isActive ? "active" : "inactive"}`,
        newStatus: `${updated.role}:${updated.isActive ? "active" : "inactive"}`,
        targetName: targetUser.email,
      },
      request,
    });

    const profile =
      db.userProfiles.find((p) => p.userId === targetUserId) ?? null;

    return apiSuccess({
      user: sanitizeUser(updated, profile),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
