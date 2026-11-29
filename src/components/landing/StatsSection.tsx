"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Badge, Card } from "@/components/ui";
import {
  BuildingIcon,
  FileCheckIcon,
  ShieldAlertIcon,
  UsersIcon,
  type IconProps,
} from "@/components/layout/Icons";

interface StatMetric {
  id: string;
  label: string;
  target: number;
  suffix?: string;
  subtext: string;
  accent: "cyan" | "emerald" | "amber" | "coral";
  iconColor: string;
  iconBg: string;
  icon: React.ComponentType<IconProps>;
}

const DEMO_METRICS: StatMetric[] = [
  {
    id: "documents",
    label: "Documents Analyzed",
    target: 12847,
    subtext: "Offer letters & contracts fingerprinted",
    accent: "cyan",
    iconColor: "text-[#18D5E5]",
    iconBg: "bg-[#18D5E5]/12 border-[#18D5E5]/30",
    icon: FileCheckIcon,
  },
  {
    id: "companies",
    label: "Companies Verified",
    target: 2340,
    subtext: "DNS, domain & recruiter registries",
    accent: "emerald",
    iconColor: "text-[#32D583]",
    iconBg: "bg-[#32D583]/12 border-[#32D583]/30",
    icon: BuildingIcon,
  },
  {
    id: "reports",
    label: "Reports Filed",
    target: 891,
    subtext: "Evidence-backed community intelligence",
    accent: "amber",
    iconColor: "text-[#F5B942]",
    iconBg: "bg-[#F5B942]/12 border-[#F5B942]/30",
    icon: ShieldAlertIcon,
  },
  {
    id: "professionals",
    label: "Active Professionals",
    target: 45200,
    suffix: "+",
    subtext: "Candidates, HR & trust reviewers",
    accent: "cyan",
    iconColor: "text-[#18D5E5]",
    iconBg: "bg-[#18D5E5]/12 border-[#18D5E5]/30",
    icon: UsersIcon,
  },
];

function AnimatedCounter({
  target,
  suffix = "",
  active,
  reducedMotion,
}: {
  target: number;
  suffix?: string;
  active: boolean;
  reducedMotion: boolean;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!active || reducedMotion) return;

    let rafId = 0;
    const duration = 1250;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [active, reducedMotion, target]);

  const shown = reducedMotion ? target : displayValue;

  return (
    <span className="font-mono text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl">
      {shown.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

export function StatsSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { once: true, amount: 0.25 });
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      ref={sectionRef}
      aria-labelledby="demo-metrics-heading"
      className="relative border-y border-[#19283C] bg-[#080D18] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <Badge variant="neutral" size="sm" dot>
                Platform Demo Metrics
              </Badge>
              <span className="font-mono text-xs text-[#EAF0F8]/50">
                SIMULATED NETWORK TELEMETRY
              </span>
            </div>
            <h2
              id="demo-metrics-heading"
              className="mt-2 text-lg font-semibold text-[#EAF0F8] sm:text-xl"
            >
              Benchmark scale across the OfferTrust intelligence graph
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#EAF0F8]/55">
            Representative platform demo figures illustrating document checks,
            verified employers, and moderated threat intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DEMO_METRICS.map((metric, idx) => {
            const Icon = metric.icon;
            return (
              <motion.div
                key={metric.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={
                  inView || prefersReducedMotion
                    ? { opacity: 1, y: 0 }
                    : undefined
                }
                transition={{ duration: 0.4, delay: idx * 0.08 }}
              >
                <Card accent={metric.accent} hover padding="md" className="h-full">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${metric.iconBg} ${metric.iconColor}`}
                    >
                      <Icon size={20} />
                    </span>
                    <span className="rounded bg-[#19283C]/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#EAF0F8]/55">
                      Demo
                    </span>
                  </div>

                  <div className="mt-4">
                    <AnimatedCounter
                      target={metric.target}
                      suffix={metric.suffix}
                      active={inView}
                      reducedMotion={prefersReducedMotion}
                    />
                    <p className="mt-1 text-sm font-semibold text-[#EAF0F8]">
                      {metric.label}
                    </p>
                    <p className="mt-1 text-xs text-[#EAF0F8]/60">
                      {metric.subtext}
                    </p>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
