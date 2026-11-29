"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  BuildingIcon,
  CheckCircleIcon,
  GlobeIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from "@/components/layout/Icons";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";
import { formatDate } from "@/lib/utils";
import type {
  OrganizationVerificationStatus,
  VerificationMethod,
} from "@/lib/db/types";

interface AdminOrgItem {
  id: string;
  name: string;
  website: string | null;
  officialDomains: string[];
  industry: string | null;
  contactEmail: string | null;
  verificationStatus: OrganizationVerificationStatus;
  verificationMethod: string | null;
  verifiedAt: string | null;
  authorizedRecruitersCount: number;
  advisoryCount: number;
  updatedAt: string;
}

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Verification States" },
  { value: "pending", label: "Pending" },
  { value: "incomplete", label: "Incomplete" },
  { value: "verified", label: "Verified" },
  { value: "revoked", label: "Revoked" },
  { value: "expired", label: "Expired" },
  { value: "unverified", label: "Unverified" },
];

const REVIEW_STATUS_OPTIONS: Array<{
  value: OrganizationVerificationStatus;
  label: string;
}> = [
  { value: "verified", label: "Approve & Verify (verified)" },
  { value: "incomplete", label: "Mark Incomplete (incomplete)" },
  { value: "revoked", label: "Revoke Trust Status (revoked)" },
  { value: "pending", label: "Return to Pending (pending)" },
  { value: "expired", label: "Mark Expired (expired)" },
];

const METHOD_OPTIONS: Array<{ value: VerificationMethod; label: string }> = [
  { value: "domain", label: "DNS / Domain Attestation" },
  { value: "document", label: "Corporate Registration Document" },
  { value: "manual", label: "Manual Trust & Safety Review" },
];

function getOrgStatusBadge(status: OrganizationVerificationStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "verified":
      return { label: "Verified", variant: "verified" };
    case "pending":
      return { label: "Pending", variant: "pending" };
    case "incomplete":
      return { label: "Incomplete", variant: "pending" };
    case "revoked":
      return { label: "Revoked", variant: "suspicious" };
    case "expired":
      return { label: "Expired", variant: "suspicious" };
    default:
      return { label: "Unverified", variant: "neutral" };
  }
}

export default function AdminOrganizationsPage() {
  const { isLoading: authLoading, isAdmin } = useAuth();
  const toast = useToast();

  const [organizations, setOrganizations] = useState<AdminOrgItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Review Modal state
  const [activeOrg, setActiveOrg] = useState<AdminOrgItem | null>(null);
  const [targetStatus, setTargetStatus] =
    useState<OrganizationVerificationStatus>("verified");
  const [method, setMethod] = useState<VerificationMethod>("domain");
  const [notes, setNotes] = useState("");
  const [domainTxtVerified, setDomainTxtVerified] = useState(true);
  const [officialWebsiteChecked, setOfficialWebsiteChecked] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchOrganizationsData = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);

    const res = await fetch(`/api/organizations?${params.toString()}`);
    if (res.status === 403 || res.status === 401) {
      return { isForbidden: true as const };
    }
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message ?? "Failed to load organizations.");
    }

    return {
      isForbidden: false as const,
      orgs: (json.data.organizations ?? []) as AdminOrgItem[],
      nextCounts: (json.data.countsByStatus ?? {}) as Record<string, number>,
    };
  }, [debouncedSearch, statusFilter]);

  const loadOrganizations = useCallback(async () => {
    if (authLoading || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOrganizationsData();
      if (res.isForbidden) {
        setForbidden(true);
        return;
      }
      setOrganizations(res.orgs);
      setCounts(res.nextCounts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load organization verification queue."
      );
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAdmin, fetchOrganizationsData]);

  const handleRetry = useCallback(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    let active = true;
    fetchOrganizationsData()
      .then((res) => {
        if (!active) return;
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setOrganizations(res.orgs);
        setCounts(res.nextCounts);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load organization verification queue."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, fetchOrganizationsData]);

  const openReviewModal = (
    org: AdminOrgItem,
    presetStatus: OrganizationVerificationStatus
  ) => {
    setActiveOrg(org);
    setTargetStatus(presetStatus);
    const orgMethod = org.verificationMethod;
    setMethod(
      orgMethod === "document" || orgMethod === "manual" ? orgMethod : "domain"
    );
    setNotes("");
    setDomainTxtVerified(presetStatus === "verified");
    setOfficialWebsiteChecked(true);
  };

  const handleSubmitVerification = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeOrg) return;

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/admin/organizations/${activeOrg.id}/verify`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: targetStatus,
            method,
            notes: notes.trim() || undefined,
            evidence: {
              domainTxtVerified,
              officialWebsiteChecked,
              notes: notes.trim() || undefined,
            },
          }),
        }
      );

      if (res.status === 403) {
        setForbidden(true);
        setActiveOrg(null);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update organization verification."
        );
      }

      toast.success(
        "Organization verification updated",
        `${activeOrg.name} is now marked as ${targetStatus}.`
      );
      setActiveOrg(null);
      await loadOrganizations();
    } catch (err) {
      toast.error(
        "Verification update failed",
        err instanceof Error
          ? err.message
          : "Unable to persist verification decision."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || (isAdmin && !forbidden && loading)) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <LoadingSkeleton variant="card" count={3} />
      </div>
    );
  }

  if (forbidden || !isAdmin) {
    return (
      <RoleGateNotice
        title="Admin Access Required (403)"
        description="Only OfferTrust administrators can approve, mark incomplete, or revoke organization verification status."
        requiredRoles="Administrator"
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Organization Review Queue Unavailable"
        description={error}
        onRetry={handleRetry}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan hover:underline"
          >
            <ArrowLeftIcon size={13} />
            <span>Back to Security Center</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Organization Verification Console
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Inspect employer domains, review attestation evidence, and approve, mark incomplete, or revoke verification status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="verified" size="sm">
            Verified: {counts.verified ?? 0}
          </Badge>
          <Badge variant="pending" size="sm">
            Pending: {counts.pending ?? 0}
          </Badge>
          <Badge variant="suspicious" size="sm">
            Revoked: {counts.revoked ?? 0}
          </Badge>
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search organization name, domain, or industry..."
            containerClassName="flex-1"
          />
          <Select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={STATUS_FILTER_OPTIONS}
            containerClassName="sm:w-60"
          />
        </div>
      </Card>

      {/* Organization List */}
      {organizations.length === 0 ? (
        <EmptyState
          icon={<BuildingIcon size={24} />}
          title="No organizations match your criteria"
          description="Try clearing the search query or changing the status filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setStatusFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {organizations.map((org) => {
            const badge = getOrgStatusBadge(org.verificationStatus);
            return (
              <Card
                key={org.id}
                accent={
                  org.verificationStatus === "verified"
                    ? "emerald"
                    : org.verificationStatus === "revoked"
                      ? "coral"
                      : org.verificationStatus === "pending" ||
                          org.verificationStatus === "incomplete"
                        ? "amber"
                        : "none"
                }
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-semibold text-offwhite">
                        {org.name}
                      </h2>
                      <Badge variant={badge.variant} dot size="sm">
                        {badge.label}
                      </Badge>
                      {org.advisoryCount > 0 && (
                        <Badge variant="suspicious" size="sm">
                          {org.advisoryCount} Confirmed Threat
                          {org.advisoryCount === 1 ? "" : "s"}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {org.officialDomains.map((domain) => (
                        <span
                          key={domain}
                          className="inline-flex items-center gap-1 rounded-md border border-offwhite/12 bg-obsidian/75 px-2 py-0.5 font-mono text-xs text-cyan"
                        >
                          <GlobeIcon size={11} />
                          {domain}
                        </span>
                      ))}
                    </div>

                    <p className="text-xs text-offwhite/60">
                      {org.industry || "Enterprise"} •{" "}
                      {org.authorizedRecruitersCount} authorized recruiters •{" "}
                      {org.contactEmail || "No trust contact"} • Updated{" "}
                      {formatDate(org.updatedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<CheckCircleIcon size={14} />}
                      onClick={() => openReviewModal(org, "verified")}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ShieldAlertIcon size={14} />}
                      onClick={() => openReviewModal(org, "incomplete")}
                    >
                      Incomplete
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      icon={<XCircleIcon size={14} />}
                      onClick={() => openReviewModal(org, "revoked")}
                    >
                      Revoke
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Verification Decision Modal */}
      <Modal
        open={Boolean(activeOrg)}
        onClose={() => !submitting && setActiveOrg(null)}
        title={
          activeOrg ? `Verify Organization: ${activeOrg.name}` : "Verify Organization"
        }
        description="Record an immutable verification decision, attestation method, and governance review notes."
        size="md"
      >
        <form onSubmit={handleSubmitVerification} className="space-y-4">
          <Select
            label="Target Verification Status"
            required
            value={targetStatus}
            onChange={(e) =>
              setTargetStatus(e.target.value as OrganizationVerificationStatus)
            }
            options={REVIEW_STATUS_OPTIONS}
          />

          <Select
            label="Verification Method"
            value={method}
            onChange={(e) => setMethod(e.target.value as VerificationMethod)}
            options={METHOD_OPTIONS}
          />

          <div className="space-y-2 rounded-xl border border-offwhite/10 bg-obsidian/60 p-3.5 text-xs text-offwhite/85">
            <p className="font-semibold uppercase tracking-wider text-offwhite/55">
              Attestation Checklist
            </p>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={domainTxtVerified}
                onChange={(e) => setDomainTxtVerified(e.target.checked)}
                className="h-4 w-4 rounded border-offwhite/30 bg-navy text-cyan"
              />
              <span>DNS TXT / DMARC ownership confirmed</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={officialWebsiteChecked}
                onChange={(e) => setOfficialWebsiteChecked(e.target.checked)}
                className="h-4 w-4 rounded border-offwhite/30 bg-navy text-cyan"
              />
              <span>Official corporate website & registry checked</span>
            </label>
          </div>

          <Textarea
            label="Review Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Document DNS verification findings, missing compliance items, or revocation rationale..."
            rows={4}
          />

          <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={() => setActiveOrg(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={targetStatus === "revoked" ? "danger" : "primary"}
              loading={submitting}
              icon={<ShieldCheckIcon size={15} />}
            >
              Commit Decision
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
