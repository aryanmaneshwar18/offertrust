import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { insertRecord, readDb } from "@/lib/db/index";

const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(80, "First name must be 80 characters or fewer."),
  lastName: z
    .string()
    .trim()
    .min(1, "Last name is required.")
    .max(80, "Last name must be 80 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(254, "Email address is too long.")
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or fewer.")
    .refine((val) => /[A-Z]/.test(val), {
      message: "Password must include at least one uppercase letter.",
    })
    .refine((val) => /[a-z]/.test(val), {
      message: "Password must include at least one lowercase letter.",
    })
    .refine((val) => /[0-9]/.test(val), {
      message: "Password must include at least one number.",
    }),
  role: z.enum(["candidate", "hr", "company"]).default("candidate"),
  organizationName: z
    .string()
    .trim()
    .max(120, "Organization name must be 120 characters or fewer.")
    .optional(),
});

function withSecurityHeaders(response: NextResponse) {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return withSecurityHeaders(
        NextResponse.json(
          { error: "Invalid JSON request body." },
          { status: 400 }
        )
      );
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: parsed.error.issues[0]?.message ?? "Validation failed.",
            fieldErrors,
          },
          { status: 400 }
        )
      );
    }

    const { firstName, lastName, email, password, role, organizationName } =
      parsed.data;

    const db = await readDb();
    const existingUser = db.users.find(
      (user) => user.email.toLowerCase() === email
    );

    if (existingUser) {
      return withSecurityHeaders(
        NextResponse.json(
          {
            error: "An account with this email address already exists.",
            fieldErrors: { email: "This email is already registered." },
          },
          { status: 409 }
        )
      );
    }

    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 12);
    const displayName = `${firstName} ${lastName}`.trim();

    await insertRecord("users", {
      id: userId,
      email,
      passwordHash,
      role,
      emailVerified: false,
      isActive: true,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    });

    await insertRecord("userProfiles", {
      id: profileId,
      userId,
      firstName,
      lastName,
      displayName,
      avatarUrl: null,
      phone: null,
      location: null,
      industry: null,
      experience: null,
      bio: organizationName ? `Affiliated with ${organizationName}` : null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    });

    await insertRecord("notifications", {
      id: crypto.randomUUID(),
      userId,
      type: "system",
      title: "Welcome to OfferTrust",
      message:
        "Your zero-trust verification workspace is active. Upload an offer letter or verify an organization domain to get started.",
      link: "/dashboard",
      isRead: false,
      createdAt: now,
    });

    await insertRecord("auditLogs", {
      id: crypto.randomUUID(),
      userId,
      action: "auth.register",
      entityType: "user",
      entityId: userId,
      details: {
        targetName: email,
        newStatus: role,
        metadata: {
          role,
          hasOrganizationName: Boolean(organizationName),
        },
      },
      ipAddress:
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent") ?? null,
      createdAt: now,
    });

    return withSecurityHeaders(
      NextResponse.json(
        {
          message: "Account created successfully.",
          user: {
            id: userId,
            email,
            name: displayName,
            firstName,
            lastName,
            role,
          },
        },
        { status: 201 }
      )
    );
  } catch (error) {
    console.error("[auth/register] Failed to register user:", error);
    return withSecurityHeaders(
      NextResponse.json(
        { error: "Unable to create account right now. Please try again." },
        { status: 500 }
      )
    );
  }
}
