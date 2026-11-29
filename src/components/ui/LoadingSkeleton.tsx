import * as React from "react";
import { cn } from "@/lib/utils";

export type SkeletonVariant = "text" | "card" | "table-row" | "avatar" | "chart";

export interface LoadingSkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant;
  lines?: number;
  count?: number;
}

export const LoadingSkeleton = React.forwardRef<HTMLDivElement, LoadingSkeletonProps>(
  ({ variant = "text", lines = 3, count = 1, className, ...props }, ref) => {
    const items = Array.from({ length: Math.max(1, count) });

    if (variant === "avatar") {
      return (
        <div
          ref={ref}
          role="status"
          aria-label="Loading profile"
          className={cn("flex items-center gap-3", className)}
          {...props}
        >
          <div className="h-10 w-10 rounded-full shimmer-surface border border-offwhite/10 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-32 rounded-md shimmer-surface" />
            <div className="h-3 w-20 rounded-md shimmer-surface" />
          </div>
        </div>
      );
    }

    if (variant === "card") {
      return (
        <div
          ref={ref}
          role="status"
          aria-label="Loading card"
          className={cn("grid gap-4", className)}
          {...props}
        >
          {items.map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-offwhite/10 bg-navy/70 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-40 rounded-md shimmer-surface" />
                <div className="h-6 w-20 rounded-full shimmer-surface" />
              </div>
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded-md shimmer-surface" />
                <div className="h-3.5 w-5/6 rounded-md shimmer-surface" />
                <div className="h-3.5 w-2/3 rounded-md shimmer-surface" />
              </div>
              <div className="pt-2 flex gap-2">
                <div className="h-8 w-24 rounded-lg shimmer-surface" />
                <div className="h-8 w-24 rounded-lg shimmer-surface" />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (variant === "table-row") {
      return (
        <div
          ref={ref}
          role="status"
          aria-label="Loading table rows"
          className={cn("space-y-2.5", className)}
          {...props}
        >
          {items.map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 items-center gap-4 rounded-xl border border-offwhite/8 bg-navy/55 px-4 py-3.5"
            >
              <div className="col-span-4 h-4 rounded shimmer-surface" />
              <div className="col-span-3 h-4 rounded shimmer-surface" />
              <div className="col-span-3 h-5 w-20 rounded-full shimmer-surface" />
              <div className="col-span-2 h-4 rounded shimmer-surface" />
            </div>
          ))}
        </div>
      );
    }

    if (variant === "chart") {
      return (
        <div
          ref={ref}
          role="status"
          aria-label="Loading chart"
          className={cn(
            "rounded-2xl border border-offwhite/10 bg-navy/70 p-6 space-y-4",
            className
          )}
          {...props}
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-36 rounded shimmer-surface" />
            <div className="h-4 w-20 rounded shimmer-surface" />
          </div>
          <div className="flex items-end gap-3 h-44 pt-4">
            {[42, 74, 58, 92, 65, 84, 50, 76].map((pct, i) => (
              <div
                key={i}
                style={{ height: `${pct}%` }}
                className="flex-1 rounded-t-md shimmer-surface"
              />
            ))}
          </div>
        </div>
      );
    }

    return (
      <div
        ref={ref}
        role="status"
        aria-label="Loading content"
        className={cn("space-y-2.5", className)}
        {...props}
      >
        {Array.from({ length: Math.max(1, lines) }).map((_, idx) => (
          <div
            key={idx}
            className={cn(
              "h-3.5 rounded-md shimmer-surface",
              idx === lines - 1 && lines > 1 ? "w-3/4" : "w-full"
            )}
          />
        ))}
      </div>
    );
  }
);

LoadingSkeleton.displayName = "LoadingSkeleton";
