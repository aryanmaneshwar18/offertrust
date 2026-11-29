import type { DefaultSession } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";

export type UserRole = "candidate" | "hr" | "company" | "admin";

export interface AuthUserProfile {
  id: string;
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isEmailVerified: boolean;
  image?: string | null;
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      firstName: string;
      lastName: string;
      role: UserRole;
      isEmailVerified: boolean;
      image?: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    id?: string;
    email?: string | null;
    name?: string | null;
    firstName?: string;
    lastName?: string;
    role: UserRole;
    isEmailVerified?: boolean;
    image?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    email: string;
    name: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    isEmailVerified: boolean;
    picture?: string | null;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    email: string;
    name: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    isEmailVerified: boolean;
    picture?: string | null;
  }
}
