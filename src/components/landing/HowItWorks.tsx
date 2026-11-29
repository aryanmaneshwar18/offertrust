"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  FileCheckIcon,
  ScanIcon,
  UploadIcon,
  type IconProps,
} from "@/components/layout/Icons";

interface StepItem {
  step: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  accent: "cyan" | "amber" | "emerald";
  badgeVariant: "active" | "pending" | "verified";
  icon: React.ComponentType<IconProps>;
}

const STEPS: StepItem[] = [
  {
    step: "01",
    title: "Upload",
    subtitle: "Private Document Intake",
    description:
      "Submit your offer letter PDF, DOCX, or recruiter email headers inside an encrypted session. A SHA-256 fingerprint is computed immediately without exposing personal details.",
    highlights: [
      "Client-validated file & hash intake",
      "Optional manual company & domain fields",
      "Zero public exposure by default",
    ],
    accent: "cyan",
    badgeVariant: "active",
    icon: UploadIcon,
  },
  {
    step: "02",
    title: "Analyze",
    subtitle: "10-Stage Forensic Pipeline",
    description:
      "OfferTrust cross-checks extracted entities against verified company registries, SPF/DKIM/DMARC sender domains, duplicate scam templates, and internal consistency signals.",
    highlights: [
      "Domain & recruiter authorization check",
      "Duplicate hash & template matching",
      "Deterministic risk scoring & evidence",
    ],
    accent: "amber",
    badgeVariant: "pending",
    icon: ScanIcon,
  },
  {
    step: "03",
    title: "Review",
    subtitle: "Explainable Trust Report",
    description:
      "Inspect a human-readable verification report with transparent evidence breakdowns, recruiter confirmation status, and clear guidance on next steps before you sign.",
    highlights: [
      "Weighted trust score (0–100)",
      "Signal-by-signal evidence trail",
      "One-click export or escalation",
    ],
    accent: "emerald",
    badgeVariant: "verified",
    icon: FileCheckIcon,
  },
];

export function HowItWorks() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative scroll-mt-20 bg-[#080D18] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="active" size="md" dot>
            How OfferTrust Works
          </Badge>
          <h2
            id="how-it-works-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
          >
            Three steps from uncertainty to cryptographic clarity
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#EAF0F8]/70">
            Designed for candidates, talent teams, and security reviewers to verify
            employment documents without guesswork.
          </p>
        </div>

        {/* Connected Flow */}
        <div className="relative mt-14">
          {/* Desktop connector line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-16 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-[#18D5E5]/50 via-[#F5B942]/50 to-[#32D583]/50 lg:block"
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={
                    prefersReducedMotion ? undefined : { opacity: 1, y: 0 }
                  }
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.12 }}
                  className="relative"
                >
                  <Card accent={item.accent} hover padding="lg" className="h-full">
                    <div className="flex items-center justify-between">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#19283C] bg-[#080D18] text-[#18D5E5] shadow-[0_0_20px_rgba(24,213,229,0.14)]">
                        <Icon size={22} />
                      </span>
                      <Badge variant={item.badgeVariant} size="sm">
                        STEP {item.step}
                      </Badge>
                    </div>

                    <div className="mt-6">
                      <p className="font-mono text-xs uppercase tracking-widest text-[#EAF0F8]/50">
                        {item.subtitle}
                      </p>
                      <h3 className="mt-1.5 text-2xl font-bold text-[#EAF0F8]">
                        {item.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#EAF0F8]/70">
                        {item.description}
                      </p>
                    </div>

                    <ul className="mt-6 space-y-2 border-t border-[#19283C] pt-4">
                      {item.highlights.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-center gap-2 text-xs text-[#EAF0F8]/75"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#18D5E5]" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/verify"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18D5E5] px-5 text-sm font-semibold text-[#080D18] shadow-[0_0_20px_rgba(24,213,229,0.28)] transition-all hover:bg-[#18D5E5]/90"
          >
            <span>Start Free Verification</span>
            <ArrowRightIcon size={16} />
          </Link>
          <Link
            href="/how-it-works"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#19283C] bg-[#101B2D] px-5 text-sm font-medium text-[#EAF0F8]/85 transition-colors hover:border-[#18D5E5]/50 hover:text-[#18D5E5]"
          >
            <span>Read Full Technical Walkthrough</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
