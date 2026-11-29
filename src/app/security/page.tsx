import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/landing/Footer";
import { SecuritySection } from "@/components/landing/SecuritySection";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  DatabaseIcon,
  EyeOffIcon,
  FingerprintIcon,
  KeyIcon,
  LockIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";

export const metadata: Metadata = {
  title: "Security Architecture",
  description:
    "Explore OfferTrust's zero-trust security model: encryption, SHA-256 document fingerprinting, privacy-by-default consent, RBAC, and immutable audit trails.",
};

const RBAC_MATRIX = [
  {
    role: "Candidate",
    scope: "Private Vault",
    permissions:
      "Upload offers, inspect personal verification reports, manage compensation opt-in consent, submit confidential fraud evidence.",
    restriction: "Cannot access other candidates' documents or admin moderation queues.",
  },
  {
    role: "HR / Recruiter",
    scope: "Employer Roster",
    permissions:
      "Confirm organizational offer authenticity, manage active recruiter credentials, view company-level trust telemetry.",
    restriction: "Cannot alter candidate privacy settings or approve platform-wide appeals.",
  },
  {
    role: "Organization",
    scope: "Domain Governance",
    permissions:
      "Claim and verify corporate domains, authorize/revoke recruiters, submit evidence-backed appeals on impersonation alerts.",
    restriction: "Scoped strictly to owned organization entities and authorized domains.",
  },
  {
    role: "Administrator",
    scope: "Trust Governance",
    permissions:
      "Review corroborated fraud reports, adjudicate appeals, inspect security audit logs with dual-check accountability.",
    restriction: "All administrative actions are written to an append-only audit trail.",
  },
];

export default function SecurityPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080D18] text-[#EAF0F8]">
      <Navbar />

      <main className="flex-1 pt-24 pb-20">
        {/* Header */}
        <section className="relative overflow-hidden gradient-mesh border-b border-[#19283C] py-16 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-60"
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <Badge variant="verified" size="md" dot>
                Zero-Trust Security Model
              </Badge>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#EAF0F8] sm:text-5xl">
                Security, Privacy &amp; Cryptographic Integrity
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-[#EAF0F8]/75">
                Offer letters contain sensitive personal and financial terms.
                OfferTrust isolates candidate submissions, enforces least-privilege
                RBAC, and logs every governance decision immutably.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/verify"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18D5E5] px-5 text-sm font-semibold text-[#080D18] shadow-[0_0_20px_rgba(24,213,229,0.28)] transition-all hover:bg-[#18D5E5]/90"
                >
                  <ShieldCheckIcon size={17} />
                  <span>Start Encrypted Verification</span>
                  <ArrowRightIcon size={15} />
                </Link>
                <Link
                  href="/consent"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#19283C] bg-[#101B2D] px-5 text-sm font-medium text-[#EAF0F8]/85 transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5]"
                >
                  <LockIcon size={16} />
                  <span>Manage Privacy &amp; Consent</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 6 Security Pillars */}
        <SecuritySection />

        {/* Deep-dive Cards: Privacy by Default & Audit Trail */}
        <section className="border-t border-[#19283C] bg-[#080D18] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card
                id="privacy-by-default"
                accent="emerald"
                padding="lg"
                className="scroll-mt-24"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#32D583]/35 bg-[#32D583]/12 text-[#32D583]">
                    <EyeOffIcon size={20} />
                  </span>
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-[#32D583]">
                      Consent Architecture
                    </p>
                    <h2 className="text-xl font-bold text-[#EAF0F8]">
                      Privacy by Default &amp; Revocable Consent
                    </h2>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#EAF0F8]/75">
                  OfferTrust separates private document verification from
                  community intelligence. When you verify an offer, your file,
                  name, and salary figures remain scoped exclusively to your
                  authenticated account.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-[#EAF0F8]/70">
                  <li className="flex items-center gap-2">
                    <FingerprintIcon size={16} className="shrink-0 text-[#18D5E5]" />
                    <span>
                      Only cryptographic hashes are used for duplicate scam template
                      detection.
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <LockIcon size={16} className="shrink-0 text-[#32D583]" />
                    <span>
                      Compensation benchmarks require explicit, per-record opt-in
                      and redact all PII.
                    </span>
                  </li>
                </ul>
              </Card>

              <Card
                id="audit-trail"
                accent="cyan"
                padding="lg"
                className="scroll-mt-24"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#18D5E5]/35 bg-[#18D5E5]/12 text-[#18D5E5]">
                    <DatabaseIcon size={20} />
                  </span>
                  <div>
                    <p className="font-mono text-xs uppercase tracking-wider text-[#18D5E5]">
                      Accountability Ledger
                    </p>
                    <h2 className="text-xl font-bold text-[#EAF0F8]">
                      Immutable Security Audit Trail
                    </h2>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#EAF0F8]/75">
                  Every high-sensitivity operation—document ingestion, verification
                  verdict updates, fraud report transitions, consent toggles, and
                  appeal adjudications—generates a timestamped audit entry.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm text-[#EAF0F8]/70">
                  <li className="flex items-center gap-2">
                    <KeyIcon size={16} className="shrink-0 text-[#18D5E5]" />
                    <span>
                      Captures actor ID, role scope, target resource, and reason
                      codes.
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheckIcon size={16} className="shrink-0 text-[#32D583]" />
                    <span>
                      Enforces CSP, HSTS, X-Frame-Options DENY, and strict
                      middleware session checks.
                    </span>
                  </li>
                </ul>
              </Card>
            </div>

            {/* RBAC Matrix */}
            <div className="mt-12">
              <h2 className="text-2xl font-bold text-[#EAF0F8]">
                Role-Based Access Control (RBAC) Boundaries
              </h2>
              <p className="mt-2 text-sm text-[#EAF0F8]/65">
                Middleware and route handlers enforce role isolation across every
                workspace surface.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {RBAC_MATRIX.map((entry) => (
                  <Card key={entry.role} padding="md">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#EAF0F8]">
                        {entry.role}
                      </h3>
                      <Badge variant="active" size="sm">
                        {entry.scope}
                      </Badge>
                    </div>
                    <p className="mt-3 text-sm text-[#EAF0F8]/75">
                      {entry.permissions}
                    </p>
                    <p className="mt-2 border-t border-[#19283C] pt-2 font-mono text-xs text-[#EAF0F8]/55">
                      Guardrail: {entry.restriction}
                    </p>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
