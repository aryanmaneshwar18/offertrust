"use client";

import * as React from "react";
import type { BadgeVariant } from "@/components/ui";
import type { ConsentRecord } from "@/lib/db/types";
import { cn } from "@/lib/utils";

export interface ConsentSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export function ConsentSwitch({
  label,
  description,
  checked,
  disabled = false,
  onChange,
  className,
}: ConsentSwitchProps) {
  const id = React.useId();

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-offwhite/10 bg-navy/65 px-3.5 py-2.5",
        disabled && "opacity-55",
        className
      )}
    >
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={cn(
            "block text-xs font-semibold text-offwhite",
            !disabled && "cursor-pointer"
          )}
        >
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-[11px] text-offwhite/55">{description}</p>
        )}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
          checked
            ? "border-cyan/60 bg-cyan/25"
            : "border-offwhite/20 bg-obsidian/80"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-block h-4 w-4 transform rounded-full transition-transform duration-150",
            checked
              ? "translate-x-5.5 bg-cyan shadow-[0_0_10px_rgba(24,213,229,0.55)]"
              : "translate-x-1 bg-offwhite/55"
          )}
        />
      </button>
    </div>
  );
}

export function getConsentStatusBadge(consent: ConsentRecord | null | undefined): {
  label: string;
  variant: BadgeVariant;
  isRevoked: boolean;
  isExpired: boolean;
} {
  if (!consent) {
    return {
      label: "Private Default",
      variant: "neutral",
      isRevoked: false,
      isExpired: false,
    };
  }

  if (consent.revokedAt) {
    return {
      label: "Access Revoked",
      variant: "suspicious",
      isRevoked: true,
      isExpired: false,
    };
  }

  const isExpired = Boolean(
    consent.expiresAt && new Date(consent.expiresAt).getTime() <= Date.now()
  );

  if (isExpired) {
    return {
      label: "Consent Expired",
      variant: "pending",
      isRevoked: false,
      isExpired: true,
    };
  }

  if (consent.isPublic) {
    return {
      label: consent.isAnonymized ? "Public • Anonymized" : "Public • Attributed",
      variant: "verified",
      isRevoked: false,
      isExpired: false,
    };
  }

  return {
    label: "Private Vault",
    variant: "neutral",
    isRevoked: false,
    isExpired: false,
  };
}
