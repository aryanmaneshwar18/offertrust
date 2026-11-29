"use client";

import * as React from "react";
import { ChevronDownIcon } from "@/components/layout/Icons";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import type { Finding } from "@/lib/verification/types";

export interface FindingCardProps {
  finding: Finding;
  defaultExpanded?: boolean;
  className?: string;
}

const SEVERITY_MAP: Record<
  Finding["severity"],
  { variant: BadgeVariant; label: string; borderClass: string }
> = {
  critical: {
    variant: "suspicious",
    label: "Critical",
    borderClass: "border-coral/40 bg-coral/[0.04]",
  },
  high: {
    variant: "suspicious",
    label: "High",
    borderClass: "border-coral/30 bg-coral/[0.03]",
  },
  medium: {
    variant: "pending",
    label: "Medium",
    borderClass: "border-amber/30 bg-amber/[0.03]",
  },
  low: {
    variant: "active",
    label: "Low",
    borderClass: "border-cyan/25 bg-cyan/[0.02]",
  },
  info: {
    variant: "verified",
    label: "Passed / Info",
    borderClass: "border-emerald/25 bg-emerald/[0.02]",
  },
};

export function FindingCard({
  finding,
  defaultExpanded = false,
  className,
}: FindingCardProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);
  const sev = SEVERITY_MAP[finding.severity] ?? SEVERITY_MAP.info;
  const isDemoMode =
    Boolean(finding.source?.includes("Demo Mode")) ||
    finding.description.includes("Rule-based Analysis (Demo Mode)");

  return (
    <div
      className={cn(
        "rounded-xl border transition-colors",
        sev.borderClass,
        className
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded-xl cursor-pointer"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={sev.variant} size="sm" dot>
              {sev.label}
            </Badge>
            <span className="rounded-md border border-offwhite/12 bg-slate/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-offwhite/70">
              {finding.category}
            </span>
            {isDemoMode && (
              <span className="rounded-md border border-cyan/25 bg-cyan/10 px-2 py-0.5 font-mono text-[10px] text-cyan">
                Rule-based Analysis (Demo Mode)
              </span>
            )}
          </div>
          <h4 className="text-sm font-semibold text-offwhite">{finding.title}</h4>
        </div>

        <ChevronDownIcon
          size={18}
          className={cn(
            "shrink-0 text-offwhite/55 transition-transform duration-200",
            expanded && "rotate-180 text-cyan"
          )}
        />
      </button>

      {expanded && (
        <div className="border-t border-offwhite/10 px-4 py-3.5 space-y-3 text-sm">
          <p className="leading-relaxed text-offwhite/80">{finding.description}</p>

          {finding.evidence && (
            <div className="rounded-lg border border-offwhite/10 bg-obsidian/80 p-3">
              <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-offwhite/45">
                Extracted Evidence
              </p>
              <p className="break-words font-mono text-xs text-cyan/90">
                {finding.evidence}
              </p>
            </div>
          )}

          {finding.recommendation && (
            <div className="rounded-lg border border-cyan/20 bg-cyan/[0.06] px-3 py-2 text-xs text-offwhite/85">
              <span className="font-semibold text-cyan">Recommended Action: </span>
              {finding.recommendation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
