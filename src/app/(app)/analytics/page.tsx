"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  DataTable,
  type DataTableColumn,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui";
import {
  ActivityIcon,
  BarChartIcon,
  BuildingIcon,
  FileCheckIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/layout/Icons";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";

interface AnalyticsPayload {
  overview: {
    totalOrganizations: number;
    verifiedOrganizations: number;
    pendingOrganizations: number;
    revokedOrganizations: number;
    totalRecruiters: number;
    authorizedRecruiters: number;
    totalDocuments: number;
    totalVerificationReports: number;
    verifiedOffersCount: number;
    suspiciousOffersCount: number;
    totalFraudReports: number;
    confirmedFraudCount: number;
  };
  verificationBreakdown: Record<string, number>;
  riskDistribution: Record<string, number>;
  fraudTrends: {
    byType: Record<string, number>;
    byStatus: Record<string, number>;
  };
  organizationMetrics: Array<{
    id: string;
    name: string;
    verificationStatus: string;
    industry: string | null;
    officialDomains: string[];
    totalRecruiters: number;
    authorizedRecruiters: number;
    matchedDocuments: number;
    verifiedOffers: number;
    suspiciousOffers: number;
    confirmedThreats: number;
  }>;
}

interface DocumentItem {
  id: string;
  createdAt: string;
  verificationStatus: string | null;
  status: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
}

function ChartTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-offwhite/15 bg-obsidian/95 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md">
      {label && (
        <p className="mb-1.5 font-mono text-[11px] font-semibold text-offwhite">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-offwhite/75">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || "#18D5E5" }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-offwhite">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};

const STATUS_COLORS: Record<string, string> = {
  verified: "#32D583",
  needs_review: "#F5B942",
  unable_to_verify: "#6F829E",
  suspicious: "#F36B72",
};

const RISK_COLORS: Record<string, string> = {
  low: "#32D583",
  medium: "#F5B942",
  high: "#F36B72",
  critical: "#E11D48",
};

function getOrgStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case "verified":
      return "verified";
    case "pending":
    case "incomplete":
      return "pending";
    case "revoked":
    case "expired":
      return "suspicious";
    default:
      return "neutral";
  }
}

export default function AnalyticsPage() {
  const { isLoading: authLoading, hasRole } = useAuth();
  const isAuthorizedRole = hasRole(["hr", "company", "admin"]);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalyticsData = useCallback(async () => {
    const [analyticsRes, docsRes] = await Promise.all([
      fetch("/api/analytics"),
      fetch("/api/documents?limit=100"),
    ]);

    const analyticsJson = await analyticsRes.json();
    if (!analyticsRes.ok || !analyticsJson.success) {
      throw new Error(
        analyticsJson?.error?.message ?? "Failed to load trust analytics."
      );
    }

    let docs: DocumentItem[] = [];
    if (docsRes.ok) {
      const docsJson = await docsRes.json();
      const docList = docsJson?.data?.items ?? docsJson?.data ?? [];
      if (Array.isArray(docList)) {
        docs = docList as DocumentItem[];
      }
    }

    return {
      analyticsPayload: analyticsJson.data as AnalyticsPayload,
      docs,
    };
  }, []);

  const handleRetry = useCallback(() => {
    if (authLoading || !isAuthorizedRole) return;
    setLoading(true);
    setError(null);
    fetchAnalyticsData()
      .then(({ analyticsPayload, docs }) => {
        setAnalytics(analyticsPayload);
        setDocuments(docs);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load analytics stream."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [authLoading, isAuthorizedRole, fetchAnalyticsData]);

  useEffect(() => {
    if (authLoading || !isAuthorizedRole) return;
    let active = true;
    fetchAnalyticsData()
      .then(({ analyticsPayload, docs }) => {
        if (!active) return;
        setAnalytics(analyticsPayload);
        setDocuments(docs);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load analytics stream."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAuthorizedRole, fetchAnalyticsData]);

  const verificationData = useMemo(() => {
    if (!analytics) return [];
    const labels: Record<string, string> = {
      verified: "Verified",
      needs_review: "Needs Review",
      unable_to_verify: "Unverified",
      suspicious: "Suspicious",
    };
    return Object.entries(analytics.verificationBreakdown).map(([key, value]) => ({
      key,
      name: labels[key] ?? key,
      value,
      color: STATUS_COLORS[key] ?? "#18D5E5",
    }));
  }, [analytics]);

  const riskData = useMemo(() => {
    if (!analytics) return [];
    return ["low", "medium", "high", "critical"].map((level) => ({
      level: level.charAt(0).toUpperCase() + level.slice(1),
      key: level,
      count: analytics.riskDistribution[level] ?? 0,
      color: RISK_COLORS[level] ?? "#18D5E5",
    }));
  }, [analytics]);

  const fraudTypeData = useMemo(() => {
    if (!analytics) return [];
    return Object.entries(analytics.fraudTrends.byType)
      .map(([type, count]) => ({
        type: type
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase()),
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [analytics]);

  const monthlyVolumeData = useMemo(() => {
    const now = new Date();
    const buckets: Array<{
      key: string;
      month: string;
      verified: number;
      flagged: number;
      total: number;
    }> = [];

    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      });
      buckets.push({ key, month: label, verified: 0, flagged: 0, total: 0 });
    }

    const bucketByKey = new Map(buckets.map((b) => [b.key, b]));
    for (const doc of documents) {
      const dt = new Date(doc.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
      const bucket = bucketByKey.get(key);
      if (!bucket) continue;
      bucket.total += 1;
      if (doc.verificationStatus === "verified") {
        bucket.verified += 1;
      } else if (
        doc.verificationStatus === "suspicious" ||
        doc.verificationStatus === "needs_review"
      ) {
        bucket.flagged += 1;
      }
    }

    // If non-admin user has zero own documents, anchor latest month to org-visible report breakdown
    const totalFromDocs = buckets.reduce((acc, b) => acc + b.total, 0);
    if (totalFromDocs === 0 && analytics) {
      const latest = buckets[buckets.length - 1];
      if (latest) {
        latest.verified = analytics.overview.verifiedOffersCount;
        latest.flagged =
          (analytics.verificationBreakdown.suspicious ?? 0) +
          (analytics.verificationBreakdown.needs_review ?? 0);
        latest.total = analytics.overview.totalVerificationReports;
      }
    }

    return buckets;
  }, [documents, analytics]);

  type OrgMetricRow = AnalyticsPayload["organizationMetrics"][number];

  const orgColumns: DataTableColumn<OrgMetricRow>[] = [
    {
      key: "name",
      header: "Organization",
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <Link href={`/organizations/${r.id}`} className="group block">
          <p className="font-semibold text-offwhite group-hover:text-cyan">
            {r.name}
          </p>
          <p className="font-mono text-[11px] text-offwhite/50">
            {r.officialDomains.join(", ") || "No domain"}
          </p>
        </Link>
      ),
    },
    {
      key: "verificationStatus",
      header: "Trust Status",
      sortable: true,
      render: (r) => (
        <Badge variant={getOrgStatusVariant(r.verificationStatus)} dot size="sm">
          {r.verificationStatus}
        </Badge>
      ),
    },
    {
      key: "authorizedRecruiters",
      header: "Recruiters",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="font-mono text-xs text-offwhite/85">
          {r.authorizedRecruiters}/{r.totalRecruiters}
        </span>
      ),
    },
    {
      key: "verifiedOffers",
      header: "Verified Offers",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-emerald">
          {r.verifiedOffers}
        </span>
      ),
    },
    {
      key: "suspiciousOffers",
      header: "Flagged",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-amber">
          {r.suspiciousOffers}
        </span>
      ),
    },
    {
      key: "confirmedThreats",
      header: "Confirmed Threats",
      align: "right",
      sortable: true,
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-coral">
          {r.confirmedThreats}
        </span>
      ),
    },
  ];

  if (authLoading || (isAuthorizedRole && loading)) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <LoadingSkeleton variant="chart" />
          <LoadingSkeleton variant="chart" />
        </div>
      </div>
    );
  }

  if (!isAuthorizedRole) {
    return (
      <RoleGateNotice
        title="Trust Analytics Access Restricted"
        description="Offer verification telemetry, risk distributions, and organization threat metrics are available only to HR, Company, and Admin accounts."
        requiredRoles="HR / Company / Admin"
        secondaryHref="/organizations"
        secondaryLabel="Browse Verified Organizations"
      />
    );
  }

  if (error || !analytics) {
    return (
      <ErrorState
        title="Analytics Engine Unavailable"
        description={error ?? "Unable to compute organization trust analytics."}
        onRetry={handleRetry}
      />
    );
  }

  const { overview } = analytics;
  const verifiedRate =
    overview.totalVerificationReports > 0
      ? Math.round(
          (overview.verifiedOffersCount / overview.totalVerificationReports) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="active" dot pulse size="sm">
            Trust Network Telemetry
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Verification & Risk Analytics
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Real-time verification outcomes, offer risk distribution, monthly scan throughput, and organization trust posture.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/hr">
            <Button variant="secondary" size="sm" icon={<BuildingIcon size={15} />}>
              HR Operations
            </Button>
          </Link>
          <Link href="/recruiters">
            <Button variant="outline" size="sm" icon={<UsersIcon size={15} />}>
              Recruiter Roster
            </Button>
          </Link>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card accent="cyan">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Verification Reports
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                {overview.totalVerificationReports}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/30 bg-cyan/12 text-cyan">
              <FileCheckIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            Across {overview.totalDocuments} indexed offer documents
          </p>
        </Card>

        <Card accent="emerald">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Verified Offer Rate
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-emerald">
                {verifiedRate}%
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald/30 bg-emerald/12 text-emerald">
              <ShieldCheckIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            {overview.verifiedOffersCount} cryptographically verified offers
          </p>
        </Card>

        <Card accent={overview.suspiciousOffersCount > 0 ? "coral" : "none"}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Suspicious Offers
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-coral">
                {overview.suspiciousOffersCount}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-coral/30 bg-coral/12 text-coral">
              <ShieldAlertIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            {overview.confirmedFraudCount} confirmed fraud advisories
          </p>
        </Card>

        <Card accent="amber">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Authorized Recruiters
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                {overview.authorizedRecruiters}
                <span className="ml-1.5 text-sm font-normal text-offwhite/50">
                  / {overview.totalRecruiters}
                </span>
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber/30 bg-amber/12 text-amber">
              <UsersIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            {overview.verifiedOrganizations}/{overview.totalOrganizations} organizations verified
          </p>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Verification Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheckIcon size={18} className="text-emerald" />
              <span>Verification Status Breakdown</span>
            </CardTitle>
            <CardDescription>
              Distribution of final authenticity verdicts across scanned offers
            </CardDescription>
          </CardHeader>
          <CardContent>
            {verificationData.every((d) => d.value === 0) ? (
              <EmptyState
                title="No verification reports yet"
                description="Run offer verification scans to populate status telemetry."
              />
            ) : (
              <div className="h-72 w-full">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={verificationData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={92}
                        paddingAngle={3}
                        stroke="rgba(8, 13, 24, 0.9)"
                        strokeWidth={2}
                      >
                        {verificationData.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend
                        verticalAlign="bottom"
                        height={32}
                        wrapperStyle={{ fontSize: "12px", color: "#EAF0F8" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Risk Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChartIcon size={18} className="text-cyan" />
              <span>Offer Risk Distribution</span>
            </CardTitle>
            <CardDescription>
              Forensic risk scoring buckets across analyzed offer documents
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={riskData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(234, 240, 248, 0.08)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="level"
                      stroke="#6F829E"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      stroke="#6F829E"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      content={<ChartTooltip />}
                      cursor={{ fill: "rgba(24, 213, 229, 0.06)" }}
                    />
                    <Bar dataKey="count" name="Documents" radius={[8, 8, 0, 0]}>
                      {riskData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Monthly Verification Volume */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ActivityIcon size={18} className="text-cyan" />
              <span>Monthly Verification Volume</span>
            </CardTitle>
            <CardDescription>
              6-month offer scan volume comparing verified vs flagged documents
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlyVolumeData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="gradVerified" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#32D583" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#32D583" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradFlagged" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F36B72" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#F36B72" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(234, 240, 248, 0.08)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      stroke="#6F829E"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      stroke="#6F829E"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      height={28}
                      wrapperStyle={{ fontSize: "12px" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="verified"
                      name="Verified"
                      stroke="#32D583"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gradVerified)"
                    />
                    <Area
                      type="monotone"
                      dataKey="flagged"
                      name="Flagged / Review"
                      stroke="#F36B72"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gradFlagged)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Fraud Trends by Type */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlertIcon size={18} className="text-coral" />
              <span>Fraud Reports by Category</span>
            </CardTitle>
            <CardDescription>
              Reported impersonation and scam vectors observed across the network
            </CardDescription>
          </CardHeader>
          <CardContent>
            {fraudTypeData.length === 0 ? (
              <EmptyState
                title="No fraud incidents recorded"
                description="Fraud threat trends will appear here once reports are submitted."
              />
            ) : (
              <div className="h-72 w-full">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={fraudTypeData}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 24, bottom: 5 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(234, 240, 248, 0.08)"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        stroke="#6F829E"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="type"
                        width={130}
                        stroke="#EAF0F8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: "rgba(243, 107, 114, 0.08)" }}
                      />
                      <Bar
                        dataKey="count"
                        name="Reports"
                        fill="#18D5E5"
                        radius={[0, 6, 6, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Organization Metrics Table */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Trust Posture Matrix</CardTitle>
          <CardDescription>
            Per-employer breakdown of authorized recruiters, verified offer letters, and confirmed brand threats
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={analytics.organizationMetrics}
            columns={orgColumns}
            rowKey={(row) => row.id}
            pageSize={8}
            initialSortKey="verifiedOffers"
            initialSortDirection="desc"
            emptyTitle="No organizations in registry"
          />
        </CardContent>
      </Card>
    </div>
  );
}
