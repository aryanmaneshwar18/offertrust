import crypto from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { apiError, type ApiErrorBody } from "@/lib/api/response";
import { insertRecord, readDb } from "@/lib/db";
import type {
  AuditLogDetails,
  DatabaseSchema,
  NotificationType,
  PublicUser,
  User,
  UserProfile,
  UserRole,
} from "@/lib/db/types";

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
  user: User | null;
  db: DatabaseSchema;
}

export type AuthCheckResult =
  | { ok: true; ctx: AuthContext }
  | { ok: false; response: NextResponse<ApiErrorBody> };

/**
 * Authenticates the incoming request via NextAuth `auth()` and optionally
 * enforces allowed roles against the persisted user record.
 */
export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<AuthCheckResult> {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      ok: false,
      response: apiError("Authentication required.", 401, "UNAUTHORIZED"),
    };
  }

  const db = await readDb();
  const dbUser =
    db.users.find((u) => u.id === session.user.id) ??
    db.users.find(
      (u) => u.email.toLowerCase() === (session.user.email ?? "").toLowerCase()
    ) ??
    null;

  if (dbUser && !dbUser.isActive) {
    return {
      ok: false,
      response: apiError(
        "Your account has been deactivated. Contact an administrator.",
        403,
        "ACCOUNT_INACTIVE"
      ),
    };
  }

  const effectiveRole: UserRole = dbUser?.role ?? session.user.role;

  if (allowedRoles && !allowedRoles.includes(effectiveRole)) {
    return {
      ok: false,
      response: apiError(
        "You do not have permission to perform this action.",
        403,
        "FORBIDDEN"
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      userId: dbUser?.id ?? session.user.id,
      email: dbUser?.email ?? session.user.email,
      role: effectiveRole,
      user: dbUser,
      db,
    },
  };
}

/**
 * Removes sensitive fields (`passwordHash`) from a User record.
 */
export function sanitizeUser(
  user: User,
  profile?: UserProfile | null
): PublicUser {
  const { passwordHash: _omitted, ...safeUser } = user;
  void _omitted;
  return {
    ...safeUser,
    ...(profile !== undefined ? { profile } : {}),
  };
}

/**
 * Extracts best-effort client IP from request headers.
 */
export function getClientIp(request?: NextRequest | Request): string | null {
  if (!request) return null;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? null;
  }
  return request.headers.get("x-real-ip")?.trim() ?? null;
}

/**
 * Persists an audit log entry for security-relevant operations.
 */
export async function recordAuditLog(params: {
  userId: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  details?: AuditLogDetails | Record<string, unknown> | null;
  request?: NextRequest | Request;
}): Promise<void> {
  await insertRecord("auditLogs", {
    id: crypto.randomUUID(),
    userId: params.userId,
    action: params.action,
    entityType: params.entityType ?? null,
    entityId: params.entityId ?? null,
    details: params.details ?? null,
    ipAddress: getClientIp(params.request),
    userAgent: params.request?.headers.get("user-agent") ?? null,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Creates an in-app notification for a target user.
 */
export async function createNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
}): Promise<void> {
  await insertRecord("notifications", {
    id: crypto.randomUUID(),
    userId: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link ?? null,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Normalizes empty string values in request payloads to `undefined` so optional
 * Zod URL/email/domain validators do not reject blank form fields.
 */
export function stripEmptyStrings<T extends Record<string, unknown>>(
  obj: T
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === "string" && value.trim() === "") {
      continue;
    }
    out[key] = value;
  }
  return out;
}
