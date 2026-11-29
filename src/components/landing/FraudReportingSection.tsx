"use client";

import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  FlagIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UserCheckIcon,
} from "@/components/layout/Icons";

const LIFECYCLE_STAGES = [
  {
    step: "01",
    title: "Evidence Intake",
    badge: "Private Submission",
    variant: "neutral" as const,
    description:
      "Reporters submit redacted offer headers, fake domains, or payment requests. No public listing is created automatically.",
  },
  {
    step: "02",
    title: "Corroboration & Triage",
    badge: "Moderator Review",
    variant: "pending" as const,
    description:
      "Trust analysts cross-check WHOIS age, MX records, and matching SHA-256 scam templates while protecting the impersonated employer.",
  },
  {
    step: "03",
    title: "Verified Advisory & Appeal",
    badge: "Due Process",
    variant: "verified" as const,
    description:
      "Confirmed impersonation domains receive a public threat advisory, and organizations have a formal appeal channel to contest errors.",
  },
];

export function FraudReportingSection() {
  return (
    <section
      aria-labelledby="fraud-reporting-heading"
      className="relative border-t border-[#19283C] bg-[#080D18] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-5">
            <Badge variant="suspicious" size="md" dot>
              Responsible Threat Reporting
            </Badge>
            <h2
              id="fraud-reporting-heading"
              className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
            >
              Evidence-based fraud reporting—never unverified public accusations
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#EAF0F8]/70">
              Scammers frequently impersonate legitimate companies. OfferTrust
              separates impersonation indicators from real employers and enforces
              a strict human-reviewed lifecycle before any advisory is published.
            </p>

            <div className="mt-6 space-y-3 rounded-2xl border border-[#F36B72]/25 bg-[#F36B72]/[0.05] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#EAF0F8]">
                <ShieldAlertIcon size={17} className="text-[#F36B72]" />
                <span>No Automatic Public Accusations</span>
              </div>
              <p className="text-xs leading-relaxed text-[#EAF0F8]/70">
                Every report remains confidential during triage. Verified alerts
                highlight the fraudulent domain or tactic (e.g., fake check
                reimbursement) rather than defaming impersonated brands.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/fraud-reports/new"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#F36B72]/50 bg-[#F36B72]/15 px-5 text-sm font-semibold text-[#F36B72] shadow-[0_0_20px_rgba(243,107,114,0.16)] transition-all hover:border-[#F36B72] hover:bg-[#F36B72]/25"
              >
                <FlagIcon size={16} />
                <span>Submit Evidence Report</span>
                <ArrowRightIcon size={15} />
              </Link>
              <Link
                href="/fraud-reports"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#19283C] bg-[#101B2D] px-5 text-sm font-medium text-[#EAF0F8]/85 transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5]"
              >
                <span>View Threat Advisories</span>
              </Link>
            </div>
          </div>

          {/* Right Review Lifecycle */}
          <div className="space-y-4 lg:col-span-7">
            {LIFECYCLE_STAGES.map((stage) => (
              <Card key={stage.step} hover padding="md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#19283C] bg-[#080D18] font-mono text-xs font-bold text-[#18D5E5]">
                      {stage.step}
                    </span>
                    <h3 className="text-lg font-semibold text-[#EAF0F8]">
                      {stage.title}
                    </h3>
                  </div>
                  <Badge variant={stage.variant} size="sm" dot>
                    {stage.badge}
                  </Badge>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#EAF0F8]/70 sm:pl-13">
                  {stage.description}
                </p>
              </Card>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#19283C] bg-[#101B2D]/60 px-5 py-3.5 text-xs text-[#EAF0F8]/70">
              <span className="inline-flex items-center gap-2">
                <UserCheckIcon size={15} className="text-[#32D583]" />
                <span>Dual-reviewer sign-off required for published threat advisories</span>
              </span>
              <span className="inline-flex items-center gap-2 font-mono text-[11px] text-[#18D5E5]">
                <ShieldCheckIcon size={14} />
                AUDIT LOGGED
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
