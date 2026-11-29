import * as React from "react";
import { cn } from "@/lib/utils";

export type CardAccent = "none" | "cyan" | "emerald" | "amber" | "coral";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  glass?: boolean;
  hover?: boolean;
  accent?: CardAccent;
  padding?: CardPadding;
}

const accentClasses: Record<CardAccent, string> = {
  none: "border-offwhite/10",
  cyan: "border-cyan/35 shadow-[inset_0_1px_0_rgba(24,213,229,0.28)]",
  emerald: "border-emerald/35 shadow-[inset_0_1px_0_rgba(50,213,131,0.24)]",
  amber: "border-amber/35 shadow-[inset_0_1px_0_rgba(245,185,66,0.24)]",
  coral: "border-coral/40 shadow-[inset_0_1px_0_rgba(243,107,114,0.28)]",
};

const paddingClasses: Record<CardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      children,
      className,
      glass = true,
      hover = false,
      accent = "none",
      padding = "md",
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={cn(
          "relative rounded-2xl border transition-all duration-200",
          glass
            ? "glass"
            : "bg-navy/95 shadow-[0_8px_32px_rgba(4,8,16,0.45)]",
          accentClasses[accent],
          hover &&
            "hover:-translate-y-0.5 hover:border-cyan/40 hover:shadow-[0_14px_38px_rgba(4,8,16,0.6),0_0_20px_rgba(24,213,229,0.12)]",
          paddingClasses[padding],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";

export type CardHeaderProps = React.HTMLAttributes<HTMLDivElement>;
export const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col space-y-1.5 mb-4", className)} {...props} />
  )
);
CardHeader.displayName = "CardHeader";

export type CardTitleProps = React.HTMLAttributes<HTMLHeadingElement>;
export const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn("text-lg font-semibold tracking-tight text-offwhite", className)}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

export type CardDescriptionProps = React.HTMLAttributes<HTMLParagraphElement>;
export const CardDescription = React.forwardRef<HTMLParagraphElement, CardDescriptionProps>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn("text-sm text-offwhite/65", className)} {...props} />
  )
);
CardDescription.displayName = "CardDescription";

export type CardContentProps = React.HTMLAttributes<HTMLDivElement>;
export const CardContent = React.forwardRef<HTMLDivElement, CardContentProps>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn("", className)} {...props} />
);
CardContent.displayName = "CardContent";

export type CardFooterProps = React.HTMLAttributes<HTMLDivElement>;
export const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("mt-5 pt-4 border-t border-offwhite/10 flex items-center justify-between gap-3", className)}
      {...props}
    />
  )
);
CardFooter.displayName = "CardFooter";
