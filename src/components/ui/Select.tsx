"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options?: SelectOption[];
  placeholder?: string;
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      helperText,
      options,
      placeholder,
      children,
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
    const selectId = id ?? generatedId;
    const errorId = `${selectId}-error`;
    const helperId = `${selectId}-helper`;

    const describedBy =
      [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(" ") ||
      undefined;

    return (
      <div className={cn("w-full space-y-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-medium uppercase tracking-wider text-offwhite/75"
          >
            {label}
            {required && <span className="ml-1 text-coral">*</span>}
          </label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={cn(
              "w-full h-10 appearance-none rounded-lg bg-navy/90 pl-3.5 pr-10 text-sm text-offwhite",
              "border transition-all duration-150 cursor-pointer",
              "focus:outline-none focus:ring-2 focus:ring-cyan/40 focus:border-cyan",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              error
                ? "border-coral/70 focus:border-coral focus:ring-coral/35"
                : "border-offwhite/14 hover:border-offwhite/28",
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled className="bg-navy text-offwhite/50">
                {placeholder}
              </option>
            )}
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="bg-navy text-offwhite"
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>

          <svg
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-offwhite/55"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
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

Select.displayName = "Select";
