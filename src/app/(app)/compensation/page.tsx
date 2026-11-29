"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  Tabs,
  useToast,
} from "@/components/ui";
import {
  ConsentSwitch,
  getConsentStatusBadge,
} from "@/components/privacy/ConsentControls";
import {
  BarChartIcon,
  DollarSignIcon,
  LockIcon,
  PlusIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import type {
  CompensationRecord,
  CompensationType,
  ConsentRecord,
} from "@/lib/db/types";
import { MIN_K_ANONYMITY } from "@/lib/compensation/market-stats";
import { formatCurrency, formatDate } from "@/lib/utils";

interface UserCompRecord extends CompensationRecord {
  consent: ConsentRecord | null;
}

interface RoleBucket {
  jobRole: string;
  count: number;
  minSalary: number;
  maxSalary: number;
  averageMidpoint: number;
  currency: string;
  compensationType: CompensationType;
}

interface IndustryBucket {
  industry: string;
  count: number;
  averageMidpoint: number;
  currency: string;
  compensationType: CompensationType;
}

interface CompensationPayload {
  userRecords: UserCompRecord[];
  marketStats: {
    totalPublicBenchmarks: number;
    medianSalary: number | null;
    averageSalary: number | null;
    currency: string | null;
    byRole: RoleBucket[];
    byIndustry: IndustryBucket[];
  };
}

const PIE_COLORS = [
  "#18D5E5",
  "#32D583",
  "#A78BFA",
  "#F5B942",
  "#F36B72",
  "#60A5FA",
];

const CURRENCY_OPTIONS = [
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "GBP", label: "GBP (£)" },
  { value: "CAD", label: "CAD (C$)" },
  { value: "INR", label: "INR (₹)" },
  { value: "AUD", label: "AUD (A$)" },
];

const TYPE_OPTIONS = [
  { value: "annual", label: "Annual Salary" },
  { value: "monthly", label: "Monthly Rate" },
  { value: "hourly", label: "Hourly Rate" },
];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: Record<string, unknown>;
  }>;
  label?: string;
}

function MarketTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const raw = item?.payload ?? {};
  return (
    <div className="rounded-xl border border-[#19283C] bg-[#101B2D]/95 p-3 text-xs text-[#EAF0F8] shadow-xl backdrop-blur-md">
      <p className="font-semibold text-cyan">
        {label ?? String(raw.industry ?? raw.jobRole ?? "Benchmark")}
      </p>
      {typeof item?.value === "number" && (
        <p className="mt-1 font-mono text-offwhite">
          Avg Midpoint: {formatCurrency(item.value)}
        </p>
      )}
      {typeof raw.count === "number" && (
        <p className="mt-0.5 text-offwhite/65">
          Consented Records: {raw.count}
        </p>
      )}
      {typeof raw.minSalary === "number" && typeof raw.maxSalary === "number" && (
        <p className="mt-0.5 font-mono text-[11px] text-offwhite/60">
          Band: {formatCurrency(raw.minSalary)} – {formatCurrency(raw.maxSalary)}
        </p>
      )}
    </div>
  );
}

export default function CompensationPage() {
  const toast = useToast();

  const [data, setData] = useState<CompensationPayload | null>(null);
  const [consentsMap, setConsentsMap] = useState<Map<string, ConsentRecord>>(
    new Map()
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("my-records");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Add Record Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [jobRole, setJobRole] = useState("");
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [compensationType, setCompensationType] =
    useState<CompensationType>("annual");

  // Market filters
  const [marketSearch, setMarketSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [industryFilter, setIndustryFilter] = useState("all");

  const fetchCompensationData = useCallback(async () => {
    const [compRes, consentRes] = await Promise.all([
      fetch("/api/compensation"),
      fetch("/api/compensation/consent"),
    ]);

    const compJson = await compRes.json();
    if (!compRes.ok || !compJson?.success) {
      throw new Error(
        compJson?.error?.message ?? "Failed to fetch compensation intelligence."
      );
    }

    const nextMap = new Map<string, ConsentRecord>();
    if (consentRes.ok) {
      const consentJson = await consentRes.json();
      const consents = (consentJson?.data?.consents ?? []) as ConsentRecord[];
      for (const c of consents) {
        nextMap.set(c.compensationId, c);
      }
    }

    return {
      nextMap,
      payload: compJson.data as CompensationPayload,
    };
  }, []);

  const loadCompensation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchCompensationData();
      setConsentsMap(result.nextMap);
      setData(result.payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load compensation records."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchCompensationData]);

  useEffect(() => {
    let active = true;
    fetchCompensationData()
      .then((result) => {
        if (!active) return;
        setConsentsMap(result.nextMap);
        setData(result.payload);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load compensation records."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchCompensationData]);

  const resetForm = () => {
    setJobRole("");
    setIndustry("");
    setLocation("");
    setExperienceYears("");
    setCompanyName("");
    setSalaryMin("");
    setSalaryMax("");
    setCurrency("USD");
    setCompensationType("annual");
  };

  const handleCreateRecord = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const minNum = Number(salaryMin);
    const maxNum = Number(salaryMax);
    if (!jobRole.trim()) {
      toast.error("Job role is required", "Please enter the role title.");
      return;
    }
    if (!Number.isFinite(minNum) || !Number.isFinite(maxNum) || maxNum < minNum) {
      toast.error(
        "Invalid salary range",
        "Maximum salary must be greater than or equal to minimum salary."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/compensation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobRole: jobRole.trim(),
          industry: industry.trim() || undefined,
          location: location.trim() || undefined,
          experienceYears: experienceYears ? Number(experienceYears) : undefined,
          companyName: companyName.trim() || undefined,
          salaryMin: minNum,
          salaryMax: maxNum,
          currency,
          compensationType,
          // Strictly private by default
          consent: {
            shareRole: true,
            shareIndustry: true,
            shareLocation: true,
            shareCompany: false,
            shareExperience: true,
            shareSalaryRange: true,
            isAnonymized: true,
            isPublic: false,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to create compensation record."
        );
      }

      toast.success(
        "Compensation record saved",
        "Stored securely in your private vault (not shared publicly)."
      );
      setModalOpen(false);
      resetForm();
      await loadCompensation();
    } catch (err) {
      toast.error(
        "Unable to save record",
        err instanceof Error ? err.message : "Please check your inputs."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConsentUpdate = async (
    compensationId: string,
    consentId: string | undefined,
    patch: Record<string, boolean>,
    feedbackTitle: string
  ) => {
    setUpdatingId(compensationId);
    try {
      const res = await fetch("/api/compensation/consent", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(consentId ? { consentId } : { compensationId }),
          ...patch,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update consent preferences."
        );
      }
      toast.success(feedbackTitle);
      await loadCompensation();
    } catch (err) {
      toast.error(
        "Consent update failed",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const userRecords = useMemo(() => {
    if (!data) return [];
    return data.userRecords.map((rec) => ({
      ...rec,
      consent: consentsMap.get(rec.id) ?? rec.consent,
    }));
  }, [data, consentsMap]);

  const searchLower = marketSearch.trim().toLowerCase();
  const roleFilterOptions = useMemo(
    () => [
      { value: "all", label: "All eligible roles" },
      ...Array.from(new Set(data?.marketStats.byRole.map((item) => item.jobRole) ?? []))
        .sort()
        .map((role) => ({ value: role, label: role })),
    ],
    [data]
  );
  const industryFilterOptions = useMemo(
    () => [
      { value: "all", label: "All eligible industries" },
      ...Array.from(
        new Set(data?.marketStats.byIndustry.map((item) => item.industry) ?? [])
      )
        .sort()
        .map((industry) => ({ value: industry, label: industry })),
    ],
    [data]
  );
  const chartByRole = useMemo(
    () =>
      (data?.marketStats.byRole ?? []).filter(
        (item) =>
          (roleFilter === "all" || item.jobRole === roleFilter) &&
          item.jobRole.toLowerCase().includes(searchLower)
      ).map((item) => ({
        ...item,
        chartLabel: `${item.jobRole} · ${item.currency} ${item.compensationType}`,
      })),
    [data, roleFilter, searchLower]
  );
  const chartByIndustry = useMemo(
    () =>
      (data?.marketStats.byIndustry ?? []).filter(
        (item) =>
          (industryFilter === "all" || item.industry === industryFilter) &&
          item.industry.toLowerCase().includes(searchLower)
      ).map((item) => ({
        ...item,
        chartLabel: `${item.industry} · ${item.currency} ${item.compensationType}`,
      })),
    [data, industryFilter, searchLower]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-lg" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <LoadingSkeleton variant="card" count={2} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Compensation Vault Unavailable"
        description={error ?? "Unable to load compensation intelligence."}
        onRetry={() => void loadCompensation()}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="active" dot size="sm">
            Privacy-by-Default Compensation
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Compensation Intelligence & Vault
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Track your private offer benchmarks and explore anonymized market salary ranges backed by explicit user consent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/consent">
            <Button variant="secondary" size="sm" icon={<LockIcon size={15} />}>
              Consent Vault
            </Button>
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setModalOpen(true)}
            icon={<PlusIcon size={15} />}
          >
            Add Compensation Record
          </Button>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "my-records",
            label: "My Records",
            badge: userRecords.length,
            icon: <LockIcon size={15} />,
            content: (
              <div className="space-y-4">
                {userRecords.length === 0 ? (
                  <EmptyState
                    icon={<DollarSignIcon size={24} />}
                    title="No compensation records yet"
                    description="Add an offer or compensation benchmark to your encrypted private vault. Records remain strictly private unless you explicitly grant consent."
                    action={
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setModalOpen(true)}
                        icon={<PlusIcon size={15} />}
                      >
                        Add Compensation Record
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {userRecords.map((rec) => {
                      const consent = rec.consent;
                      const badge = getConsentStatusBadge(consent);
                      const isBusy = updatingId === rec.id;

                      return (
                        <Card key={rec.id} accent={badge.isRevoked ? "coral" : consent?.isPublic ? "emerald" : "none"}>
                          <div className="flex flex-col gap-4 border-b border-offwhite/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h2 className="text-lg font-semibold text-offwhite">
                                  {rec.jobRole}
                                </h2>
                                <Badge variant={badge.variant} dot size="sm">
                                  {badge.label}
                                </Badge>
                              </div>
                              <p className="text-xs text-offwhite/60">
                                {rec.companyName || "Company withheld"} •{" "}
                                {rec.industry || "General"} •{" "}
                                {rec.location || "Remote / Unspecified"}
                                {rec.experienceYears !== null
                                  ? ` • ${rec.experienceYears} yrs exp`
                                  : ""}
                              </p>
                            </div>

                            <div className="text-left sm:text-right">
                              <p className="font-mono text-lg font-bold text-cyan">
                                {formatCurrency(rec.salaryMin, rec.currency)} –{" "}
                                {formatCurrency(rec.salaryMax, rec.currency)}
                              </p>
                              <p className="font-mono text-[11px] uppercase tracking-wider text-offwhite/50">
                                {rec.compensationType} • Added{" "}
                                {formatDate(rec.createdAt)}
                              </p>
                            </div>
                          </div>

                          {/* Inline Consent Controls */}
                          {consent && (
                            <div className="mt-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono text-[11px] uppercase tracking-wider text-offwhite/55">
                                  Inline Consent Controls
                                </span>
                                {!badge.isRevoked && (
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={isBusy}
                                    onClick={() =>
                                      void handleConsentUpdate(
                                        rec.id,
                                        consent.id,
                                        { revoke: true },
                                        "Consent access revoked immediately"
                                      )
                                    }
                                  >
                                    Revoke Access
                                  </Button>
                                )}
                              </div>

                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                <ConsentSwitch
                                  label="Public Market Data"
                                  description="Include in aggregate stats"
                                  checked={consent.isPublic && !badge.isRevoked}
                                  disabled={isBusy || badge.isRevoked}
                                  onChange={(val) =>
                                    void handleConsentUpdate(
                                      rec.id,
                                      consent.id,
                                      { isPublic: val },
                                      val
                                        ? "Included in anonymized market aggregation"
                                        : "Set to private vault only"
                                    )
                                  }
                                />
                                <ConsentSwitch
                                  label="Anonymized Mode"
                                  description="Strip employer identity"
                                  checked={consent.isAnonymized}
                                  disabled={isBusy || badge.isRevoked}
                                  onChange={(val) =>
                                    void handleConsentUpdate(
                                      rec.id,
                                      consent.id,
                                      { isAnonymized: val },
                                      val
                                        ? "Anonymization enforced"
                                        : "Anonymization disabled"
                                    )
                                  }
                                />
                                <ConsentSwitch
                                  label="Share Company"
                                  description="Only if not anonymized"
                                  checked={consent.shareCompany}
                                  disabled={isBusy || badge.isRevoked}
                                  onChange={(val) =>
                                    void handleConsentUpdate(
                                      rec.id,
                                      consent.id,
                                      { shareCompany: val },
                                      "Company sharing preference updated"
                                    )
                                  }
                                />
                                <ConsentSwitch
                                  label="Share Salary Range"
                                  description="Include min/max band"
                                  checked={consent.shareSalaryRange}
                                  disabled={isBusy || badge.isRevoked}
                                  onChange={(val) =>
                                    void handleConsentUpdate(
                                      rec.id,
                                      consent.id,
                                      { shareSalaryRange: val },
                                      "Salary range preference updated"
                                    )
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            ),
          },
          {
            id: "market-data",
            label: "Anonymized Market Data",
            badge: data.marketStats.totalPublicBenchmarks,
            icon: <BarChartIcon size={15} />,
            content: (
              <div className="space-y-6">
                {/* Explicit Consent Disclaimer */}
                <Card accent="emerald" padding="sm">
                  <div className="flex items-start gap-3">
                    <ShieldCheckIcon
                      size={19}
                      className="mt-0.5 shrink-0 text-emerald"
                    />
                    <p className="text-sm text-offwhite/85">
                      Only active, non-demo consented records contribute. No individual compensation records are exposed, and every published cohort contains at least {MIN_K_ANONYMITY} people.
                    </p>
                  </div>
                </Card>

                {/* Market Summary KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Card accent="cyan">
                    <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                      Records in Eligible Cohorts
                    </p>
                    <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                      {data.marketStats.totalPublicBenchmarks}
                    </p>
                    <p className="mt-1 text-xs text-offwhite/55">
                      Individual records are never returned
                    </p>
                  </Card>
                  <Card accent="emerald">
                    <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                      Median Midpoint
                    </p>
                    <p className="mt-2 font-mono text-3xl font-bold text-emerald">
                      {data.marketStats.medianSalary !== null
                        ? formatCurrency(
                            data.marketStats.medianSalary,
                            data.marketStats.currency ?? "USD"
                          )
                        : "—"}
                    </p>
                    <p className="mt-1 text-xs text-offwhite/55">
                      At least 3 comparable active records
                    </p>
                  </Card>
                  <Card accent="none">
                    <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                      Average Midpoint
                    </p>
                    <p className="mt-2 font-mono text-3xl font-bold text-cyan">
                      {data.marketStats.averageSalary !== null
                        ? formatCurrency(
                            data.marketStats.averageSalary,
                            data.marketStats.currency ?? "USD"
                          )
                        : "—"}
                    </p>
                    <p className="mt-1 text-xs text-offwhite/55">
                      Same currency and pay period only
                    </p>
                  </Card>
                </div>

                {/* Filters */}
                <Card padding="sm">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <SearchBar
                      value={marketSearch}
                      onChange={setMarketSearch}
                      placeholder="Search published roles or industries..."
                    />
                    <Select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      options={roleFilterOptions}
                      aria-label="Filter by role"
                    />
                    <Select
                      value={industryFilter}
                      onChange={(e) => setIndustryFilter(e.target.value)}
                      options={industryFilterOptions}
                      aria-label="Filter by industry"
                    />
                  </div>
                  <p className="mt-2 text-xs text-offwhite/55">
                    Role and industry filters apply to their respective aggregate charts.
                  </p>
                </Card>

                {chartByRole.length === 0 && chartByIndustry.length === 0 ? (
                  <EmptyState
                    icon={<BarChartIcon size={24} />}
                    title="No eligible market aggregates match"
                    description="Each published role or industry group needs at least 3 active, consented non-demo records. Adjust your filters or add consented records."
                  />
                ) : (
                  <>
                    {/* Recharts Visualizations */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                      <Card className="lg:col-span-2">
                        <CardHeader>
                          <CardTitle>Compensation by Role</CardTitle>
                          <CardDescription>
                            Average salary midpoint across consented role benchmarks
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          {chartByRole.length === 0 ? (
                            <p className="py-12 text-center text-xs text-offwhite/55">
                              No role-level salary data available for the current filter.
                            </p>
                          ) : (
                            <div className="h-72 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                  data={chartByRole}
                                  margin={{ top: 10, right: 16, left: 8, bottom: 20 }}
                                >
                                  <XAxis
                                    dataKey="chartLabel"
                                    stroke="#8899AA"
                                    fontSize={11}
                                    tickLine={false}
                                    axisLine={{ stroke: "#19283C" }}
                                  />
                                  <YAxis
                                    stroke="#8899AA"
                                    fontSize={11}
                                    tickLine={false}
                                    axisLine={{ stroke: "#19283C" }}
                                    tickFormatter={(val: number) =>
                                      `${Math.round(val / 1000)}k`
                                    }
                                  />
                                  <Tooltip
                                    content={<MarketTooltip />}
                                    cursor={{ fill: "rgba(24, 213, 229, 0.08)" }}
                                  />
                                  <Bar
                                    dataKey="averageMidpoint"
                                    fill="#18D5E5"
                                    radius={[6, 6, 0, 0]}
                                  />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>Distribution by Industry</CardTitle>
                          <CardDescription>
                            Share of eligible records per industry, currency, and pay period
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          {chartByIndustry.length === 0 ? (
                            <p className="py-12 text-center text-xs text-offwhite/55">
                              No industry breakdown available for this selection.
                            </p>
                          ) : (
                            <div className="space-y-4">
                              <div className="h-56 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <PieChart>
                                    <Pie
                                      data={chartByIndustry}
                                      dataKey="count"
                                      nameKey="chartLabel"
                                      cx="50%"
                                      cy="50%"
                                      innerRadius={48}
                                      outerRadius={80}
                                      paddingAngle={3}
                                    >
                                      {chartByIndustry.map((entry, idx) => (
                                        <Cell
                                          key={entry.chartLabel}
                                          fill={
                                            PIE_COLORS[idx % PIE_COLORS.length]
                                          }
                                        />
                                      ))}
                                    </Pie>
                                    <Tooltip content={<MarketTooltip />} />
                                  </PieChart>
                                </ResponsiveContainer>
                              </div>

                              <div className="space-y-1.5">
                                {chartByIndustry.map((item, idx) => (
                                  <div
                                    key={item.chartLabel}
                                    className="flex items-center justify-between text-xs"
                                  >
                                    <span className="flex items-center gap-2 text-offwhite/80">
                                      <span
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            PIE_COLORS[idx % PIE_COLORS.length],
                                        }}
                                      />
                                      {item.chartLabel}
                                    </span>
                                    <span className="font-mono text-offwhite/65">
                                      {item.count} •{" "}
                                      {formatCurrency(
                                        item.averageMidpoint,
                                        item.currency
                                      )}{" "}
                                      {item.compensationType}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>

                    {/* Only cohort-level aggregates are shown; no person-level rows are returned. */}
                    <Card>
                      <CardHeader>
                        <CardTitle>K-anonymous Salary Cohorts</CardTitle>
                        <CardDescription>
                          Groups smaller than {MIN_K_ANONYMITY} are suppressed. Values are grouped by role or industry, currency, and pay period.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                          <div>
                            <h3 className="mb-2 text-sm font-semibold text-offwhite">
                              By role
                            </h3>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-sm">
                                <caption className="sr-only">
                                  Published salary aggregates by role
                                </caption>
                                <thead className="text-xs text-offwhite/60">
                                  <tr>
                                    <th scope="col" className="py-2 pr-3">Role</th>
                                    <th scope="col" className="py-2 pr-3">Cohort</th>
                                    <th scope="col" className="py-2">Salary band</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {chartByRole.length === 0 ? (
                                    <tr>
                                      <td colSpan={3} className="py-3 text-offwhite/55">
                                        No role cohorts meet the privacy threshold.
                                      </td>
                                    </tr>
                                  ) : chartByRole.map((item) => (
                                    <tr key={`${item.jobRole}-${item.currency}-${item.compensationType}`} className="border-t border-offwhite/10">
                                      <th scope="row" className="py-2 pr-3 font-medium text-offwhite">{item.jobRole}</th>
                                      <td className="py-2 pr-3 text-offwhite/75">{item.count}</td>
                                      <td className="py-2 text-offwhite/75">
                                        {formatCurrency(item.minSalary, item.currency)} – {formatCurrency(item.maxSalary, item.currency)}{" "}
                                        <span className="text-xs text-offwhite/55">{item.compensationType}</span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                          <div>
                            <h3 className="mb-2 text-sm font-semibold text-offwhite">
                              By industry
                            </h3>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-sm">
                                <caption className="sr-only">
                                  Published salary aggregates by industry
                                </caption>
                                <thead className="text-xs text-offwhite/60">
                                  <tr>
                                    <th scope="col" className="py-2 pr-3">Industry</th>
                                    <th scope="col" className="py-2 pr-3">Cohort</th>
                                    <th scope="col" className="py-2">Average midpoint</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {chartByIndustry.length === 0 ? (
                                    <tr>
                                      <td colSpan={3} className="py-3 text-offwhite/55">
                                        No industry cohorts meet the privacy threshold.
                                      </td>
                                    </tr>
                                  ) : chartByIndustry.map((item) => (
                                    <tr key={`${item.industry}-${item.currency}-${item.compensationType}`} className="border-t border-offwhite/10">
                                      <th scope="row" className="py-2 pr-3 font-medium text-offwhite">{item.industry}</th>
                                      <td className="py-2 pr-3 text-offwhite/75">{item.count}</td>
                                      <td className="py-2 text-offwhite/75">
                                        {formatCurrency(item.averageMidpoint, item.currency)}{" "}
                                        <span className="text-xs text-offwhite/55">{item.compensationType}</span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />

      {/* Add Compensation Record Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Private Compensation Record"
        description="Stored privately by default. You can enable or revoke anonymized sharing anytime."
        size="lg"
      >
        <form onSubmit={handleCreateRecord} className="space-y-4">
          <div className="rounded-xl border border-emerald/30 bg-emerald/10 px-4 py-3 text-xs text-emerald">
            Privacy Guarantee: New records default to strictly private (`isPublic: false`, `isAnonymized: true`, `shareCompany: false`).
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Job Role"
              required
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              placeholder="e.g. Senior Security Engineer"
            />
            <Input
              label="Company (Optional)"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Kept private unless shared"
            />
            <Input
              label="Industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. Cloud Infrastructure"
            />
            <Input
              label="Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. San Francisco, CA or Remote"
            />
            <Input
              label="Experience (Years)"
              type="number"
              min={0}
              max={60}
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              placeholder="e.g. 5"
            />
            <Select
              label="Compensation Type"
              value={compensationType}
              onChange={(e) =>
                setCompensationType(e.target.value as CompensationType)
              }
              options={TYPE_OPTIONS}
            />
            <Input
              label="Salary Min"
              type="number"
              min={0}
              required
              value={salaryMin}
              onChange={(e) => setSalaryMin(e.target.value)}
              placeholder="e.g. 145000"
            />
            <Input
              label="Salary Max"
              type="number"
              min={0}
              required
              value={salaryMax}
              onChange={(e) => setSalaryMax(e.target.value)}
              placeholder="e.g. 175000"
            />
            <Select
              label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              options={CURRENCY_OPTIONS}
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={submitting}>
              Save Private Record
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
