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
  ClockIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import type { FraudReportStatus } from "@/lib/db/types";

interface AdminFraudReportItem {
  id: string;
  reporterId: string;
  reportType: string;
  companyName: string | null;
  recruiterName: string | null;
  contactInfo: string | null;
  emailDomain: string | null;
  websiteUrl: string | null;
  description: string;
  evidence: {
    urls?: string[];
    emailHeaders?: string;
    requestedAmount?: string;
    paymentMethod?: string;
    attachmentNames?: string[];
    additionalNotes?: string;
  } | null;
  incidentDate: string | null;
  status: FraudReportStatus;
  isAnonymous: boolean;
  consentToShare: boolean;
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Report Statuses" },
  { value: "submitted", label: "Submitted" },
  { value: "pending_review", label: "Pending Review" },
  { value: "under_investigation", label: "Under Investigation" },
  { value: "evidence_confirmed", label: "Evidence Confirmed" },
  { value: "rejected", label: "Rejected" },
  { value: "resolved", label: "Resolved" },
];

const TYPE_FILTER_OPTIONS = [
  { value: "all", label: "All Report Types" },
  { value: "fake_offer", label: "Fake Offer" },
  { value: "recruiter_impersonation", label: "Recruiter Impersonation" },
  { value: "company_impersonation", label: "Company Impersonation" },
  { value: "payment_request", label: "Payment Request" },
  { value: "suspicious_domain", label: "Suspicious Domain" },
  { value: "fraudulent_website", label: "Fraudulent Website" },
  { value: "suspicious_interview", label: "Suspicious Interview" },
  { value: "duplicate_document", label: "Duplicate Document" },
  { value: "other", label: "Other" },
];

const REVIEW_TRANSITIONS: Array<{
  value: FraudReportStatus;
  label: string;
}> = [
  { value: "pending_review", label: "Pending Review (pending_review)" },
  {
    value: "under_investigation",
    label: "Under Investigation (under_investigation)",
  },
  {
    value: "evidence_confirmed",
    label: "Evidence Confirmed (evidence_confirmed)",
  },
  { value: "rejected", label: "Rejected / Insufficient Proof (rejected)" },
  { value: "resolved", label: "Resolved & Archived (resolved)" },
];

function getReportBadge(status: FraudReportStatus): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "submitted":
    case "pending_review":
      return { label: status.replace(/_/g, " "), variant: "pending" };
    case "under_investigation":
      return { label: "Under Investigation", variant: "active" };
    case "evidence_confirmed":
    case "resolved":
      return { label: status.replace(/_/g, " "), variant: "verified" };
    case "rejected":
      return { label: "Rejected", variant: "suspicious" };
    default:
      return { label: status, variant: "neutral" };
  }
}

export default function AdminFraudReportsPage() {
  const { isLoading: authLoading, isAdmin } = useAuth();
  const toast = useToast();

  const [reports, setReports] = useState<AdminFraudReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // Review Modal state
  const [activeReport, setActiveReport] = useState<AdminFraudReportItem | null>(
    null
  );
  const [nextStatus, setNextStatus] =
    useState<FraudReportStatus>("under_investigation");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchReportsData = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (typeFilter !== "all") params.set("reportType", typeFilter);

    const res = await fetch(`/api/fraud-reports?${params.toString()}`);
    if (res.status === 403 || res.status === 401) {
      return { isForbidden: true as const };
    }
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message ?? "Failed to load fraud reports.");
    }
    return {
      isForbidden: false as const,
      list: (json.data.reports ?? []) as AdminFraudReportItem[],
    };
  }, [debouncedSearch, statusFilter, typeFilter]);

  const loadReports = useCallback(async () => {
    if (authLoading || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchReportsData();
      if (res.isForbidden) {
        setForbidden(true);
        return;
      }
      setReports(res.list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load fraud reports."
      );
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAdmin, fetchReportsData]);

  const handleRetry = useCallback(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    let active = true;
    fetchReportsData()
      .then((res) => {
        if (!active) return;
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setReports(res.list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load fraud reports."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, fetchReportsData]);

  const openReviewModal = (
    report: AdminFraudReportItem,
    presetStatus?: FraudReportStatus
  ) => {
    setActiveReport(report);
    const defaultTransition: FraudReportStatus =
      presetStatus ??
      (report.status === "submitted"
        ? "pending_review"
        : report.status === "pending_review"
          ? "under_investigation"
          : "evidence_confirmed");
    setNextStatus(defaultTransition);
    setReviewNotes(report.reviewNotes ?? "");
  };

  const handleReviewSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeReport) return;

    if (reviewNotes.trim().length < 5) {
      toast.error(
        "Review notes required",
        "Enter at least 5 characters explaining the evidence determination."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/admin/fraud-reports/${activeReport.id}/review`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            reviewNotes: reviewNotes.trim(),
          }),
        }
      );

      if (res.status === 403) {
        setForbidden(true);
        setActiveReport(null);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update fraud report."
        );
      }

      toast.success(
        "Fraud report updated",
        `Report transitioned to ${nextStatus.replace(/_/g, " ")}.`
      );
      setActiveReport(null);
      await loadReports();
    } catch (err) {
      toast.error(
        "Review update failed",
        err instanceof Error ? err.message : "Unable to save review decision."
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
        description="Fraud report triage and evidence confirmation workflows require OfferTrust Administrator clearance."
        requiredRoles="Administrator"
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Fraud Triage Queue Unavailable"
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
            Fraud Reports Triage & Evidence Review
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Investigate submitted impersonation, domain spoofing, and payment-demand incidents, and transition report states.
          </p>
        </div>

        <Badge variant="neutral" size="md">
          {reports.length} report{reports.length === 1 ? "" : "s"} in view
        </Badge>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search target company, recruiter alias, email domain, or description..."
            containerClassName="flex-1"
          />
          <Select
            aria-label="Filter by report status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={STATUS_FILTER_OPTIONS}
            containerClassName="lg:w-52"
          />
          <Select
            aria-label="Filter by report type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={TYPE_FILTER_OPTIONS}
            containerClassName="lg:w-56"
          />
        </div>
      </Card>

      {/* Reports List */}
      {reports.length === 0 ? (
        <EmptyState
          icon={<ShieldAlertIcon size={24} />}
          title="No fraud reports match your filters"
          description="Try clearing search terms or broadening the status and category filters."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setStatusFilter("all");
                setTypeFilter("all");
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const badge = getReportBadge(report.status);
            return (
              <Card
                key={report.id}
                accent={
                  report.status === "evidence_confirmed" ||
                  report.status === "resolved"
                    ? "emerald"
                    : report.status === "rejected"
                      ? "coral"
                      : "amber"
                }
              >
                <div className="space-y-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={badge.variant} dot size="sm">
                          {badge.label}
                        </Badge>
                        <Badge variant="neutral" size="sm">
                          {report.reportType.replace(/_/g, " ")}
                        </Badge>
                        {report.isAnonymous && (
                          <Badge variant="active" size="sm">
                            Anonymous
                          </Badge>
                        )}
                      </div>

                      <h2 className="pt-1 text-lg font-semibold text-offwhite">
                        {report.companyName ||
                          report.emailDomain ||
                          "Unspecified Target"}
                      </h2>
                      <p className="font-mono text-xs text-offwhite/60">
                        {report.recruiterName ? `Alias: ${report.recruiterName} • ` : ""}
                        {report.emailDomain ? `Domain: ${report.emailDomain} • ` : ""}
                        {report.contactInfo ? `Contact: ${report.contactInfo}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-offwhite/50 mr-2">
                        <ClockIcon size={13} />
                        {formatRelativeTime(report.createdAt)}
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<ShieldCheckIcon size={14} />}
                        onClick={() => openReviewModal(report)}
                      >
                        Review & Transition
                      </Button>
                    </div>
                  </div>

                  <p className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3.5 text-sm leading-relaxed text-offwhite/85">
                    {report.description}
                  </p>

                  {report.reviewNotes && (
                    <div className="rounded-xl border border-cyan/25 bg-cyan/[0.06] p-3 text-xs text-offwhite/80">
                      <span className="font-semibold text-cyan">
                        Analyst Notes
                        {report.reviewedAt
                          ? ` (${formatDate(report.reviewedAt)})`
                          : ""}
                        :{" "}
                      </span>
                      {report.reviewNotes}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Review Modal */}
      <Modal
        open={Boolean(activeReport)}
        onClose={() => !submitting && setActiveReport(null)}
        title="Review Fraud Report & Transition Status"
        description={
          activeReport
            ? `Report ${activeReport.id.slice(0, 8)} • ${activeReport.reportType.replace(/_/g, " ")}`
            : undefined
        }
        size="lg"
      >
        {activeReport && (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <div className="rounded-xl border border-offwhite/10 bg-obsidian/70 p-4 text-xs space-y-2">
              <p className="font-semibold uppercase tracking-wider text-offwhite/55">
                Submitted Evidence Snapshot
              </p>
              <p className="text-offwhite/85 leading-relaxed">
                {activeReport.description}
              </p>
              {activeReport.evidence?.requestedAmount && (
                <p className="font-mono text-coral">
                  Requested Amount: {activeReport.evidence.requestedAmount}{" "}
                  {activeReport.evidence.paymentMethod
                    ? `(${activeReport.evidence.paymentMethod})`
                    : ""}
                </p>
              )}
              {activeReport.evidence?.urls &&
                activeReport.evidence.urls.length > 0 && (
                  <p className="font-mono text-cyan">
                    URLs: {activeReport.evidence.urls.join(", ")}
                  </p>
                )}
              {activeReport.evidence?.additionalNotes && (
                <p className="text-offwhite/70">
                  Notes: {activeReport.evidence.additionalNotes}
                </p>
              )}
            </div>

            <Select
              label="Target Report Status"
              required
              value={nextStatus}
              onChange={(e) =>
                setNextStatus(e.target.value as FraudReportStatus)
              }
              options={REVIEW_TRANSITIONS}
            />

            <Textarea
              label="Evidence Review Notes"
              required
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Summarize domain checks, header validation, or corroborating evidence (min 5 characters)..."
              rows={4}
            />

            <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
              <Button
                variant="ghost"
                disabled={submitting}
                onClick={() => setActiveReport(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={nextStatus === "rejected" ? "danger" : "primary"}
                loading={submitting}
                icon={<ShieldCheckIcon size={15} />}
              >
                Save Review Decision
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
