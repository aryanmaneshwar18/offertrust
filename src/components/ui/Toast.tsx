"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

export interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

const typeStyles: Record<
  ToastType,
  { border: string; badge: string; iconColor: string; bar: string }
> = {
  success: {
    border: "border-emerald/40",
    badge: "bg-emerald/15 text-emerald",
    iconColor: "text-emerald",
    bar: "bg-emerald",
  },
  error: {
    border: "border-coral/45",
    badge: "bg-coral/15 text-coral",
    iconColor: "text-coral",
    bar: "bg-coral",
  },
  warning: {
    border: "border-amber/40",
    badge: "bg-amber/15 text-amber",
    iconColor: "text-amber",
    bar: "bg-amber",
  },
  info: {
    border: "border-cyan/40",
    badge: "bg-cyan/15 text-cyan",
    iconColor: "text-cyan",
    bar: "bg-cyan",
  },
};

function ToastIcon({ type }: { type: ToastType }) {
  if (type === "success") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (type === "error") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    );
  }
  if (type === "warning") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01" />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-4m0-4h.01" />
    </svg>
  );
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const prefersReducedMotion = useReducedMotion();
  const styles = typeStyles[toast.type];

  return (
    <motion.div
      layout={!prefersReducedMotion}
      role={toast.type === "error" ? "alert" : "status"}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 24, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.96 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-xl glass border p-4",
        "shadow-[0_14px_38px_rgba(3,6,14,0.72)]",
        styles.border
      )}
    >
      <div className={cn("absolute inset-y-0 left-0 w-1", styles.bar)} aria-hidden="true" />

      <div className="flex items-start gap-3 pl-1">
        <span
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            styles.badge,
            styles.iconColor
          )}
          aria-hidden="true"
        >
          <ToastIcon type={toast.type} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-offwhite leading-snug">{toast.title}</p>
          {toast.description && (
            <p className="mt-1 text-xs text-offwhite/70 leading-relaxed">{toast.description}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="rounded-md p-1 text-offwhite/45 transition-colors hover:bg-slate/70 hover:text-offwhite focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </motion.div>
  );
}
