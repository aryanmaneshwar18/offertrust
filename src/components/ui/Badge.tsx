import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "verified" | "pending" | "suspicious" | "active" | "neutral";
export type BadgeSize = "sm" | "md";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  pulse?: boolean;
}

const variantClasses: Record<BadgeVariant, string> = {
  verified: "bg-emerald/12 text-emerald border-emerald/30",
  pending: "bg-amber/12 text-amber border-amber/30",
  suspicious: "bg-coral/12 text-coral border-coral/35",
  active: "bg-cyan/12 text-cyan border-cyan/35",
  neutral: "bg-slate/80 text-offwhite/80 border-offwhite/14",
};

const dotClasses: Record<BadgeVariant, string> = {
  verified: "bg-emerald",
  pending: "bg-amber",
  suspicious: "bg-coral",
  active: "bg-cyan",
  neutral: "bg-offwhite/60",
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-[11px] gap-1.5",
  md: "px-2.5 py-1 text-xs gap-2",
};

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      children,
      className,
      variant = "neutral",
      size = "md",
      dot = false,
      pulse = false,
      ...props
    },
    ref
  ) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center rounded-full border font-medium tracking-wide leading-none whitespace-nowrap",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span className="relative flex h-2 w-2 shrink-0 items-center justify-center" aria-hidden="true">
            {pulse && (
              <span
                className={cn(
                  "absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping",
                  dotClasses[variant]
                )}
              />
            )}
            <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", dotClasses[variant])} />
          </span>
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";
