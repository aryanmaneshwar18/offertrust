"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  DatabaseIcon,
  EyeOffIcon,
  FingerprintIcon,
  KeyIcon,
  LockIcon,
  ShieldCheckIcon,
  type IconProps,
} from "@/components/layout/Icons";

interface SecurityPillar {
  title: string;
  tag: string;
  description: string;
  accent: "cyan" | "emerald" | "amber";
  icon: React.ComponentType<IconProps>;
}

const SECURITY_PILLARS: SecurityPillar[] = [
  {
    title: "End-to-End Encryption",
    tag: "TLS 1.3 + AES-256",
    description:
      "Offer documents and verification telemetry are encrypted in transit and at rest, isolating candidate submissions per session.",
    accent: "cyan",
    icon: LockIcon,
  },
  {
    title: "SHA-256 Fingerprinting",
    tag: "Cryptographic Digest",
    description:
      "Every uploaded PDF generates a deterministic SHA-256 fingerprint for tamper detection and duplicate scam matching.",
    accent: "emerald",
    icon: FingerprintIcon,
  },
  {
    title: "Privacy by Default",
    tag: "Zero Auto-Publishing",
    description:
      "Personal identifiers and compensation figures remain private unless you explicitly grant granular, revocable consent.",
    accent: "cyan",
    icon: EyeOffIcon,
  },
  {
    title: "Explainable Evidence",
    tag: "Deterministic Signals",
    description:
      "No opaque risk scores—every trust indicator maps to a concrete domain, header, metadata, or consistency check.",
    accent: "amber",
    icon: ShieldCheckIcon,
  },
  {
    title: "Role-Based Access Control",
    tag: "RBAC Least Privilege",
    description:
      "Strict separation across Candidate, HR/Recruiter, Organization, and Admin scopes enforced at middleware and API layers.",
    accent: "emerald",
    icon: KeyIcon,
  },
  {
    title: "Immutable Audit Trail",
    tag: "Tamper-Evident Logs",
    description:
      "Security-sensitive actions, verification decisions, and appeal resolutions are recorded in an append-only audit log.",
    accent: "cyan",
    icon: DatabaseIcon,
  },
];

export function SecuritySection() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      aria-labelledby="security-pillars-heading"
      className="relative border-t border-[#19283C] bg-[#0B1220] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <Badge variant="verified" size="md" dot>
              Zero-Trust Architecture
            </Badge>
            <h2
              id="security-pillars-heading"
              className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
            >
              Built like financial infrastructure for career trust
            </h2>
            <p className="mt-3 text-base text-[#EAF0F8]/70">
              Six foundational security guarantees protect candidate privacy,
              employer reputation, and forensic integrity.
            </p>
          </div>
          <Link
            href="/security"
            className="inline-flex h-10 items-center gap-2 self-start rounded-xl border border-[#19283C] bg-[#101B2D] px-4 text-sm font-medium text-[#18D5E5] transition-colors hover:border-[#18D5E5]/60 hover:bg-[#19283C] lg:self-auto"
          >
            <span>Inspect Security Architecture</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SECURITY_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={
                  prefersReducedMotion ? undefined : { opacity: 1, y: 0 }
                }
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
              >
                <Card accent={pillar.accent} hover padding="md" className="h-full">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#19283C] bg-[#080D18] text-[#18D5E5]">
                      <Icon size={19} />
                    </span>
                    <span className="rounded-md border border-[#19283C] bg-[#080D18]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#EAF0F8]/60">
                      {pillar.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#EAF0F8]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#EAF0F8]/70">
                    {pillar.description}
                  </p>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
