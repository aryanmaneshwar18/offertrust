"use client";

import Link from "next/link";
import { Button, Card } from "@/components/ui";
import { ArrowLeftIcon, LockIcon, ShieldAlertIcon } from "@/components/layout/Icons";

export interface RoleGateNoticeProps {
  title?: string;
  description: string;
  requiredRoles?: string;
  backHref?: string;
  backLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

/**
 * Displays a clear, accessible permission notice when a user's active role
 * does not grant access to a protected HR or Admin governance surface.
 */
export function RoleGateNotice({
  title = "Access Restricted",
  description,
  requiredRoles,
  backHref = "/dashboard",
  backLabel = "Return to Dashboard",
  secondaryHref,
  secondaryLabel,
}: RoleGateNoticeProps) {
  return (
    <Card
      accent="coral"
      className="mx-auto my-8 max-w-xl border-coral/35 bg-navy/85 p-8 text-center"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-coral/35 bg-coral/12 text-coral">
        {requiredRoles?.toLowerCase().includes("admin") ? (
          <ShieldAlertIcon size={22} />
        ) : (
          <LockIcon size={22} />
        )}
      </div>

      <h1 className="text-xl font-bold text-offwhite">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-offwhite/70">
        {description}
      </p>

      {requiredRoles && (
        <p className="mt-3 inline-flex items-center rounded-full border border-offwhite/12 bg-obsidian/70 px-3 py-1 font-mono text-xs text-offwhite/65">
          Required clearance: {requiredRoles}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href={backHref}>
          <Button variant="secondary" size="sm" icon={<ArrowLeftIcon size={15} />}>
            {backLabel}
          </Button>
        </Link>
        {secondaryHref && secondaryLabel && (
          <Link href={secondaryHref}>
            <Button variant="outline" size="sm">
              {secondaryLabel}
            </Button>
          </Link>
        )}
      </div>
    </Card>
  );
}
