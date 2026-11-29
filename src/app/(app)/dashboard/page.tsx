"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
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
  BellIcon,
  BuildingIcon,
  DollarSignIcon,
  FileCheckIcon,
  FileTextIcon,
  ScanIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "@/components/layout/Icons";
import { cn, formatDate, formatRelativeTime } from "@/lib/utils";

interface DashboardStatsPayload {
  stats: {
    totalDocuments: number;
    analyzedDocuments: number;
    verifiedDocuments: number;
    flaggedDocuments: number;
    totalFraudReports: number;
    activeFraudReports: number;
    confirmedFraudReports: number;
    verifiedOrganizations: number;
    totalOrganizations: number;
    compensationRecordsCount: number;
    unreadNotificationsCount: number;
  };
  recentDocuments: Array<{
    id: string;
    fileName: string;
    status: string;
    companyName: string | null;
    jobTitle: string | null;
    createdAt: string;
    reportId: string | null;
    reportCode: string | null;
    reportStatus: string | null;
    riskScore: number | null;
    riskLevel: string | null;
    extractedCompanyName: string | null;
    extractedJobTitle: string | null;
  }>;
  recentActivity: Array<{
    id: string;
    type: "verification" | "document" | "fraud_report" | "audit";
    title: string;
    description: string;
    timestamp: string;
    status: string;
    link: string | null;
  }>;
  unreadNotifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    link: string | null;
    isRead: boolean;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    link: string | null;
    isRead: boolean;
    createdAt: string;
  }>;
}

function getReportBadge(status: string | null): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "verified":
      return { label: "Verified", variant: "verified" };
    case "suspicious":
      return { label: "Suspicious", variant: "suspicious" };
    case "needs_review":
      return { label: "Needs Review", variant: "pending" };
    case "unable_to_verify":
      return { label: "Unverified", variant: "neutral" };
    case "analyzed":
      return { label: "Analyzed", variant: "active" };
    default:
      return { label: "Processing", variant: "pending" };
  }
}

function getActivityDotColor(status: string): TimelineItem["color"] {
  if (
    status === "verified" ||
    status === "evidence_confirmed" ||
    status === "resolved"
  ) {
    return "emerald";
  }
  if (status === "suspicious" || status === "rejected") {
    return "coral";
  }
  if (
    status === "needs_review" ||
    status === "under_investigation" ||
    status === "submitted" ||
    status === "pending_review"
  ) {
    return "amber";
  }
  return "cyan";
}

export default function DashboardPage() {
  const { user, role } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [data, setData] = useState<DashboardStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    const res = await fetch("/api/dashboard/stats");
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json?.error?.message ?? "Failed to load dashboard telemetry."
      );
    }
    return json.data as DashboardStatsPayload;
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchDashboardData();
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard intelligence."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    let active = true;
    fetchDashboardData()
      .then((payload) => {
        if (active) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load dashboard intelligence."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <LoadingSkeleton variant="card" count={1} className="lg:col-span-2" />
          <LoadingSkeleton variant="card" count={1} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Dashboard Telemetry Offline"
        description={error ?? "Unable to synchronize your workspace metrics."}
        onRetry={loadDashboard}
      />
    );
  }

  const { stats, recentDocuments, recentActivity, notifications } = data;

  const statCards = [
    {
      label: "Offers Analyzed",
      value: stats.totalDocuments,
      subtext: `${stats.verifiedDocuments} verified • ${stats.flaggedDocuments} flagged`,
      icon: FileCheckIcon,
      accent: "cyan" as const,
      iconClass: "bg-cyan/12 border-cyan/30 text-cyan",
      href: "/documents",
    },
    {
      label: "Verified Employers",
      value: stats.verifiedOrganizations,
      subtext: `${stats.totalOrganizations} organizations in trust registry`,
      icon: BuildingIcon,
      accent: "emerald" as const,
      iconClass: "bg-emerald/12 border-emerald/30 text-emerald",
      href: "/organizations",
    },
    {
      label: "Fraud Reports Filed",
      value: stats.totalFraudReports,
      subtext: `${stats.activeFraudReports} active • ${stats.confirmedFraudReports} confirmed`,
      icon: ShieldAlertIcon,
      accent: stats.activeFraudReports > 0 ? ("amber" as const) : ("none" as const),
      iconClass: "bg-amber/12 border-amber/30 text-amber",
      href: "/fraud-reports",
    },
    {
      label: "Unread Security Alerts",
      value: stats.unreadNotificationsCount,
      subtext: `${stats.compensationRecordsCount} private compensation records`,
      icon: BellIcon,
      accent: stats.unreadNotificationsCount > 0 ? ("coral" as const) : ("none" as const),
      iconClass: "bg-coral/12 border-coral/30 text-coral",
      href: "/notifications",
    },
  ];

  const timelineItems: TimelineItem[] = recentActivity.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    timestamp: formatRelativeTime(item.timestamp),
    color: getActivityDotColor(item.status),
    meta: item.link ? (
      <Link
        href={item.link}
        className="inline-flex items-center gap-1 text-xs font-medium text-cyan hover:underline"
      >
        <span>Inspect record</span>
        <ArrowRightIcon size={12} />
      </Link>
    ) : undefined,
  }));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <Badge variant="active" dot pulse size="sm">
              Zero-Trust Telemetry
            </Badge>
            {role && (
              <span className="font-mono text-xs uppercase tracking-wider text-offwhite/50">
                {role} workspace
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Welcome back, {user?.firstName ?? user?.name ?? "Member"}
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Monitor offer letter verifications, employer authenticity signals, and active fraud advisories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/fraud-reports/new">
            <Button variant="secondary" icon={<ShieldAlertIcon size={16} />}>
              Report Fraud
            </Button>
          </Link>
          <Link href="/verify">
            <Button variant="primary" icon={<ScanIcon size={16} />}>
              Verify Offer Letter
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Animated Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.28,
                delay: prefersReducedMotion ? 0 : index * 0.06,
              }}
            >
              <Link href={card.href} className="block h-full">
                <Card hover accent={card.accent} className="h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                        {card.label}
                      </p>
                      <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                        {card.value}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl border",
                        card.iconClass
                      )}
                    >
                      <Icon size={19} />
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-offwhite/60">{card.subtext}</p>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Quick Actions Banner */}
      <Card accent="cyan" padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan/15 text-cyan">
              <SparklesIcon size={18} />
            </span>
            <div>
              <p className="text-sm font-semibold text-offwhite">
                Instant Offer Authenticity Pipeline
              </p>
              <p className="text-xs text-offwhite/60">
                Cross-check recruiter email domains, PDF metadata tampering, and market salary bands in seconds.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/organizations">
              <Button variant="ghost" size="sm" icon={<BuildingIcon size={15} />}>
                Org Directory
              </Button>
            </Link>
            <Link href="/compensation">
              <Button variant="ghost" size="sm" icon={<DollarSignIcon size={15} />}>
                Benchmarks
              </Button>
            </Link>
            <Link href="/verify">
              <Button variant="outline" size="sm" icon={<ArrowRightIcon size={15} />} iconPosition="right">
                Start Scan
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Main Grid: Recent Documents + Activity Timeline & Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Documents */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileTextIcon size={18} className="text-cyan" />
                <span>Recent Offer Documents</span>
              </CardTitle>
              <CardDescription>
                Latest offer letters scanned in your encrypted vault
              </CardDescription>
            </div>
            <Link href="/documents">
              <Button variant="ghost" size="sm" icon={<ArrowRightIcon size={14} />} iconPosition="right">
                View all
              </Button>
            </Link>
          </CardHeader>

          <CardContent>
            {recentDocuments.length === 0 ? (
              <EmptyState
                title="No offer documents scanned yet"
                description="Upload a PDF or offer text to run domain verification, metadata forensics, and duplicate fingerprint checks."
                action={
                  <Link href="/verify">
                    <Button variant="primary" size="sm" icon={<ScanIcon size={15} />}>
                      Scan First Offer
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {recentDocuments.map((doc) => {
                  const badge = getReportBadge(doc.reportStatus ?? doc.status);
                  return (
                    <Link
                      key={doc.id}
                      href={`/verify/${doc.id}`}
                      className="group flex flex-col gap-3 rounded-xl border border-offwhite/10 bg-navy/60 p-4 transition-all hover:border-cyan/40 hover:bg-slate/50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-offwhite group-hover:text-cyan">
                            {doc.extractedJobTitle || doc.jobTitle || doc.fileName}
                          </span>
                          {doc.reportCode && (
                            <span className="rounded bg-slate px-1.5 py-0.5 font-mono text-[10px] text-offwhite/70">
                              {doc.reportCode}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-offwhite/60">
                          {doc.extractedCompanyName || doc.companyName || "Unknown Employer"} •{" "}
                          {doc.fileName} • {formatDate(doc.createdAt)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        {doc.riskScore !== null && (
                          <span className="font-mono text-xs text-offwhite/65">
                            Risk:{" "}
                            <strong
                              className={cn(
                                doc.riskScore >= 70
                                  ? "text-coral"
                                  : doc.riskScore >= 40
                                    ? "text-amber"
                                    : "text-emerald"
                              )}
                            >
                              {doc.riskScore}/100
                            </strong>
                          </span>
                        )}
                        <Badge variant={badge.variant} dot size="sm">
                          {badge.label}
                        </Badge>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notifications Preview */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BellIcon size={18} className="text-cyan" />
                <span>Security Alerts</span>
              </CardTitle>
              <CardDescription>
                {stats.unreadNotificationsCount} unread alerts
              </CardDescription>
            </div>
            <Link href="/notifications">
              <Button variant="ghost" size="sm">
                All
              </Button>
            </Link>
          </CardHeader>

          <CardContent>
            {notifications.length === 0 ? (
              <div className="rounded-xl border border-offwhite/10 bg-navy/50 px-4 py-8 text-center text-xs text-offwhite/55">
                All trust signals are nominal. No active notifications.
              </div>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((notif) => (
                  <Link
                    key={notif.id}
                    href={notif.link || "/notifications"}
                    className={cn(
                      "block rounded-xl border p-3 transition-colors hover:border-cyan/35",
                      notif.isRead
                        ? "border-offwhite/8 bg-navy/45"
                        : "border-cyan/30 bg-cyan/[0.06]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-offwhite">
                        {notif.title}
                      </p>
                      {!notif.isRead && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan" />
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-offwhite/65">
                      {notif.message}
                    </p>
                    <p className="mt-1.5 font-mono text-[10px] text-offwhite/40">
                      {formatRelativeTime(notif.createdAt)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Timeline */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ActivityIcon size={18} className="text-emerald" />
              <span>Recent Trust Activity</span>
            </CardTitle>
            <CardDescription>
              Chronological audit trail of verifications, uploads, and reports
            </CardDescription>
          </div>
          <ShieldCheckIcon size={18} className="text-offwhite/35" />
        </CardHeader>
        <CardContent>
          {timelineItems.length === 0 ? (
            <EmptyState
              title="No recent activity yet"
              description="Activity appears here as you scan offer letters, verify companies, or submit fraud reports."
            />
          ) : (
            <Timeline items={timelineItems} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
