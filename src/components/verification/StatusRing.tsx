"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangleIcon,
  HelpCircleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import { cn } from "@/lib/utils";
import type { RiskLevel, VerificationStatus } from "@/lib/verification/types";

export interface StatusRingProps {
  status: VerificationStatus;
  riskScore?: number | null;
  riskLevel?: RiskLevel | null;
  size?: number;
  className?: string;
}

const STATUS_CONFIG: Record<
  VerificationStatus,
  {
    label: string;
    stroke: string;
    textClass: string;
    glowClass: string;
    bgClass: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  verified: {
    label: "Verified Authentic",
    stroke: "#32D583",
    textClass: "text-emerald",
    glowClass: "drop-shadow-[0_0_16px_rgba(50,213,131,0.35)]",
    bgClass: "bg-emerald/10 border-emerald/30",
    Icon: ShieldCheckIcon,
  },
  needs_review: {
    label: "Needs Review",
    stroke: "#F5B942",
    textClass: "text-amber",
    glowClass: "drop-shadow-[0_0_16px_rgba(245,185,66,0.35)]",
    bgClass: "bg-amber/10 border-amber/30",
    Icon: AlertTriangleIcon,
  },
  unable_to_verify: {
    label: "Unable to Verify",
    stroke: "#18D5E5",
    textClass: "text-cyan",
    glowClass: "drop-shadow-[0_0_16px_rgba(24,213,229,0.3)]",
    bgClass: "bg-cyan/10 border-cyan/30",
    Icon: HelpCircleIcon,
  },
  suspicious: {
    label: "Suspicious / High Risk",
    stroke: "#F36B72",
    textClass: "text-coral",
    glowClass: "drop-shadow-[0_0_18px_rgba(243,107,114,0.4)]",
    bgClass: "bg-coral/10 border-coral/35",
    Icon: ShieldAlertIcon,
  },
};

export function StatusRing({
  status,
  riskScore,
  riskLevel,
  size = 164,
  className,
}: StatusRingProps) {
  const prefersReducedMotion = useReducedMotion();
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.unable_to_verify;
  const { Icon } = cfg;

  // Normalize riskScore (supports 0..1 from DB or 0..100)
  const normalizedRiskPct =
    typeof riskScore === "number" && Number.isFinite(riskScore)
      ? Math.max(
          0,
          Math.min(100, riskScore <= 1 ? Math.round(riskScore * 100) : Math.round(riskScore))
        )
      : status === "verified"
      ? 8
      : status === "suspicious"
      ? 88
      : 45;

  // Ring fill represents Risk Score when suspicious/review, or Trust Confidence when verified
  const ringPercentage =
    status === "verified" ? Math.max(82, 100 - normalizedRiskPct) : normalizedRiskPct;

  const strokeWidth = 10;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (ringPercentage / 100) * circumference;

  return (
    <div
      className={cn("inline-flex flex-col items-center gap-3", className)}
      role="region"
      aria-label={`Verification verdict: ${cfg.label}, Risk score ${normalizedRiskPct} out of 100`}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className={cn("-rotate-90", cfg.glowClass)}
          aria-hidden="true"
        >
          {/* Track ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(234, 240, 248, 0.1)"
            strokeWidth={strokeWidth}
          />
          {/* Animated progress ring */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={cfg.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={
              prefersReducedMotion
                ? { strokeDashoffset: targetOffset }
                : { strokeDashoffset: circumference }
            }
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        {/* Center readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <Icon size={24} className={cn("mb-1", cfg.textClass)} />
          <span className={cn("font-mono text-2xl font-bold leading-none", cfg.textClass)}>
            {normalizedRiskPct}
            <span className="text-xs font-normal text-offwhite/50">/100</span>
          </span>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-widest text-offwhite/55">
            Risk Score
          </span>
        </div>
      </div>

      <div
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
          cfg.bgClass,
          cfg.textClass
        )}
      >
        <span>{cfg.label}</span>
        {riskLevel && (
          <span className="font-mono text-[10px] uppercase opacity-80">
            · {riskLevel}
          </span>
        )}
      </div>
    </div>
  );
}
