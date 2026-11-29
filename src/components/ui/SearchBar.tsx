"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SearchBarProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onDebouncedChange?: (value: string) => void;
  debounceMs?: number;
  loading?: boolean;
  onClear?: () => void;
  containerClassName?: string;
}

export const SearchBar = React.forwardRef<HTMLInputElement, SearchBarProps>(
  (
    {
      value,
      defaultValue = "",
      onChange,
      onDebouncedChange,
      debounceMs = 300,
      loading = false,
      onClear,
      placeholder = "Search companies, domains, or offer IDs...",
      className,
      containerClassName,
      ...props
    },
    ref
  ) => {
    const [internalValue, setInternalValue] = React.useState(defaultValue);
    const currentValue = value !== undefined ? value : internalValue;
    const isFirstMount = React.useRef(true);

    React.useEffect(() => {
      if (!onDebouncedChange) return;
      if (isFirstMount.current) {
        isFirstMount.current = false;
        return;
      }

      const timer = window.setTimeout(() => {
        onDebouncedChange(currentValue);
      }, debounceMs);

      return () => window.clearTimeout(timer);
    }, [currentValue, debounceMs, onDebouncedChange]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      if (value === undefined) {
        setInternalValue(next);
      }
      onChange?.(next);
    };

    const handleClear = () => {
      if (value === undefined) {
        setInternalValue("");
      }
      onChange?.("");
      onDebouncedChange?.("");
      onClear?.();
    };

    return (
      <div className={cn("relative flex items-center w-full", containerClassName)}>
        <span
          className="pointer-events-none absolute left-3.5 flex items-center text-offwhite/45"
          aria-hidden="true"
        >
          {loading ? (
            <svg className="h-4 w-4 animate-spin text-cyan" viewBox="0 0 24 24" fill="none">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="opacity-90"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
              />
            </svg>
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
            </svg>
          )}
        </span>

        <input
          ref={ref}
          type="search"
          role="searchbox"
          aria-label={props["aria-label"] ?? "Search"}
          value={currentValue}
          onChange={handleInputChange}
          placeholder={placeholder}
          className={cn(
            "w-full h-10 rounded-xl bg-navy/85 pl-10 pr-10 text-sm text-offwhite placeholder:text-offwhite/40",
            "border border-offwhite/14 transition-all duration-150",
            "hover:border-offwhite/28 focus:outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/35",
            "[&::-webkit-search-cancel-button]:appearance-none",
            className
          )}
          {...props}
        />

        {currentValue.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2.5 rounded-md p-1 text-offwhite/50 transition-colors hover:bg-slate/80 hover:text-offwhite focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    );
  }
);

SearchBar.displayName = "SearchBar";
