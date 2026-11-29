import Link from "next/link";
import type { ReactNode } from "react";
import {
  LockIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "@/components/layout/Icons";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#080D18] text-[#EAF0F8]">
      {/* Cyber-security atmospheric grid and radial glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(25, 40, 60, 0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(25, 40, 60, 0.55) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-[#18D5E5]/10 blur-[120px]" />
        <div className="absolute -bottom-32 -right-32 h-[420px] w-[420px] rounded-full bg-[#32D583]/8 blur-[120px]" />
      </div>

      {/* Top minimal brand bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#18D5E5]/40 bg-[#101B2D] text-[#18D5E5] shadow-[0_0_20px_rgba(24,213,229,0.2)] transition-all group-hover:border-[#18D5E5]/80">
            <ShieldCheckIcon size={19} />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#EAF0F8]">
            Offer<span className="text-[#18D5E5]">Trust</span>
          </span>
        </Link>

        <div className="hidden items-center gap-2 rounded-full border border-[#19283C] bg-[#101B2D]/80 px-3 py-1.5 text-xs text-[#EAF0F8]/70 backdrop-blur-md sm:inline-flex">
          <LockIcon size={13} className="text-[#32D583]" />
          <span className="font-mono tracking-wide">
            ZERO-TRUST VERIFICATION PORTAL
          </span>
        </div>
      </header>

      {/* Centered auth content */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md">{children}</div>
      </main>

      {/* Security footer strip */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 border-t border-[#19283C]/70 px-4 py-5 text-xs text-[#EAF0F8]/50 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <SparklesIcon size={14} className="text-[#18D5E5]" />
          <span>OfferTrust Recruitment Intelligence Network</span>
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#32D583]" />
            E2E HASHED CREDENTIALS
          </span>
          <span className="hidden sm:inline text-[#19283C]">|</span>
          <span className="hidden sm:inline">JWT SESSION HARDENING</span>
        </div>
      </footer>
    </div>
  );
}
