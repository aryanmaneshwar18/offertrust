import * as React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ icon, title, description, action, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "glass rounded-2xl border border-offwhite/10 px-6 py-12 text-center flex flex-col items-center justify-center",
          className
        )}
        {...props}
      >
        <div
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate/80 border border-cyan/25 text-cyan shadow-[0_0_20px_rgba(24,213,229,0.14)]"
          aria-hidden="true"
        >
          {icon ?? (
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 3l7.5 3.5v5.5c0 4.6-3.1 8.8-7.5 10-4.4-1.2-7.5-5.4-7.5-10V6.5L12 3z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12h5" />
            </svg>
          )}
        </div>

        <h3 className="text-base font-semibold text-offwhite">{title}</h3>
        {description && (
          <p className="mt-1.5 max-w-md text-sm text-offwhite/60 leading-relaxed">{description}</p>
        )}
        {action && <div className="mt-5">{action}</div>}
      </div>
    );
  }
);

EmptyState.displayName = "EmptyState";
