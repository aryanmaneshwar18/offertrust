"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  LayoutDashboardIcon,
  MenuIcon,
  ShieldCheckIcon,
  XIcon,
} from "@/components/layout/Icons";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

interface NavItem {
  label: string;
  href: string;
}

const PUBLIC_NAV_ITEMS: NavItem[] = [
  { label: "Verify Offer", href: "/verify" },
  { label: "Organizations", href: "/organizations" },
  { label: "Threat Intel", href: "/fraud-reports" },
  { label: "Compensation", href: "/compensation" },
  { label: "How It Works", href: "/#how-it-works" },
];

export function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, user, isLoading } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath === pathname;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        scrolled
          ? "border-b border-[#19283C] bg-[#080D18]/85 shadow-[0_12px_36px_rgba(4,8,16,0.55)] backdrop-blur-xl"
          : "border-b border-transparent bg-[#080D18]/40 backdrop-blur-md"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#18D5E5]/35 bg-[#101B2D] text-[#18D5E5] shadow-[0_0_20px_rgba(24,213,229,0.2)] transition-all duration-200 group-hover:border-[#18D5E5]/70 group-hover:shadow-[0_0_24px_rgba(24,213,229,0.35)]">
            <ShieldCheckIcon size={19} />
          </span>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-[#EAF0F8]">
              Offer<span className="text-[#18D5E5]">Trust</span>
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-[#EAF0F8]/50 sm:block">
              Trust Network
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const isActive =
              item.href !== "/#how-it-works" && pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]",
                  isActive
                    ? "bg-[#19283C]/80 text-[#18D5E5]"
                    : "text-[#EAF0F8]/75 hover:bg-[#101B2D]/80 hover:text-[#EAF0F8]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          {isLoading ? (
            <div className="h-9 w-36 animate-pulse rounded-lg bg-[#101B2D]" />
          ) : isAuthenticated && user ? (
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#18D5E5]/40 bg-[#101B2D] px-4 text-sm font-medium text-[#EAF0F8] shadow-[0_0_16px_rgba(24,213,229,0.16)] transition-all hover:border-[#18D5E5] hover:bg-[#19283C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
            >
              <LayoutDashboardIcon size={16} className="text-[#18D5E5]" />
              <span>Workspace</span>
              <span className="rounded bg-[#18D5E5]/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#18D5E5]">
                {user.role}
              </span>
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-[#EAF0F8]/80 transition-colors hover:bg-[#101B2D] hover:text-[#EAF0F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#18D5E5]/80 bg-[#18D5E5] px-4 text-sm font-semibold text-[#080D18] shadow-[0_0_20px_rgba(24,213,229,0.28)] transition-all hover:bg-[#18D5E5]/90 hover:shadow-[0_0_28px_rgba(24,213,229,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080D18]"
              >
                <span>Verify Now</span>
                <ArrowRightIcon size={15} />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpenPath((prev) => (prev === pathname ? null : pathname))}
          aria-expanded={mobileOpen}
          aria-controls="mobile-public-nav"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#19283C] bg-[#101B2D]/80 text-[#EAF0F8] transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5] md:hidden"
        >
          {mobileOpen ? <XIcon size={20} /> : <MenuIcon size={20} />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="mobile-public-nav"
          className="border-t border-[#19283C] bg-[#080D18]/95 px-4 pb-5 pt-3 backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive =
                item.href !== "/#how-it-works" && pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[#19283C] text-[#18D5E5]"
                      : "text-[#EAF0F8]/80 hover:bg-[#101B2D] hover:text-[#EAF0F8]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#19283C] pt-4">
            {isAuthenticated && user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#18D5E5]/50 bg-[#101B2D] px-4 text-sm font-semibold text-[#EAF0F8]"
              >
                <LayoutDashboardIcon size={16} className="text-[#18D5E5]" />
                <span>Open Workspace ({user.role})</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-[#19283C] bg-[#101B2D] px-4 text-sm font-medium text-[#EAF0F8]"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#18D5E5] px-4 text-sm font-semibold text-[#080D18]"
                >
                  <span>Create Free Account</span>
                  <ArrowRightIcon size={15} />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
