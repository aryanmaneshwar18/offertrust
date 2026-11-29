import * as React from "react";
import { cn } from "@/lib/utils";

export type TimelineDotColor = "cyan" | "emerald" | "amber" | "coral" | "neutral";

export interface TimelineItem {
  id: string;
  title: string;
  description?: React.ReactNode;
  timestamp: string;
  color?: TimelineDotColor;
  meta?: React.ReactNode;
}

export interface TimelineProps extends React.HTMLAttributes<HTMLOListElement> {
  items: TimelineItem[];
}

const dotColorClasses: Record<TimelineDotColor, string> = {
  cyan: "bg-cyan shadow-[0_0_12px_rgba(24,213,229,0.55)] ring-cyan/25",
  emerald: "bg-emerald shadow-[0_0_12px_rgba(50,213,131,0.5)] ring-emerald/25",
  amber: "bg-amber shadow-[0_0_12px_rgba(245,185,66,0.5)] ring-amber/25",
  coral: "bg-coral shadow-[0_0_12px_rgba(243,107,114,0.55)] ring-coral/25",
  neutral: "bg-offwhite/55 ring-offwhite/15",
};

export const Timeline = React.forwardRef<HTMLOListElement, TimelineProps>(
  ({ items, className, ...props }, ref) => {
    return (
      <ol ref={ref} className={cn("relative space-y-6 pl-6", className)} {...props}>
        <span
          aria-hidden="true"
          className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-cyan/40 via-offwhite/15 to-transparent"
        />

        {items.map((item) => {
          const color = item.color ?? "cyan";
          return (
            <li key={item.id} className="relative">
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -left-6 top-1.5 h-3 w-3 rounded-full ring-4",
                  dotColorClasses[color]
                )}
              />

              <div className="rounded-xl border border-offwhite/10 bg-navy/65 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-offwhite">{item.title}</h4>
                  <time className="text-xs font-mono text-offwhite/50">{item.timestamp}</time>
                </div>

                {item.description && (
                  <div className="mt-1.5 text-sm text-offwhite/70 leading-relaxed">
                    {item.description}
                  </div>
                )}

                {item.meta && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-offwhite/55">
                    {item.meta}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }
);

Timeline.displayName = "Timeline";
