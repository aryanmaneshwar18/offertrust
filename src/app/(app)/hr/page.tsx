"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  ProgressBar,
} from "@/components/ui";
import {
  ArrowRightIcon,
  BarChartIcon,
  BuildingIcon,
  FlagIcon,
  GlobeIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UsersIcon,
} from "@/components/layout/Icons";
import { OfferReferenceGenerator } from "@/components/hr/OfferReferenceGenerator";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";
import { formatDate } from "@/lib/utils";

interface OrgSummary {
  id: string;
  name: string;
  website: string | null;
  officialDomains: string[];
  industry: string | null;
  verificationStatus: string;
  verificationMethod: string | null;
  verifiedAt: string | null;
  registeredBy: string | null;
  authorizedRecruitersCount?: number;
  advisoryCount?: number;
}

interface RecruiterSummary {
  id: string;
  organizationId: string | null;
  name: string;
  email: string;
  title: string | null;
  isAuthorized: boolean;
  organizationName: string | null;
}

interface AnalyticsOverview {
  totalOrganizations: number;
  verifiedOrganizations: number;
  totalRecruiters: number;
  authorizedRecruiters: number;
  verifiedOffersCount: number;
  suspiciousOffersCount: number;
}

function getVerificationBadge(status: string): {
  label: string;
  variant: BadgeVariant;
  accent: "emerald" | "amber" | "coral" | "none";
} {
  switch (status) {
    case "verified":
      return { label: "Verified Employer", variant: "verified", accent: "emerald" };
    case "pending":
      return { label: "Pending Review", variant: "pending", accent: "amber" };
    case "incomplete":
      return { label: "Action Required", variant: "pending", accent: "amber" };
    case "revoked":
      return { label: "Revoked", variant: "suspicious", accent: "coral" };
    case "expired":
      return { label: "Expired", variant: "suspicious", accent: "coral" };
    default:
      return { label: "Unverified", variant: "neutral", accent: "none" };
  }
}

export default function HrOperationsPage() {
  const { user, isLoading: authLoading, hasRole } = useAuth();
  const isAuthorizedRole = hasRole(["hr", "company", "admin"]);

  const [organizations, setOrganizations] = useState<OrgSummary[]>([]);
  const [recruiters, setRecruiters] = useState<RecruiterSummary[]>([]);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchWorkspace = useCallback(async () => {
    const [orgRes, recRes, analyticsRes] = await Promise.all([
      fetch("/api/organizations"),
      fetch("/api/recruiters"),
      fetch("/api/analytics"),
    ]);

    const [orgJson, recJson, analyticsJson] = await Promise.all([
      orgRes.json(),
      recRes.json(),
      analyticsRes.json(),
    ]);

    if (!orgRes.ok || !orgJson.success) {
      throw new Error(
        orgJson?.error?.message ??
          "Failed to load organization verification status."
      );
    }
    if (!recRes.ok || !recJson.success) {
      throw new Error(
        recJson?.error?.message ?? "Failed to load authorized recruiters."
      );
    }

    return {
      orgs: (orgJson.data.organizations ?? []) as OrgSummary[],
      recs: (recJson.data.recruiters ?? []) as RecruiterSummary[],
      ov:
        analyticsRes.ok && analyticsJson.success
          ? ((analyticsJson.data.overview ?? null) as AnalyticsOverview | null)
          : null,
    };
  }, []);

  const handleRetry = useCallback(() => {
    if (authLoading || !isAuthorizedRole) return;
    setLoading(true);
    setError(null);
    fetchWorkspace()
      .then(({ orgs, recs, ov }) => {
        setOrganizations(orgs);
        setRecruiters(recs);
        setOverview(ov);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load HR operations data."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [authLoading, isAuthorizedRole, fetchWorkspace]);

  useEffect(() => {
    if (authLoading || !isAuthorizedRole) return;
    let active = true;
    fetchWorkspace()
      .then(({ orgs, recs, ov }) => {
        if (!active) return;
        setOrganizations(orgs);
        setRecruiters(recs);
        setOverview(ov);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load HR operations data."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAuthorizedRole, fetchWorkspace]);

  const primaryOrg = useMemo(() => {
    if (organizations.length === 0) return null;
    const owned = user?.id
      ? organizations.find((o) => o.registeredBy === user.id)
      : undefined;
    return (
      owned ??
      organizations.find((o) => o.verificationStatus === "verified") ??
      organizations[0]
    );
  }, [organizations, user]);

  const recruiterStats = useMemo(() => {
    const scoped = primaryOrg
      ? recruiters.filter((r) => r.organizationId === primaryOrg.id)
      : recruiters;
    const authorized = scoped.filter((r) => r.isAuthorized).length;
    const pending = scoped.length - authorized;
    const pct = scoped.length > 0 ? Math.round((authorized / scoped.length) * 100) : 0;
    return { total: scoped.length, authorized, pending, pct };
  }, [recruiters, primaryOrg]);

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
        <LoadingSkeleton variant="card" count={2} />
      </div>
    );
  }

  if (!isAuthorizedRole) {
    return (
      <RoleGateNotice
        title="HR & Company Workspace Restricted"
        description="This operations portal is reserved for verified HR teams, company administrators, and Trust & Safety personnel."
        requiredRoles="HR / Company / Admin"
        secondaryHref="/recruiters"
        secondaryLabel="Open Recruiter Lookup"
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="HR Operations Center Offline"
        description={error}
        onRetry={handleRetry}
      />
    );
  }

  const primaryBadge = primaryOrg
    ? getVerificationBadge(primaryOrg.verificationStatus)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="active" dot pulse size="sm">
            Employer Trust Operations
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            HR & Company Operations Center
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Manage organization domain attestation, authorize hiring personnel, and issue verified offer codes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/recruiters">
            <Button variant="secondary" icon={<UserCheckIcon size={16} />}>
              Recruiter Directory
            </Button>
          </Link>
          <Link href="/analytics">
            <Button variant="primary" icon={<BarChartIcon size={16} />}>
              Trust Analytics
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card accent={primaryBadge?.accent ?? "none"}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Company Status
              </p>
              <p className="mt-2 text-xl font-bold text-offwhite">
                {primaryOrg?.name ?? "No Organization"}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald/30 bg-emerald/12 text-emerald">
              <BuildingIcon size={19} />
            </span>
          </div>
          {primaryBadge && (
            <div className="mt-3">
              <Badge variant={primaryBadge.variant} dot size="sm">
                {primaryBadge.label}
              </Badge>
            </div>
          )}
        </Card>

        <Card accent="cyan">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Authorized Recruiters
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                {recruiterStats.authorized}
                <span className="ml-1.5 text-sm font-normal text-offwhite/50">
                  / {recruiterStats.total}
                </span>
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/30 bg-cyan/12 text-cyan">
              <UsersIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            {recruiterStats.pending} pending or revoked in scope
          </p>
        </Card>

        <Card accent="emerald">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Verified Offers (Network)
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-emerald">
                {overview?.verifiedOffersCount ?? 0}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald/30 bg-emerald/12 text-emerald">
              <ShieldCheckIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            {overview?.verifiedOrganizations ?? 0} verified organizations total
          </p>
        </Card>

        <Card accent={overview && overview.suspiciousOffersCount > 0 ? "coral" : "none"}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Flagged Impersonations
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-coral">
                {overview?.suspiciousOffersCount ?? 0}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-coral/30 bg-coral/12 text-coral">
              <ShieldAlertIcon size={19} />
            </span>
          </div>
          <p className="mt-3 text-xs text-offwhite/60">
            Monitor anomalies in Trust Analytics
          </p>
        </Card>
      </div>

      {/* Main Split: Organization Verification Card + Quick Links */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" accent={primaryBadge?.accent ?? "none"}>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheckIcon size={18} className="text-cyan" />
                <span>Organization Verification Posture</span>
              </CardTitle>
              <CardDescription className="mt-1">
                DNS domain ownership, attestation state, and authorized sender coverage.
              </CardDescription>
            </div>
            {primaryOrg && (
              <Link href={`/organizations/${primaryOrg.id}`}>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<ArrowRightIcon size={14} />}
                  iconPosition="right"
                >
                  Inspect Record
                </Button>
              </Link>
            )}
          </CardHeader>

          <CardContent className="space-y-5">
            {!primaryOrg ? (
              <EmptyState
                title="No organization registered yet"
                description="Register your organization and official email domains so candidates can verify your offers."
                action={
                  <Link href="/organizations">
                    <Button variant="primary" size="sm">
                      Register Organization
                    </Button>
                  </Link>
                }
              />
            ) : (
              <>
                <div className="rounded-xl border border-offwhite/10 bg-obsidian/65 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-offwhite">
                        {primaryOrg.name}
                      </h3>
                      <p className="text-xs text-offwhite/60">
                        {primaryOrg.industry || "Registered Employer"} • Method:{" "}
                        <span className="font-mono text-offwhite/85">
                          {primaryOrg.verificationMethod || "domain"}
                        </span>
                      </p>
                    </div>
                    {primaryBadge && (
                      <Badge variant={primaryBadge.variant} dot size="md">
                        {primaryBadge.label}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {primaryOrg.officialDomains.map((domain) => (
                      <span
                        key={domain}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan/25 bg-cyan/8 px-2.5 py-1 font-mono text-xs text-cyan"
                      >
                        <GlobeIcon size={12} />
                        {domain}
                      </span>
                    ))}
                  </div>

                  <p className="mt-3 font-mono text-xs text-offwhite/50">
                    {primaryOrg.verifiedAt
                      ? `Verified on ${formatDate(primaryOrg.verifiedAt)}`
                      : "Awaiting final domain/compliance sign-off"}
                  </p>
                </div>

                <ProgressBar
                  value={recruiterStats.pct}
                  label="Recruiter Roster Authorization Coverage"
                  color={recruiterStats.pct >= 80 ? "emerald" : "amber"}
                />

                {primaryOrg.verificationStatus !== "verified" && (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber/35 bg-amber/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-offwhite/85">
                      Need to dispute a verification status or submit corrected DNS/registration evidence?
                    </p>
                    <Link href="/appeals">
                      <Button variant="outline" size="sm" icon={<FlagIcon size={14} />}>
                        Submit Appeal
                      </Button>
                    </Link>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Quick Navigation Card */}
        <Card>
          <CardHeader>
            <CardTitle>Operations Shortcuts</CardTitle>
            <CardDescription>
              Jump directly to governance and analytics tools
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                href: "/recruiters",
                title: "Manage Recruiter Roster",
                desc: "Add, authorize, or revoke recruiting team members",
                icon: UserCheckIcon,
              },
              {
                href: "/analytics",
                title: "Trust & Verification Analytics",
                desc: "Inspect verification breakdowns and fraud trends",
                icon: BarChartIcon,
              },
              {
                href: "/organizations",
                title: "Organizations Registry",
                desc: "View verified employer profiles and domain bindings",
                icon: BuildingIcon,
              },
              {
                href: "/appeals",
                title: "Correction & Appeal Requests",
                desc: "Submit remediation proof or review appeal status",
                icon: FlagIcon,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-offwhite/10 bg-navy/60 p-3.5 transition-all hover:border-cyan/40 hover:bg-slate/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-offwhite/12 bg-obsidian/70 text-cyan">
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-offwhite group-hover:text-cyan">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-offwhite/55">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowRightIcon
                    size={15}
                    className="shrink-0 text-offwhite/40 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan"
                  />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Offer Reference Generator */}
      <OfferReferenceGenerator
        organizations={organizations}
        recruiters={recruiters}
        defaultOrgId={primaryOrg?.id}
      />
    </div>
  );
}
