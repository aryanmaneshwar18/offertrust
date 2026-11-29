"use client";

import { useCallback, useMemo } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import type { UserRole } from "@/lib/auth/types";

export interface LoginResult {
  ok: boolean;
  error?: string;
  url?: string | null;
}

export function useAuth() {
  const { data: session, status, update } = useSession();

  const user = session?.user ?? null;
  const role: UserRole | null = user?.role ?? null;
  const isLoading = status === "loading";
  const isAuthenticated = status === "authenticated" && Boolean(user);

  const hasRole = useCallback(
    (allowed: UserRole | UserRole[]) => {
      if (!role) return false;
      return Array.isArray(allowed) ? allowed.includes(role) : role === allowed;
    },
    [role]
  );

  const login = useCallback(
    async (
      email: string,
      password: string,
      callbackUrl = "/dashboard"
    ): Promise<LoginResult> => {
      try {
        const result = await signIn("credentials", {
          email: email.trim().toLowerCase(),
          password,
          redirect: false,
          callbackUrl,
        });

        if (!result) {
          return { ok: false, error: "Authentication service unavailable." };
        }

        if (result.error) {
          return {
            ok: false,
            error:
              result.error === "CredentialsSignin"
                ? "Invalid email or password."
                : result.error,
          };
        }

        return { ok: true, url: result.url ?? callbackUrl };
      } catch {
        return {
          ok: false,
          error: "Unable to complete sign in. Please try again.",
        };
      }
    },
    []
  );

  const logout = useCallback(async (redirectTo = "/login") => {
    await signOut({ redirectTo });
  }, []);

  return useMemo(
    () => ({
      user,
      session,
      status,
      role,
      isLoading,
      isAuthenticated,
      isAdmin: role === "admin",
      isHR: role === "hr",
      isCompany: role === "company",
      isCandidate: role === "candidate",
      hasRole,
      login,
      logout,
      update,
    }),
    [user, session, status, role, isLoading, isAuthenticated, hasRole, login, logout, update]
  );
}
