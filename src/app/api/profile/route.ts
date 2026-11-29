import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  recordAuditLog,
  requireAuth,
  sanitizeUser,
  stripEmptyStrings,
} from "@/lib/api/helpers";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { updateProfileSchema } from "@/lib/api/validation";
import { insertRecord, updateRecord } from "@/lib/db";
import type { UserProfile } from "@/lib/db/types";

const profilePutSchema = updateProfileSchema.extend({
  preferences: z
    .object({
      emailAlerts: z.boolean().optional(),
      securityDigests: z.boolean().optional(),
      fraudAlerts: z.boolean().optional(),
      defaultAnonymousReports: z.boolean().optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, user, email, role, db } = authResult.ctx;
    const safeUser = user
      ? sanitizeUser(user)
      : {
          id: userId,
          email: email || "",
          role,
          emailVerified: true,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastLoginAt: null,
        };

    const profile: UserProfile =
      db.userProfiles.find((p) => p.userId === userId) ?? {
        id: `profile-${userId}`,
        userId,
        firstName: "Trust",
        lastName: "Member",
        displayName: email || "Trust Member",
        avatarUrl: null,
        phone: null,
        location: null,
        industry: null,
        experience: null,
        bio: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

    const consentDefaults = db.consentRecords.filter(
      (c) => c.userId === userId
    );
    const hasPublicBenchmark = consentDefaults.some(
      (c) => c.isPublic && !c.revokedAt
    );

    return apiSuccess({
      user: user ? sanitizeUser(user, profile) : safeUser,
      profile,
      preferences: {
        emailAlerts: true,
        securityDigests: true,
        fraudAlerts: true,
        defaultAnonymousReports: false,
        hasPublicBenchmark,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { userId, email, user, db } = authResult.ctx;
    if (!user) {
      return apiError("User account not found.", 404, "NOT_FOUND");
    }

    const rawBody = (await request.json()) as Record<string, unknown>;
    const normalized = stripEmptyStrings(rawBody);
    const parsed = profilePutSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }

    const { preferences, ...profileUpdates } = parsed.data;
    const now = new Date().toISOString();

    let existingProfile = db.userProfiles.find((p) => p.userId === userId);
    let updatedProfile: UserProfile | null = null;

    if (existingProfile) {
      updatedProfile = await updateRecord("userProfiles", existingProfile.id, {
        ...profileUpdates,
        updatedAt: now,
      });
    } else {
      const firstName =
        profileUpdates.firstName ?? email.split("@")[0] ?? "Trust";
      const lastName = profileUpdates.lastName ?? "Member";
      const newProfile: UserProfile = {
        id: crypto.randomUUID(),
        userId,
        firstName,
        lastName,
        displayName:
          profileUpdates.displayName ?? `${firstName} ${lastName}`.trim(),
        avatarUrl: null,
        phone: profileUpdates.phone ?? null,
        location: profileUpdates.location ?? null,
        industry: profileUpdates.industry ?? null,
        experience: profileUpdates.experience ?? null,
        bio: profileUpdates.bio ?? null,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };
      updatedProfile = await insertRecord("userProfiles", newProfile);
      existingProfile = newProfile;
    }

    await recordAuditLog({
      userId,
      action: "profile.update",
      entityType: "user_profile",
      entityId: updatedProfile?.id ?? existingProfile.id,
      details: {
        targetName: email,
        metadata: {
          updatedFields: Object.keys(profileUpdates),
          preferencesUpdated: Boolean(preferences),
        },
      },
      request,
    });

    return apiSuccess({
      user: sanitizeUser(user, updatedProfile),
      profile: updatedProfile,
      preferences: {
        emailAlerts: preferences?.emailAlerts ?? true,
        securityDigests: preferences?.securityDigests ?? true,
        fraudAlerts: preferences?.fraudAlerts ?? true,
        defaultAnonymousReports: preferences?.defaultAnonymousReports ?? false,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
