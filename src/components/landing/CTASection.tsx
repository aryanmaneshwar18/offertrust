"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Badge } from "@/components/ui";
import {
  ArrowRightIcon,
  LayoutDashboardIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";

export function CTASection() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      aria-labelledby="final-cta-heading"
      className="relative overflow-hidden border-t border-[#19283C] bg-[#080D18] py-20 sm:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(24,213,229,0.14)_0%,transparent_65%)]"
      />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.45 }}
          className="rounded-3xl border border-[#18D5E5]/30 bg-gradient-to-br from-[#101B2D]/95 via-[#0B1322] to-[#101B2D]/90 p-8 text-center shadow-[0_24px_64px_rgba(3,6,14,0.65),0_0_40px_rgba(24,213,229,0.08)] sm:p-12 lg:p-14"
        >
          <div className="flex justify-center">
            <Badge variant="active" size="md" dot pulse>
              Ready to Verify
            </Badge>
          </div>

          <h2
            id="final-cta-heading"
            className="mx-auto mt-5 max-w-2xl text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
          >
            Verify your next offer before you sign—or protect your employer brand
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#EAF0F8]/70">
            Create an encrypted workspace account to track offer checks, manage
            consent preferences, or register authorized corporate recruiters.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#18D5E5]/80 bg-[#18D5E5] px-6 text-base font-semibold text-[#080D18] shadow-[0_0_24px_rgba(24,213,229,0.32)] transition-all hover:-translate-y-0.5 hover:bg-[#18D5E5]/90 sm:w-auto"
            >
              <ShieldCheckIcon size={18} />
              <span>Create Free Account</span>
              <ArrowRightIcon size={16} />
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#19283C] bg-[#080D18]/80 px-6 text-base font-medium text-[#EAF0F8] transition-all hover:-translate-y-0.5 hover:border-[#18D5E5]/50 hover:text-[#18D5E5] sm:w-auto"
            >
              <LayoutDashboardIcon size={18} className="text-[#18D5E5]" />
              <span>Open Workspace Dashboard</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
