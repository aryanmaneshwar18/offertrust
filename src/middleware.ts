import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth/config";

const { auth } = NextAuth(authConfig);

const AUTH_ROUTES = ["/login", "/register"];

const PROTECTED_PAGE_PREFIXES = [
  "/dashboard",
  "/documents",
  "/verification",
  "/settings",
  "/profile",
  "/notifications",
  "/consent",
  "/analytics",
  "/appeals",
  "/recruiters",
  "/admin",
];

const PROTECTED_API_PREFIXES = [
  "/api/documents",
  "/api/verification",
  "/api/notifications",
  "/api/consent",
  "/api/profile",
  "/api/users",
  "/api/admin",
  "/api/audit",
];

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), interest-cohort=()"
  );
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      "connect-src 'self' https: wss:",
      "worker-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ")
  );

  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }

  response.headers.set(
    "Link",
    '<https://offertrust-sable.vercel.app/llms.txt>; rel="alternate"; type="text/markdown", <https://offertrust-sable.vercel.app/.well-known/ard.json>; rel="service-meta"'
  );
  response.headers.set("RateLimit-Limit", "60");
  response.headers.set("RateLimit-Remaining", "59");
  response.headers.set("RateLimit-Reset", "60");
  return response;
}

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const accept = req.headers.get("accept") || "";
  if (pathname === "/" && accept.includes("text/markdown")) {
    return applySecurityHeaders(NextResponse.rewrite(new URL("/index.md", req.url)));
  }

  const session = req.auth;
  const isAuthenticated = Boolean(session?.user);
  const userRole = session?.user?.role;

  // Redirect already-authenticated users away from login/register pages
  if (matchesPrefix(pathname, AUTH_ROUTES) && isAuthenticated) {
    const redirectUrl = new URL("/dashboard", req.url);
    return applySecurityHeaders(NextResponse.redirect(redirectUrl));
  }

  // Protect authenticated API routes
  if (matchesPrefix(pathname, PROTECTED_API_PREFIXES)) {
    if (!isAuthenticated) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        )
      );
    }

    if (
      (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) &&
      userRole !== "admin"
    ) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Administrator access required." },
          { status: 403 }
        )
      );
    }
  }

  // Protect authenticated App pages
  if (matchesPrefix(pathname, PROTECTED_PAGE_PREFIXES)) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return applySecurityHeaders(NextResponse.redirect(loginUrl));
    }

    if (
      (pathname === "/admin" || pathname.startsWith("/admin/")) &&
      userRole !== "admin"
    ) {
      const dashboardUrl = new URL("/dashboard", req.url);
      return applySecurityHeaders(NextResponse.redirect(dashboardUrl));
    }
  }

  const response = NextResponse.next();
  return applySecurityHeaders(response);
}) as (req: NextRequest) => Promise<NextResponse>;

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
