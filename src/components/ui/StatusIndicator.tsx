"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type StatusColor = "cyan" | "emerald" | "amber" | "coral" | "neutral";
export type StatusSize = "sm" | "md" | "lg";

export interface StatusIndicatorProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: StatusColor;
  size?: StatusSize;
  pulse?: boolean;
  label?: string;
}

const colorMap: Record<StatusColor, { dot: string; ring: string; text: string }> = {
  cyan: { dot: "bg-cyan", ring: "bg-cyan/45", text: "text-cyan" },
  emerald: { dot: "bg-emerald", ring: "bg-emerald/45", text: "text-emerald" },
  amber: { dot: "bg-amber", ring: "bg-amber/45", text: "text-amber" },
  coral: { dot: "bg-coral", ring: "bg-coral/45", text: "text-coral" },
  neutral: { dot: "bg-offwhite/55", ring: "bg-offwhite/25", text: "text-offwhite/75" },
};

const sizeMap: Record<StatusSize, { wrapper: string; dot: string; text: string }> = {
  sm: { wrapper: "h-2 w-2", dot: "h-1.5 w-1.5", text: "text-xs" },
  md: { wrapper: "h-2.5 w-2.5", dot: "h-2 w-2", text: "text-xs" },
  lg: { wrapper: "h-3 w-3", dot: "h-2.5 w-2.5", text: "text-sm" },
};

export const StatusIndicator = React.forwardRef<HTMLSpanElement, StatusIndicatorProps>(
  ({ color = "cyan", size = "md", pulse = true, label, className, ...props }, ref) => {
    const prefersReducedMotion = useReducedMotion();
    const palette = colorMap[color];
    const dims = sizeMap[size];

    return (
      <span
        ref={ref}
        className={cn("inline-flex items-center gap-2", className)}
        role={label ? "status" : undefined}
        {...props}
      >
        <span
          className={cn("relative inline-flex shrink-0 items-center justify-center", dims.wrapper)}
          aria-hidden="true"
        >
          {pulse && !prefersReducedMotion && (
            <motion.span
              className={cn("absolute inset-0 rounded-full", palette.ring)}
              animate={{ scale: [1, 2.1, 1], opacity: [0.75, 0, 0.75] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
          <span className={cn("relative rounded-full", dims.dot, palette.dot)} />
        </span>
        {label && <span className={cn("font-medium", dims.text, palette.text)}>{label}</span>}
      </span>
    );
  }
);

StatusIndicator.displayName = "StatusIndicator";
