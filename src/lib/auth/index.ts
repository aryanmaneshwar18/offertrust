import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { readDb, updateRecord } from "@/lib/db/index";
import { authConfig } from "./config";

const credentialsSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: "credentials",
      name: "OfferTrust Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const normalizedEmail = parsed.data.email.toLowerCase();
        const db = await readDb();

        const user = db.users.find(
          (entry) => entry.email.toLowerCase() === normalizedEmail
        );

        if (!user || !user.isActive) {
          return null;
        }

        const passwordMatches = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );

        if (!passwordMatches) {
          return null;
        }

        const profile = db.userProfiles.find((p) => p.userId === user.id);
        const firstName = profile?.firstName ?? user.email.split("@")[0];
        const lastName = profile?.lastName ?? "";
        const fullName =
          profile?.displayName?.trim() ||
          [firstName, lastName].filter(Boolean).join(" ") ||
          user.email;

        // Record latest login timestamp without failing auth if write is contended
        await updateRecord("users", user.id, {
          lastLoginAt: new Date().toISOString(),
        }).catch(() => null);

        return {
          id: user.id,
          email: user.email,
          name: fullName,
          firstName,
          lastName,
          role: user.role,
          isEmailVerified: Boolean(user.emailVerified),
          image: profile?.avatarUrl ?? null,
        };
      },
    }),
  ],
});
