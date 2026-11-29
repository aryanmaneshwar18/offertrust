"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Timeline,
  type TimelineItem,
} from "@/components/ui";
import {
  ActivityIcon,
  ArrowRightIcon,
  BuildingIcon,
  DatabaseIcon,
  FileTextIcon,
  FlagIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/layout/Icons";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";
import { formatRelativeTime } from "@/lib/utils";

interface AdminStatsPayload {
  users: {
    total: number;
    active: number;
    inactive: number;
    byRole: Record<string, number>;
  };
  organizations: {
    total: number;
    verified: number;
    pending: number;
    incomplete: number;
    unverified: number;
    expired: number;
    revoked: number;
  };
  documents: {
    total: number;
    analyzed: number;
    processing: number;
    failed: number;
  };
  verificationReports: {
    total: number;
    verified: number;
    needs_review: number;
    unable_to_verify: number;
    suspicious: number;
  };
  fraudReports: {
    total: number;
    pendingQueue: number;
    submitted: number;
    pending_review: number;
    under_investigation: number;
    evidence_confirmed: number;
    rejected: number;
    resolved: number;
  };
  appeals: {
    total: number;
    openQueue: number;
  };
  recruiters: {
    total: number;
    authorized: number;
  };
  auditLogsCount: number;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    actorEmail: string | null;
    actorRole: string | null;
    details: Record<string, unknown> | null;
    createdAt: string;
  }>;
}

interface PendingOrgItem {
  id: string;
  name: string;
  officialDomains: string[];
  verificationStatus: string;
  updatedAt: string;
}

interface OpenFraudItem {
  id: string;
  reportType: string;
  companyName: string | null;
  emailDomain: string | null;
  status: string;
  createdAt: string;
}

function getAuditColor(action: string): TimelineItem["color"] {
  if (action.includes("revoke") || action.includes("reject")) return "coral";
  if (action.includes("verify") || action.includes("authorize")) return "emerald";
  if (action.includes("review") || action.includes("appeal")) return "amber";
  return "cyan";
}

function getFraudStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case "submitted":
    case "pending_review":
      return "pending";
    case "under_investigation":
      return "active";
    case "evidence_confirmed":
    case "resolved":
      return "verified";
    case "rejected":
      return "suspicious";
    default:
      return "neutral";
  }
}

export default function AdminSecurityCenterPage() {
  const { isLoading: authLoading, isAdmin } = useAuth();

  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [pendingOrgs, setPendingOrgs] = useState<PendingOrgItem[]>([]);
  const [openFraudReports, setOpenFraudReports] = useState<OpenFraudItem[]>([]);
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAdminOverview = useCallback(async () => {
    const [statsRes, orgsRes, fraudRes] = await Promise.all([
      fetch("/api/admin/stats"),
      fetch("/api/organizations"),
      fetch("/api/fraud-reports"),
    ]);

    if (statsRes.status === 403 || statsRes.status === 401) {
      return { isForbidden: true as const };
    }

    const statsJson = await statsRes.json();
    if (!statsRes.ok || !statsJson.success) {
      throw new Error(
        statsJson?.error?.message ?? "Failed to load admin security telemetry."
      );
    }

    let nextPendingOrgs: PendingOrgItem[] = [];
    if (orgsRes.ok) {
      const orgsJson = await orgsRes.json();
      const orgList = (orgsJson?.data?.organizations ?? []) as PendingOrgItem[];
      nextPendingOrgs = orgList.filter(
        (o) =>
          o.verificationStatus === "pending" ||
          o.verificationStatus === "incomplete"
      );
    }

    let nextOpenFraud: OpenFraudItem[] = [];
    if (fraudRes.ok) {
      const fraudJson = await fraudRes.json();
      const reportList = (fraudJson?.data?.reports ?? []) as OpenFraudItem[];
      nextOpenFraud = reportList.filter((r) =>
        ["submitted", "pending_review", "under_investigation"].includes(
          r.status
        )
      );
    }

    return {
      isForbidden: false as const,
      statsPayload: statsJson.data as AdminStatsPayload,
      nextPendingOrgs,
      nextOpenFraud,
    };
  }, []);

  const handleRetry = useCallback(() => {
    if (authLoading || !isAdmin) return;
    setLoading(true);
    setError(null);
    fetchAdminOverview()
      .then((res) => {
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setForbidden(false);
        setStats(res.statsPayload);
        setPendingOrgs(res.nextPendingOrgs);
        setOpenFraudReports(res.nextOpenFraud);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Admin Security Center."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [authLoading, isAdmin, fetchAdminOverview]);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    let active = true;
    fetchAdminOverview()
      .then((res) => {
        if (!active) return;
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setForbidden(false);
        setStats(res.statsPayload);
        setPendingOrgs(res.nextPendingOrgs);
        setOpenFraudReports(res.nextOpenFraud);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Admin Security Center."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, fetchAdminOverview]);

  if (authLoading || (isAdmin && !forbidden && loading)) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
      </div>
    );
  }

  if (forbidden || !isAdmin) {
    return (
      <RoleGateNotice
        title="Admin Security Clearance Required (403)"
        description="You do not have administrator permissions to access the OfferTrust Security Center, organization verification controls, or immutable audit logs."
        requiredRoles="Administrator"
      />
    );
  }

  if (error || !stats) {
    return (
      <ErrorState
        title="Security Center Telemetry Interrupted"
        description={error ?? "Unable to fetch governance metrics."}
        onRetry={handleRetry}
      />
    );
  }

  const timelineItems: TimelineItem[] = stats.recentAuditLogs.map((log) => {
    const targetName =
      typeof log.details?.targetName === "string"
        ? ` — ${log.details.targetName}`
        : "";
    return {
      id: log.id,
      title: `${log.action}${targetName}`,
      description: `${log.actorEmail ?? "System"} • ${log.entityType ?? "system"} ${log.entityId ? `(${log.entityId.slice(0, 8)})` : ""}`,
      timestamp: formatRelativeTime(log.createdAt),
      color: getAuditColor(log.action),
    };
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="suspicious" dot pulse size="sm">
            Trust & Safety Governance
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Admin Security Center
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Monitor pending employer verifications, triage fraud reports, manage user roles, and inspect immutable audit trails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/appeals">
            <Button variant="secondary" size="sm" icon={<FlagIcon size={15} />}>
              Appeals ({stats.appeals.openQueue})
            </Button>
          </Link>
          <Link href="/admin/audit">
            <Button variant="outline" size="sm" icon={<DatabaseIcon size={15} />}>
              Audit Logs
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Required KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/admin/organizations" className="block">
          <Card
            hover
            accent={stats.organizations.pending > 0 ? "amber" : "emerald"}
            className="h-full"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                  Pending Org Verifications
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-amber">
                  {stats.organizations.pending}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber/30 bg-amber/12 text-amber">
                <BuildingIcon size={19} />
              </span>
            </div>
            <p className="mt-3 text-xs text-offwhite/60">
              {stats.organizations.verified} verified • {stats.organizations.incomplete} incomplete • {stats.organizations.revoked} revoked
            </p>
          </Card>
        </Link>

        <Link href="/admin/fraud-reports" className="block">
          <Card
            hover
            accent={stats.fraudReports.pendingQueue > 0 ? "coral" : "none"}
            className="h-full"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                  Open Fraud Reports
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-coral">
                  {stats.fraudReports.pendingQueue}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-coral/30 bg-coral/12 text-coral">
                <ShieldAlertIcon size={19} />
              </span>
            </div>
            <p className="mt-3 text-xs text-offwhite/60">
              {stats.fraudReports.evidence_confirmed} confirmed • {stats.fraudReports.total} total reports
            </p>
          </Card>
        </Link>

        <Link href="/admin/users" className="block">
          <Card hover accent="cyan" className="h-full">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                  Active Users
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                  {stats.users.active}
                  <span className="ml-1.5 text-sm font-normal text-offwhite/50">
                    / {stats.users.total}
                  </span>
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/30 bg-cyan/12 text-cyan">
                <UsersIcon size={19} />
              </span>
            </div>
            <p className="mt-3 text-xs text-offwhite/60">
              {stats.users.inactive} suspended • {stats.recruiters.authorized} authorized recruiters
            </p>
          </Card>
        </Link>

        <Link href="/documents" className="block">
          <Card hover accent="emerald" className="h-full">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                  Total Documents
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-emerald">
                  {stats.documents.total}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald/30 bg-emerald/12 text-emerald">
                <FileTextIcon size={19} />
              </span>
            </div>
            <p className="mt-3 text-xs text-offwhite/60">
              {stats.documents.analyzed} analyzed • {stats.verificationReports.suspicious} suspicious reports
            </p>
          </Card>
        </Link>
      </div>

      {/* Quick Navigation Console Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            href: "/admin/organizations",
            title: "Verify Organizations",
            desc: "Approve, mark incomplete, or revoke employer trust status",
            icon: BuildingIcon,
            badge: `${stats.organizations.pending + stats.organizations.incomplete} queued`,
          },
          {
            href: "/admin/fraud-reports",
            title: "Fraud Triage Queue",
            desc: "Investigate evidence and confirm or reject scam reports",
            icon: ShieldAlertIcon,
            badge: `${stats.fraudReports.pendingQueue} open`,
          },
          {
            href: "/admin/users",
            title: "User Access Control",
            desc: "Manage RBAC roles and suspend or reactivate accounts",
            icon: UsersIcon,
            badge: `${stats.users.total} accounts`,
          },
          {
            href: "/admin/audit",
            title: "Immutable Audit Logs",
            desc: "Search security events and inspect structured JSON payloads",
            icon: ShieldIcon,
            badge: `${stats.auditLogsCount} events`,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className="block">
              <Card hover className="h-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan/25 bg-cyan/10 text-cyan">
                    <Icon size={17} />
                  </span>
                  <Badge variant="neutral" size="sm">
                    {item.badge}
                  </Badge>
                </div>
                <h2 className="mt-3 text-sm font-semibold text-offwhite">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-offwhite/60">
                  {item.desc}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-cyan">
                  <span>Open Console</span>
                  <ArrowRightIcon size={13} />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Urgent Review Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Organizations Queue */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheckIcon size={18} className="text-amber" />
                <span>Organization Verification Queue</span>
              </CardTitle>
              <CardDescription>
                Employers awaiting domain attestation or remediation review
              </CardDescription>
            </div>
            <Link href="/admin/organizations">
              <Button
                variant="ghost"
                size="sm"
                icon={<ArrowRightIcon size={14} />}
                iconPosition="right"
              >
                Review All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {pendingOrgs.length === 0 ? (
              <EmptyState
                title="No pending organization reviews"
                description="All submitted organizations have been verified or decided."
              />
            ) : (
              <div className="space-y-3">
                {pendingOrgs.slice(0, 5).map((org) => (
                  <Link
                    key={org.id}
                    href="/admin/organizations"
                    className="flex items-center justify-between gap-3 rounded-xl border border-offwhite/10 bg-navy/60 p-3.5 transition-colors hover:border-cyan/40 hover:bg-slate/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-offwhite">
                        {org.name}
                      </p>
                      <p className="truncate font-mono text-xs text-offwhite/55">
                        {org.officialDomains.join(", ")}
                      </p>
                    </div>
                    <Badge variant="pending" dot size="sm">
                      {org.verificationStatus}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Open Fraud Reports Queue */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlertIcon size={18} className="text-coral" />
                <span>Urgent Fraud Triage Queue</span>
              </CardTitle>
              <CardDescription>
                Active impersonation and fee-demand reports requiring review
              </CardDescription>
            </div>
            <Link href="/admin/fraud-reports">
              <Button
                variant="ghost"
                size="sm"
                icon={<ArrowRightIcon size={14} />}
                iconPosition="right"
              >
                Triage All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {openFraudReports.length === 0 ? (
              <EmptyState
                title="Fraud triage queue is clear"
                description="No open fraud reports require immediate analyst attention."
              />
            ) : (
              <div className="space-y-3">
                {openFraudReports.slice(0, 5).map((report) => (
                  <Link
                    key={report.id}
                    href="/admin/fraud-reports"
                    className="flex items-center justify-between gap-3 rounded-xl border border-offwhite/10 bg-navy/60 p-3.5 transition-colors hover:border-coral/40 hover:bg-slate/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-offwhite">
                        {report.companyName ||
                          report.emailDomain ||
                          report.reportType.replace(/_/g, " ")}
                      </p>
                      <p className="truncate text-xs text-offwhite/55">
                        {report.reportType.replace(/_/g, " ")} •{" "}
                        {formatRelativeTime(report.createdAt)}
                      </p>
                    </div>
                    <Badge variant={getFraudStatusVariant(report.status)} dot size="sm">
                      {report.status.replace(/_/g, " ")}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Audit Activity */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ActivityIcon size={18} className="text-cyan" />
              <span>Recent Immutable Audit Activity</span>
            </CardTitle>
            <CardDescription>
              Latest administrative, verification, and security events logged across OfferTrust
            </CardDescription>
          </div>
          <Link href="/admin/audit">
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowRightIcon size={14} />}
              iconPosition="right"
            >
              Full Audit Log
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {timelineItems.length === 0 ? (
            <EmptyState
              title="No audit events recorded"
              description="System and governance actions will appear here."
            />
          ) : (
            <Timeline items={timelineItems} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
