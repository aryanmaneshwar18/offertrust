"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Badge, StatusIndicator } from "@/components/ui";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  FingerprintIcon,
  GlobeIcon,
  LockIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";

const TrustSphere = dynamic(() => import("./TrustSphere"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-label="Loading 3D Trust Sphere"
      className="relative flex h-[380px] w-full items-center justify-center sm:h-[440px] lg:h-[500px]"
    >
      <div className="relative flex h-64 w-64 items-center justify-center rounded-full border border-[#18D5E5]/20 bg-[#101B2D]/60 shadow-[0_0_50px_rgba(24,213,229,0.12)] sm:h-80 sm:w-80">
        <div className="h-44 w-44 rounded-full border border-dashed border-[#18D5E5]/30 shimmer-surface opacity-60 sm:h-56 sm:w-56" />
        <span className="absolute font-mono text-xs uppercase tracking-widest text-[#18D5E5]/80">
          Initializing Mesh…
        </span>
      </div>
    </div>
  ),
});

export function HeroSection() {
  const prefersReducedMotion = useReducedMotion();

  const containerMotion = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
      };

  const visualMotion = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, scale: 0.96 },
        animate: { opacity: 1, scale: 1 },
        transition: { duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <section className="relative overflow-hidden gradient-mesh pt-28 pb-16 sm:pt-32 sm:pb-24 lg:pt-36 lg:pb-28">
      {/* Subtle architectural grid overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#080D18] to-transparent"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Copy & CTAs */}
          <motion.div {...containerMotion} className="lg:col-span-6">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Badge variant="active" dot pulse>
                Recruitment Trust Intelligence
              </Badge>
              <StatusIndicator
                color="emerald"
                size="sm"
                pulse={!prefersReducedMotion}
                label="Zero-Trust Verification Active"
              />
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-[#EAF0F8] sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              Every Offer Deserves to{" "}
              <span className="bg-gradient-to-r from-[#18D5E5] via-[#32D583] to-[#18D5E5] bg-clip-text text-transparent">
                Be Trusted.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#EAF0F8]/75 sm:text-lg">
              Verify recruitment offers. Identify suspicious documents. Make career
              decisions with confidence.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                href="/verify"
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-[#18D5E5]/80 bg-[#18D5E5] px-6 text-base font-semibold text-[#080D18] shadow-[0_0_24px_rgba(24,213,229,0.32)] transition-all hover:-translate-y-0.5 hover:bg-[#18D5E5]/90 hover:shadow-[0_0_32px_rgba(24,213,229,0.48)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080D18]"
              >
                <ShieldCheckIcon size={18} />
                <span>Verify an Offer</span>
                <ArrowRightIcon size={16} />
              </Link>

              <Link
                href="/trust-network"
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-[#18D5E5]/40 bg-[#101B2D]/60 px-6 text-base font-medium text-[#18D5E5] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-[#18D5E5]/80 hover:bg-[#18D5E5]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080D18]"
              >
                <GlobeIcon size={18} />
                <span>Explore the Trust Network</span>
              </Link>
            </div>

            {/* Trust assurance micro-strip */}
            <div className="mt-8 grid grid-cols-1 gap-3 border-t border-[#19283C] pt-6 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-xs text-[#EAF0F8]/70">
                <FingerprintIcon size={16} className="shrink-0 text-[#18D5E5]" />
                <span>SHA-256 Document Fingerprinting</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[#EAF0F8]/70">
                <LockIcon size={16} className="shrink-0 text-[#32D583]" />
                <span>Privacy-First Consent Controls</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[#EAF0F8]/70">
                <ShieldCheckIcon size={16} className="shrink-0 text-[#F5B942]" />
                <span>Explainable Risk Signals</span>
              </div>
            </div>
          </motion.div>

          {/* Right 3D TrustSphere */}
          <motion.div {...visualMotion} className="lg:col-span-6">
            <div className="relative rounded-3xl border border-[#19283C]/90 bg-[#101B2D]/40 p-3 shadow-[0_24px_64px_rgba(3,6,14,0.65)] backdrop-blur-xl sm:p-4">
              <div className="flex items-center justify-between border-b border-[#19283C]/80 px-3 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#32D583]" />
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#EAF0F8]/65">
                    Live Trust Graph Telemetry
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#18D5E5]">
                  40 NODES • DRAG TO ROTATE
                </span>
              </div>
              <TrustSphere />
            </div>
          </motion.div>
        </div>

        {/* Scroll-down indicator */}
        <div className="mt-12 flex justify-center lg:mt-16">
          <a
            href="#how-it-works"
            aria-label="Scroll to how OfferTrust works"
            className="group inline-flex flex-col items-center gap-1.5 rounded-full px-4 py-2 text-xs font-mono uppercase tracking-[0.2em] text-[#EAF0F8]/50 transition-colors hover:text-[#18D5E5]"
          >
            <span>Scroll to Inspect</span>
            <ChevronDownIcon
              size={16}
              className={
                prefersReducedMotion
                  ? "text-[#18D5E5]"
                  : "text-[#18D5E5] transition-transform duration-300 group-hover:translate-y-1 animate-bounce"
              }
            />
          </a>
        </div>
      </div>
    </section>
  );
}
