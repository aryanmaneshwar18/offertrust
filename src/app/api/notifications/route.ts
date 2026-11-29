import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { notificationTypeSchema } from "@/lib/api/validation";
import { updateRecord } from "@/lib/db";

const markNotificationsSchema = z.object({
  id: z.string().trim().min(1).optional(),
  notificationId: z.string().trim().min(1).optional(),
  notificationIds: z.array(z.string().trim().min(1)).max(100).optional(),
  markAll: z.boolean().optional(),
  markAllRead: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const { searchParams } = request.nextUrl;

    const limitParam = Number(searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(1, limitParam), 100)
      : 50;
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const typeParam = searchParams.get("type")?.trim() ?? "";

    const parsedType = typeParam
      ? notificationTypeSchema.safeParse(typeParam)
      : null;

    const userNotifications = db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unreadCount = userNotifications.filter((n) => !n.isRead).length;

    const filtered = userNotifications.filter((n) => {
      if (unreadOnly && n.isRead) return false;
      if (parsedType?.success && n.type !== parsedType.data) return false;
      return true;
    });

    return apiSuccess({
      notifications: filtered.slice(0, limit),
      unreadCount,
      total: filtered.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

async function handleMarkRead(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, db } = authResult.ctx;
    const body = await request.json();
    const parsed = markNotificationsSchema.safeParse(body);
    if (!parsed.success) {
      throw parsed.error;
    }

    const { id, notificationId, notificationIds, markAll, markAllRead } =
      parsed.data;

    const userNotifications = db.notifications.filter(
      (n) => n.userId === userId
    );

    const targetIds = new Set<string>();
    if (markAll || markAllRead) {
      for (const n of userNotifications) {
        if (!n.isRead) targetIds.add(n.id);
      }
    } else {
      if (id) targetIds.add(id);
      if (notificationId) targetIds.add(notificationId);
      if (notificationIds) {
        for (const itemId of notificationIds) {
          targetIds.add(itemId);
        }
      }
    }

    let updatedCount = 0;
    for (const n of userNotifications) {
      if (targetIds.has(n.id) && !n.isRead) {
        const res = await updateRecord("notifications", n.id, { isRead: true });
        if (res) updatedCount += 1;
      }
    }

    const remainingUnread = userNotifications.filter(
      (n) => !n.isRead && !targetIds.has(n.id)
    ).length;

    return apiSuccess({
      updatedCount,
      unreadCount: remainingUnread,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  return handleMarkRead(request);
}

export async function PATCH(request: NextRequest) {
  return handleMarkRead(request);
}
