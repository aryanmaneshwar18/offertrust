"use client";

import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-cyan text-obsidian font-semibold shadow-[0_0_20px_rgba(24,213,229,0.28)] hover:bg-cyan/90 hover:shadow-[0_0_26px_rgba(24,213,229,0.42)] border border-cyan/80",
  secondary:
    "bg-slate text-offwhite font-medium border border-offwhite/12 hover:bg-slate/80 hover:border-cyan/35",
  danger:
    "bg-coral/15 text-coral font-semibold border border-coral/40 hover:bg-coral/25 hover:border-coral/70 shadow-[0_0_18px_rgba(243,107,114,0.16)]",
  ghost:
    "bg-transparent text-offwhite/80 font-medium border border-transparent hover:bg-slate/60 hover:text-offwhite",
  outline:
    "bg-navy/40 text-cyan font-medium border border-cyan/40 hover:bg-cyan/10 hover:border-cyan/75",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-lg",
  lg: "h-12 px-6 text-base gap-2.5 rounded-xl",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled = false,
      icon,
      iconPosition = "left",
      fullWidth = false,
      type = "button",
      ...props
    },
    ref
  ) => {
    const prefersReducedMotion = useReducedMotion();
    const isDisabled = disabled || loading;

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        whileHover={
          isDisabled || prefersReducedMotion
            ? undefined
            : { y: -1, transition: { duration: 0.14 } }
        }
        whileTap={
          isDisabled || prefersReducedMotion
            ? undefined
            : { scale: 0.98, y: 0, transition: { duration: 0.08 } }
        }
        className={cn(
          "relative inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 select-none cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian",
          "disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed",
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        {loading && (
          <svg
            className="h-4 w-4 animate-spin shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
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
        )}
        {!loading && icon && iconPosition === "left" && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {icon}
          </span>
        )}
        {children !== undefined && children !== null && <span>{children}</span>}
        {!loading && icon && iconPosition === "right" && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {icon}
          </span>
        )}
      </motion.button>
    );
  }
);

Button.displayName = "Button";
