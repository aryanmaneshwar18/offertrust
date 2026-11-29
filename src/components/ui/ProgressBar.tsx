"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type ProgressColor = "cyan" | "emerald" | "amber" | "coral";

export interface ProgressBarProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number;
  max?: number;
  color?: ProgressColor;
  indeterminate?: boolean;
  label?: string;
  showValue?: boolean;
  size?: "sm" | "md" | "lg";
}

const fillClasses: Record<ProgressColor, string> = {
  cyan: "bg-cyan shadow-[0_0_12px_rgba(24,213,229,0.5)]",
  emerald: "bg-emerald shadow-[0_0_12px_rgba(50,213,131,0.45)]",
  amber: "bg-amber shadow-[0_0_12px_rgba(245,185,66,0.45)]",
  coral: "bg-coral shadow-[0_0_12px_rgba(243,107,114,0.5)]",
};

const heightClasses = {
  sm: "h-1.5",
  md: "h-2.5",
  lg: "h-3.5",
};

export const ProgressBar = React.forwardRef<HTMLDivElement, ProgressBarProps>(
  (
    {
      value = 0,
      max = 100,
      color = "cyan",
      indeterminate = false,
      label,
      showValue = false,
      size = "md",
      className,
      ...props
    },
    ref
  ) => {
    const prefersReducedMotion = useReducedMotion();
    const safeMax = max <= 0 ? 100 : max;
    const clampedPct = Math.max(0, Math.min(100, (value / safeMax) * 100));

    return (
      <div ref={ref} className={cn("w-full space-y-1.5", className)} {...props}>
        {(label || showValue) && (
          <div className="flex items-center justify-between text-xs">
            {label ? <span className="font-medium text-offwhite/80">{label}</span> : <span />}
            {showValue && !indeterminate && (
              <span className="font-mono text-offwhite/70">{Math.round(clampedPct)}%</span>
            )}
          </div>
        )}

        <div
          role="progressbar"
          aria-label={label ?? "Progress"}
          aria-valuemin={0}
          aria-valuemax={safeMax}
          aria-valuenow={indeterminate ? undefined : Math.round(value)}
          className={cn(
            "relative w-full overflow-hidden rounded-full bg-slate/80 border border-offwhite/10",
            heightClasses[size]
          )}
        >
          {indeterminate ? (
            prefersReducedMotion ? (
              <div className={cn("h-full w-1/2 rounded-full opacity-80", fillClasses[color])} />
            ) : (
              <motion.div
                className={cn("absolute inset-y-0 w-1/3 rounded-full", fillClasses[color])}
                animate={{ x: ["-100%", "320%"] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
              />
            )
          ) : (
            <motion.div
              className={cn("h-full rounded-full", fillClasses[color])}
              initial={prefersReducedMotion ? false : { width: 0 }}
              animate={{ width: `${clampedPct}%` }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
              }
            />
          )}
        </div>
      </div>
    );
  }
);

ProgressBar.displayName = "ProgressBar";
