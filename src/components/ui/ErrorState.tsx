"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
}

export const ErrorState = React.forwardRef<HTMLDivElement, ErrorStateProps>(
  (
    {
      title = "Verification stream interrupted",
      description = "We could not load this intelligence record. Check your connection and try again.",
      onRetry,
      retryLabel = "Retry request",
      retrying = false,
      className,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        role="alert"
        className={cn(
          "rounded-2xl border border-coral/35 bg-navy/80 px-6 py-10 text-center flex flex-col items-center justify-center",
          "shadow-[0_0_28px_rgba(243,107,114,0.12)]",
          className
        )}
        {...props}
      >
        <div
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-coral/15 border border-coral/35 text-coral"
          aria-hidden="true"
        >
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>

        <h3 className="text-base font-semibold text-offwhite">{title}</h3>
        <p className="mt-1.5 max-w-md text-sm text-offwhite/65 leading-relaxed">{description}</p>

        {onRetry && (
          <div className="mt-5">
            <Button
              variant="danger"
              size="sm"
              loading={retrying}
              onClick={onRetry}
              icon={
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              }
            >
              {retryLabel}
            </Button>
          </div>
        )}
      </div>
    );
  }
);

ErrorState.displayName = "ErrorState";
