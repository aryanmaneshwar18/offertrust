import type { NextAuthConfig } from "next-auth";
import type { UserRole } from "./types";
import "./types";

export const authSecret =
  process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? "offertrust-dev-fallback-secret-change-me";

export const authConfig: NextAuthConfig = {
  secret: authSecret,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },
  pages: {
    signIn: "/login",
    error: "/login",
    newUser: "/dashboard",
  },
  providers: [],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id ?? token.sub ?? "";
        token.email = user.email ?? "";
        token.name = user.name ?? "";
        token.firstName = user.firstName ?? "";
        token.lastName = user.lastName ?? "";
        token.role = (user.role as UserRole) ?? "candidate";
        token.isEmailVerified = Boolean(user.isEmailVerified);
        token.picture = user.image ?? null;
      }

      if (trigger === "update" && session && typeof session === "object") {
        const updatePayload = session as Partial<{
          name: string;
          firstName: string;
          lastName: string;
          image: string | null;
        }>;
        if (typeof updatePayload.firstName === "string") {
          token.firstName = updatePayload.firstName;
        }
        if (typeof updatePayload.lastName === "string") {
          token.lastName = updatePayload.lastName;
        }
        if (typeof updatePayload.name === "string") {
          token.name = updatePayload.name;
        }
        if (updatePayload.image !== undefined) {
          token.picture = updatePayload.image;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? token.sub ?? "";
        session.user.email = token.email ?? "";
        session.user.name = token.name ?? "";
        session.user.firstName = token.firstName ?? "";
        session.user.lastName = token.lastName ?? "";
        session.user.role = (token.role as UserRole) ?? "candidate";
        session.user.isEmailVerified = Boolean(token.isEmailVerified);
        session.user.image = token.picture ?? null;
      }
      return session;
    },
  },
};
