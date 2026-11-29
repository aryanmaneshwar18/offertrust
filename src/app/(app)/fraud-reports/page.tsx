"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  ErrorState,
  SearchBar,
  Select,
} from "@/components/ui";
import { PlusIcon, ShieldAlertIcon } from "@/components/layout/Icons";
import { formatDate } from "@/lib/utils";

interface FraudReportSummary {
  id: string;
  reportType: string;
  companyName: string | null;
  recruiterName: string | null;
  emailDomain: string | null;
  status: string;
  isAnonymous: boolean;
  createdAt: string;
  updatedAt: string;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "submitted", label: "Submitted" },
  { value: "pending_review", label: "Pending Review" },
  { value: "under_investigation", label: "Under Investigation" },
  { value: "evidence_confirmed", label: "Evidence Confirmed" },
  { value: "resolved", label: "Resolved" },
  { value: "rejected", label: "Rejected" },
];

const TYPE_OPTIONS = [
  { value: "all", label: "All Report Types" },
  { value: "fake_offer", label: "Fake Offer" },
  { value: "payment_request", label: "Payment Request" },
  { value: "recruiter_impersonation", label: "Recruiter Impersonation" },
  { value: "company_impersonation", label: "Company Impersonation" },
  { value: "suspicious_domain", label: "Suspicious Domain" },
  { value: "fraudulent_website", label: "Fraudulent Website" },
  { value: "suspicious_interview", label: "Suspicious Interview" },
  { value: "duplicate_document", label: "Duplicate Document" },
  { value: "other", label: "Other" },
];

function getFraudStatusBadge(status: string): {
  label: string;
  variant: BadgeVariant;
  pulse?: boolean;
} {
  switch (status) {
    case "evidence_confirmed":
      return { label: "Evidence Confirmed", variant: "verified" };
    case "resolved":
      return { label: "Resolved", variant: "active" };
    case "under_investigation":
      return { label: "Investigating", variant: "pending", pulse: true };
    case "pending_review":
    case "submitted":
      return {
        label: status === "submitted" ? "Submitted" : "Pending Review",
        variant: "pending",
      };
    case "rejected":
      return { label: "Rejected", variant: "suspicious" };
    default:
      return { label: status.replace(/_/g, " "), variant: "neutral" };
  }
}

export default function FraudReportsPage() {
  const router = useRouter();

  const [reports, setReports] = useState<FraudReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const fetchReportsList = useCallback(async () => {
    const res = await fetch("/api/fraud-reports");
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json?.error?.message ?? "Failed to fetch fraud reports."
      );
    }
    return (json.data.reports ?? []) as FraudReportSummary[];
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchReportsList();
      setReports(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load fraud reports."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchReportsList]);

  useEffect(() => {
    let active = true;
    fetchReportsList()
      .then((list) => {
        if (active) {
          setReports(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load fraud reports."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReportsList]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (typeFilter !== "all" && r.reportType !== typeFilter) return false;
      if (q) {
        const hay = [r.companyName, r.recruiterName, r.emailDomain, r.reportType]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, search, statusFilter, typeFilter]);

  const columns: DataTableColumn<FraudReportSummary>[] = [
    {
      key: "companyName",
      header: "Target / Organization",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-offwhite">
            {row.companyName || "Unspecified Employer"}
          </p>
          <p className="text-xs text-offwhite/55">
            {row.recruiterName ? `Recruiter: ${row.recruiterName}` : "No recruiter name"}
            {row.emailDomain ? ` • @${row.emailDomain}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "reportType",
      header: "Category",
      sortable: true,
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-offwhite/12 bg-obsidian/70 px-2 py-0.5 text-xs capitalize text-offwhite/85">
          <ShieldAlertIcon size={12} className="text-amber" />
          {row.reportType.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => {
        const badge = getFraudStatusBadge(row.status);
        return (
          <Badge variant={badge.variant} dot pulse={badge.pulse} size="sm">
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: "createdAt",
      header: "Submitted",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-offwhite/70">
          {formatDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Link
          href={`/fraud-reports/${row.id}`}
          onClick={(e) => e.stopPropagation()}
        >
          <Button variant="ghost" size="sm">
            Inspect
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Fraud Reports & Threat Triage
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Track submitted impersonation alerts, payment scam investigations, and Trust & Safety resolutions.
          </p>
        </div>

        <Link href="/fraud-reports/new">
          <Button variant="primary" icon={<PlusIcon size={16} />}>
            File New Report
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search company, domain, or recruiter..."
          />
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={STATUS_OPTIONS}
          />
          <Select
            aria-label="Filter by report type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={TYPE_OPTIONS}
          />
        </div>
      </Card>

      {/* Table */}
      {error ? (
        <ErrorState
          title="Could not load fraud reports"
          description={error}
          onRetry={loadReports}
        />
      ) : (
        <DataTable
          data={filteredReports}
          columns={columns}
          rowKey={(row) => row.id}
          loading={loading}
          initialSortKey="createdAt"
          initialSortDirection="desc"
          emptyTitle="No fraud reports found"
          emptyDescription="File a report if you encounter a fake offer letter, lookalike domain, or upfront fee request."
          onRowClick={(row) => router.push(`/fraud-reports/${row.id}`)}
        />
      )}
    </div>
  );
}
