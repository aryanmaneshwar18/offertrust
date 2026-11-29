"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      icon,
      rightElement,
      className,
      containerClassName,
      id,
      disabled,
      required,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    const describedBy =
      [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(" ") ||
      undefined;

    return (
      <div className={cn("w-full space-y-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium uppercase tracking-wider text-offwhite/75"
          >
            {label}
            {required && <span className="ml-1 text-coral">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {icon && (
            <span
              className="pointer-events-none absolute left-3.5 flex items-center text-offwhite/45"
              aria-hidden="true"
            >
              {icon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={cn(
              "w-full h-10 rounded-lg bg-navy/85 text-sm text-offwhite placeholder:text-offwhite/35",
              "border transition-all duration-150",
              "focus:outline-none focus:ring-2 focus:ring-cyan/40 focus:border-cyan",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              error
                ? "border-coral/70 focus:border-coral focus:ring-coral/35"
                : "border-offwhite/14 hover:border-offwhite/28",
              icon ? "pl-10" : "pl-3.5",
              rightElement ? "pr-10" : "pr-3.5",
              className
            )}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-3 flex items-center">{rightElement}</div>
          )}
        </div>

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

Input.displayName = "Input";
