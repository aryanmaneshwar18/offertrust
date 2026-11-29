"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CheckCircleIcon,
  LoaderIcon,
  RadarIcon,
  XCircleIcon,
} from "@/components/layout/Icons";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/lib/utils";
import {
  PROCESSING_STAGES,
  type StageResult,
} from "@/lib/verification/types";

export interface ProcessingAnimationProps {
  isRunning: boolean;
  completedStages?: StageResult[];
  fileName?: string;
  error?: string | null;
  className?: string;
}

export function ProcessingAnimation({
  isRunning,
  completedStages,
  fileName,
  error,
  className,
}: ProcessingAnimationProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    if (!isRunning || completedStages?.length) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) =>
        prev < PROCESSING_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 260);

    return () => window.clearInterval(timer);
  }, [isRunning, completedStages]);

  const stageById = React.useMemo(() => {
    const map = new Map<string, StageResult>();
    if (completedStages) {
      for (const s of completedStages) {
        map.set(s.stage, s);
      }
    }
    return map;
  }, [completedStages]);

  const hasFinalResults = Boolean(completedStages && completedStages.length > 0);
  const completedCount = hasFinalResults
    ? completedStages!.filter((s) => s.status !== "failed").length
    : activeIndex;

  const progressPct = hasFinalResults
    ? 100
    : Math.min(95, Math.round(((activeIndex + 1) / PROCESSING_STAGES.length) * 100));

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-cyan/30 bg-navy/90 p-6 shadow-[0_12px_40px_rgba(4,8,16,0.65)]",
        className
      )}
    >
      {/* Subtle scanning glow line while running */}
      {isRunning && !hasFinalResults && !prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-cyan/12 to-transparent animate-[scan-line_3.5s_linear_infinite]"
        />
      )}

      <div className="relative z-10 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/35 bg-cyan/12 text-cyan">
              <RadarIcon
                size={20}
                className={cn(isRunning && !hasFinalResults && "animate-pulse")}
              />
            </span>
            <div>
              <h3 className="text-base font-semibold text-offwhite">
                {error
                  ? "Verification Pipeline Interrupted"
                  : hasFinalResults
                  ? "10-Stage Zero-Trust Verification Complete"
                  : "Executing 10-Stage Verification Pipeline"}
              </h3>
              <p className="text-xs text-offwhite/60">
                {fileName ? (
                  <>
                    Inspecting{" "}
                    <span className="font-mono text-cyan">{fileName}</span>
                  </>
                ) : (
                  "Cryptographic hashing, domain intelligence, and fraud heuristics"
                )}
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="font-mono text-xs font-semibold text-cyan">
              {completedCount}/{PROCESSING_STAGES.length} STAGES
            </span>
          </div>
        </div>

        <ProgressBar
          value={progressPct}
          color={error ? "coral" : hasFinalResults ? "emerald" : "cyan"}
          size="md"
          showValue
          label={
            error
              ? "Pipeline halted"
              : hasFinalResults
              ? "All verification stages sealed"
              : PROCESSING_STAGES[activeIndex]?.label
          }
        />

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm text-coral"
          >
            {error}
          </div>
        )}

        {/* 10-Stage Checklist Grid */}
        <ol className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {PROCESSING_STAGES.map((stage, idx) => {
            const finalStage = stageById.get(stage.id);
            let state: "done" | "active" | "pending" | "failed" | "skipped" =
              "pending";

            if (finalStage) {
              if (finalStage.status === "failed") state = "failed";
              else if (finalStage.status === "skipped") state = "skipped";
              else state = "done";
            } else if (isRunning) {
              if (idx < activeIndex) state = "done";
              else if (idx === activeIndex) state = "active";
            } else if (error && idx === activeIndex) {
              state = "failed";
            }

            return (
              <motion.li
                key={stage.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: prefersReducedMotion ? 0 : idx * 0.03 }}
                className={cn(
                  "flex items-start gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                  state === "done" && "border-emerald/25 bg-emerald/[0.05]",
                  state === "active" &&
                    "border-cyan/45 bg-cyan/[0.08] shadow-[0_0_16px_rgba(24,213,229,0.12)]",
                  state === "skipped" && "border-amber/25 bg-amber/[0.04]",
                  state === "failed" && "border-coral/35 bg-coral/[0.08]",
                  state === "pending" && "border-offwhite/8 bg-obsidian/55 opacity-65"
                )}
              >
                <span className="mt-0.5 shrink-0">
                  {state === "done" && (
                    <CheckCircleIcon size={17} className="text-emerald" />
                  )}
                  {state === "active" && (
                    <LoaderIcon size={17} className="animate-spin text-cyan" />
                  )}
                  {state === "failed" && (
                    <XCircleIcon size={17} className="text-coral" />
                  )}
                  {state === "skipped" && (
                    <span className="inline-flex h-[17px] w-[17px] items-center justify-center rounded-full border border-amber/50 font-mono text-[10px] text-amber">
                      –
                    </span>
                  )}
                  {state === "pending" && (
                    <span className="inline-flex h-[17px] w-[17px] items-center justify-center rounded-full border border-offwhite/25 font-mono text-[10px] text-offwhite/50">
                      {stage.step}
                    </span>
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-offwhite">
                      {stage.step}. {stage.label}
                    </p>
                    {finalStage && (
                      <span className="shrink-0 font-mono text-[10px] text-offwhite/50">
                        {finalStage.durationMs}ms
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-offwhite/55">
                    {finalStage?.details ?? stage.description}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
