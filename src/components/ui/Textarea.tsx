"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      error,
      helperText,
      className,
      containerClassName,
      id,
      disabled,
      required,
      rows = 4,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;
    const errorId = `${textareaId}-error`;
    const helperId = `${textareaId}-helper`;

    const describedBy =
      [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(" ") ||
      undefined;

    return (
      <div className={cn("w-full space-y-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-medium uppercase tracking-wider text-offwhite/75"
          >
            {label}
            {required && <span className="ml-1 text-coral">*</span>}
          </label>
        )}

        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full rounded-lg bg-navy/85 px-3.5 py-2.5 text-sm text-offwhite placeholder:text-offwhite/35",
            "border transition-all duration-150 resize-y min-h-[96px]",
            "focus:outline-none focus:ring-2 focus:ring-cyan/40 focus:border-cyan",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            error
              ? "border-coral/70 focus:border-coral focus:ring-coral/35"
              : "border-offwhite/14 hover:border-offwhite/28",
            className
          )}
          {...props}
        />

        {error && (
          <p id={errorId} role="alert" className="text-xs text-coral">
            {error}
          </p>
        )}
        {!error && helperText && (
          <p id={helperId} className="text-xs text-offwhite/50">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
