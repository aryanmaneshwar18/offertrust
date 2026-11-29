"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  useToast,
} from "@/components/ui";
import {
  ConsentSwitch,
  getConsentStatusBadge,
} from "@/components/privacy/ConsentControls";
import {
  ArrowRightIcon,
  ClockIcon,
  DollarSignIcon,
  LockIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import type { CompensationRecord, ConsentRecord } from "@/lib/db/types";
import { formatCurrency, formatDate } from "@/lib/utils";

interface ConsentWithComp extends ConsentRecord {
  compensation: CompensationRecord | null;
}

const GRANULAR_FIELDS: Array<{
  key: keyof Pick<
    ConsentRecord,
    | "shareRole"
    | "shareIndustry"
    | "shareLocation"
    | "shareCompany"
    | "shareExperience"
    | "shareSalaryRange"
    | "isAnonymized"
    | "isPublic"
  >;
  label: string;
  description: string;
}> = [
  {
    key: "isPublic",
    label: "Public Market Aggregation",
    description: "Allow inclusion in aggregate market intelligence",
  },
  {
    key: "isAnonymized",
    label: "Enforce Anonymization",
    description: "Strip user and company identifiers from benchmarks",
  },
  {
    key: "shareRole",
    label: "Share Job Role",
    description: "Include job title in role-based benchmarks",
  },
  {
    key: "shareIndustry",
    label: "Share Industry",
    description: "Include industry sector in market distributions",
  },
  {
    key: "shareLocation",
    label: "Share Location",
    description: "Include city/remote region context",
  },
  {
    key: "shareExperience",
    label: "Share Experience Years",
    description: "Include years of experience tier",
  },
  {
    key: "shareSalaryRange",
    label: "Share Salary Range",
    description: "Include min/max compensation band",
  },
  {
    key: "shareCompany",
    label: "Share Company Name",
    description: "Only visible if anonymization is disabled",
  },
];

export default function ConsentPage() {
  const toast = useToast();

  const [consents, setConsents] = useState<ConsentWithComp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchConsentsData = useCallback(async () => {
    const res = await fetch("/api/compensation/consent");
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(
        json?.error?.message ?? "Failed to fetch consent vault records."
      );
    }
    return (json.data?.consents ?? []) as ConsentWithComp[];
  }, []);

  const loadConsents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchConsentsData();
      setConsents(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your consent & privacy vault."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchConsentsData]);

  useEffect(() => {
    let active = true;
    fetchConsentsData()
      .then((list) => {
        if (!active) return;
        setConsents(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your consent & privacy vault."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchConsentsData]);

  const mutateConsent = async (
    consentId: string,
    payload: Record<string, boolean>,
    successMsg: string
  ) => {
    setBusyId(consentId);
    try {
      const res = await fetch("/api/compensation/consent", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consentId, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update consent record."
        );
      }
      toast.success(successMsg);
      await loadConsents();
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof Error ? err.message : "Could not update consent settings."
      );
    } finally {
      setBusyId(null);
    }
  };

  const summary = useMemo(() => {
    let publicActive = 0;
    let privateVault = 0;
    let revoked = 0;
    let expired = 0;

    for (const c of consents) {
      const status = getConsentStatusBadge(c);
      if (status.isRevoked) revoked += 1;
      else if (status.isExpired) expired += 1;
      else if (c.isPublic) publicActive += 1;
      else privateVault += 1;
    }

    return { publicActive, privateVault, revoked, expired };
  }, [consents]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-lg" />
        <LoadingSkeleton variant="card" count={2} />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Consent Vault Offline"
        description={error}
        onRetry={() => void loadConsents()}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="verified" dot size="sm">
            Zero-Trust Data Sovereignty
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Consent & Privacy Vault
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Inspect field-level sharing permissions, monitor consent expirations, and revoke market access instantaneously.
          </p>
        </div>

        <Link href="/compensation">
          <Button
            variant="outline"
            size="sm"
            icon={<DollarSignIcon size={15} />}
            iconPosition="left"
          >
            Compensation Records
          </Button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card accent="emerald">
          <p className="text-xs uppercase tracking-wider text-offwhite/55">
            Active Public Consents
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald">
            {summary.publicActive}
          </p>
        </Card>
        <Card accent="cyan">
          <p className="text-xs uppercase tracking-wider text-offwhite/55">
            Private Vault Records
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-cyan">
            {summary.privateVault}
          </p>
        </Card>
        <Card accent={summary.revoked > 0 ? "coral" : "none"}>
          <p className="text-xs uppercase tracking-wider text-offwhite/55">
            Revoked Records
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-coral">
            {summary.revoked}
          </p>
        </Card>
        <Card accent={summary.expired > 0 ? "amber" : "none"}>
          <p className="text-xs uppercase tracking-wider text-offwhite/55">
            Expired Consents
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber">
            {summary.expired}
          </p>
        </Card>
      </div>

      {/* Consent Records List */}
      {consents.length === 0 ? (
        <EmptyState
          icon={<LockIcon size={24} />}
          title="No consent records in your vault"
          description="Consent policies are automatically created whenever you store a compensation record, defaulting to strictly private."
          action={
            <Link href="/compensation">
              <Button
                variant="primary"
                size="sm"
                icon={<ArrowRightIcon size={15} />}
                iconPosition="right"
              >
                Go to Compensation Vault
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {consents.map((item) => {
            const comp = item.compensation;
            const status = getConsentStatusBadge(item);
            const isBusy = busyId === item.id;

            return (
              <Card
                key={item.id}
                accent={
                  status.isRevoked
                    ? "coral"
                    : status.isExpired
                      ? "amber"
                      : item.isPublic
                        ? "emerald"
                        : "none"
                }
              >
                <div className="flex flex-col gap-4 border-b border-offwhite/10 pb-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-semibold text-offwhite">
                        {comp?.jobRole ?? "Linked Compensation Record"}
                      </h2>
                      <Badge variant={status.variant} dot size="sm">
                        {status.label}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-offwhite/60">
                      {comp && (
                        <span>
                          {formatCurrency(comp.salaryMin, comp.currency)} –{" "}
                          {formatCurrency(comp.salaryMax, comp.currency)} (
                          {comp.compensationType})
                        </span>
                      )}
                      {comp?.companyName && <span>• {comp.companyName}</span>}
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-offwhite/50">
                        <ClockIcon size={12} />
                        {item.revokedAt
                          ? `Revoked ${formatDate(item.revokedAt)}`
                          : item.expiresAt
                            ? status.isExpired
                              ? `Expired ${formatDate(item.expiresAt)}`
                              : `Expires ${formatDate(item.expiresAt)}`
                            : "No expiration"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {status.isRevoked ? (
                      <Button
                        variant="outline"
                        size="sm"
                        loading={isBusy}
                        onClick={() =>
                          void mutateConsent(
                            item.id,
                            { revoke: false, isPublic: false },
                            "Consent restored in private vault mode"
                          )
                        }
                        icon={<ShieldCheckIcon size={15} />}
                      >
                        Restore to Private Vault
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={isBusy}
                        onClick={() =>
                          void mutateConsent(
                            item.id,
                            { revoke: true },
                            "Access revoked immediately — excluded from all public aggregations"
                          )
                        }
                      >
                        Revoke Access
                      </Button>
                    )}
                  </div>
                </div>

                {/* Granular Toggles */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                  {GRANULAR_FIELDS.map((field) => (
                    <ConsentSwitch
                      key={field.key}
                      label={field.label}
                      description={field.description}
                      checked={Boolean(item[field.key]) && !status.isRevoked}
                      disabled={isBusy || status.isRevoked}
                      onChange={(nextVal) =>
                        void mutateConsent(
                          item.id,
                          { [field.key]: nextVal },
                          `${field.label} ${nextVal ? "enabled" : "disabled"}`
                        )
                      }
                    />
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
