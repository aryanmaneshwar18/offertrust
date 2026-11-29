"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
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
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  BuildingIcon,
  CheckCircleIcon,
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  MailIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  UserCheckIcon,
} from "@/components/layout/Icons";
import { formatDate } from "@/lib/utils";

interface OrganizationDetailPayload {
  organization: {
    id: string;
    name: string;
    website: string | null;
    officialDomains: string[];
    description: string | null;
    industry: string | null;
    size: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    verificationStatus: string;
    verifiedAt: string | null;
    verificationMethod: string | null;
    createdAt: string;
    updatedAt: string;
  };
  recruiters: Array<{
    id: string;
    name: string;
    email: string;
    phone: string | null;
    title: string | null;
    isAuthorized: boolean;
    authorizedAt: string | null;
  }>;
  verificationHistory: Array<{
    id: string;
    status: string;
    method: string | null;
    notes: string | null;
    decidedAt: string | null;
    expiresAt: string | null;
    createdAt: string;
    verifierName: string | null;
    evidence: {
      domainTxtVerified?: boolean;
      dnsRecord?: string;
      businessRegistrationId?: string;
      registrationJurisdiction?: string;
      officialWebsiteChecked?: boolean;
      notes?: string;
    } | null;
  }>;
  stats: {
    authorizedRecruitersCount: number;
    verifiedOfferCount: number;
    confirmedAdvisoryCount: number;
  };
  confirmedAdvisories: Array<{
    id: string;
    reportType: string;
    emailDomain: string | null;
    status: string;
    reviewNotes: string | null;
    reviewedAt: string | null;
    createdAt: string;
  }>;
}

function getOrgStatusMeta(status: string): {
  label: string;
  variant: BadgeVariant;
  pulse: boolean;
  accent: "emerald" | "amber" | "coral" | "cyan";
} {
  switch (status) {
    case "verified":
      return {
        label: "Cryptographically Verified",
        variant: "verified",
        pulse: true,
        accent: "emerald",
      };
    case "pending":
      return {
        label: "Verification Pending",
        variant: "pending",
        pulse: true,
        accent: "amber",
      };
    case "incomplete":
      return {
        label: "Incomplete Attestation",
        variant: "pending",
        pulse: false,
        accent: "amber",
      };
    case "revoked":
      return {
        label: "Verification Revoked",
        variant: "suspicious",
        pulse: false,
        accent: "coral",
      };
    case "expired":
      return {
        label: "Verification Expired",
        variant: "suspicious",
        pulse: false,
        accent: "coral",
      };
    default:
      return {
        label: "Unverified",
        variant: "neutral",
        pulse: false,
        accent: "cyan",
      };
  }
}

function getTimelineColor(status: string): TimelineItem["color"] {
  if (status === "approved") return "emerald";
  if (status === "rejected" || status === "expired") return "coral";
  if (status === "in_review" || status === "pending") return "amber";
  return "cyan";
}

export default function OrganizationDetailPage() {
  const params = useParams<{ id: string }>();
  const orgId = params?.id;
  const toast = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [data, setData] = useState<OrganizationDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrganizationDetail = useCallback(async () => {
    if (!orgId) return null;
    const res = await fetch(`/api/organizations/${orgId}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json?.error?.message ?? "Failed to load organization profile."
      );
    }
    return json.data as OrganizationDetailPayload;
  }, [orgId]);

  const loadOrganization = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchOrganizationDetail();
      if (payload) setData(payload);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load organization details."
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, fetchOrganizationDetail]);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    fetchOrganizationDetail()
      .then((payload) => {
        if (active && payload) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load organization details."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId, fetchOrganizationDetail]);

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      toast.success("Copied domain", `${domain} copied to clipboard.`);
    } catch {
      toast.info("Domain", domain);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" count={1} />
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
        title="Organization not found"
        description={error ?? "Unable to load organization verification record."}
        onRetry={loadOrganization}
      />
    );
  }

  const { organization, recruiters, verificationHistory, stats, confirmedAdvisories } =
    data;
  const statusMeta = getOrgStatusMeta(organization.verificationStatus);

  const timelineItems: TimelineItem[] = verificationHistory.map((item) => ({
    id: item.id,
    title: `Verification ${item.status.replace(/_/g, " ").toUpperCase()}`,
    description: item.notes || "Compliance review logged.",
    timestamp: formatDate(item.decidedAt ?? item.createdAt),
    color: getTimelineColor(item.status),
    meta: (
      <>
        {item.method && (
          <Badge variant="neutral" size="sm">
            Method: {item.method}
          </Badge>
        )}
        {item.verifierName && (
          <span className="text-xs text-offwhite/55">
            Reviewed by {item.verifierName}
          </span>
        )}
        {item.evidence?.dnsRecord && (
          <span className="rounded bg-obsidian/80 px-2 py-0.5 font-mono text-[11px] text-cyan/85">
            {item.evidence.dnsRecord}
          </span>
        )}
      </>
    ),
  }));

  const reportHref = `/fraud-reports/new?company=${encodeURIComponent(
    organization.name
  )}&domain=${encodeURIComponent(organization.officialDomains[0] ?? "")}`;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/organizations"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-offwhite/65 transition-colors hover:text-cyan"
        >
          <ArrowLeftIcon size={14} />
          <span>Back to Organizations Directory</span>
        </Link>
      </div>

      {/* Hero Profile Card */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
      >
        <Card accent={statusMeta.accent}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-offwhite/15 bg-slate/80 font-mono text-xl font-bold text-cyan">
                {organization.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold tracking-tight text-offwhite">
                    {organization.name}
                  </h1>
                  <Badge
                    variant={statusMeta.variant}
                    dot
                    pulse={statusMeta.pulse}
                  >
                    {statusMeta.label}
                  </Badge>
                </div>

                <p className="text-sm text-offwhite/70 max-w-2xl">
                  {organization.description ||
                    "Employer profile registered in the OfferTrust Zero-Trust Registry."}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-offwhite/60">
                  {organization.industry && (
                    <span className="inline-flex items-center gap-1.5">
                      <BuildingIcon size={14} className="text-cyan" />
                      {organization.industry}
                    </span>
                  )}
                  {organization.size && (
                    <span>Team Size: {organization.size}</span>
                  )}
                  {organization.website && (
                    <a
                      href={organization.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan hover:underline"
                    >
                      <span>{organization.website}</span>
                      <ExternalLinkIcon size={12} />
                    </a>
                  )}
                  {organization.verifiedAt && (
                    <span className="inline-flex items-center gap-1 text-emerald">
                      <ShieldCheckIcon size={14} />
                      Verified {formatDate(organization.verifiedAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link href={reportHref}>
                <Button variant="danger" icon={<ShieldAlertIcon size={16} />}>
                  Report Suspicious Activity
                </Button>
              </Link>
            </div>
          </div>

          {/* Metrics Row */}
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-offwhite/10 pt-5 sm:grid-cols-3">
            <div className="rounded-xl border border-offwhite/10 bg-navy/60 px-4 py-3">
              <p className="text-xs uppercase tracking-wider text-offwhite/50">
                Authorized Recruiters
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald">
                {stats.authorizedRecruitersCount}
              </p>
            </div>
            <div className="rounded-xl border border-offwhite/10 bg-navy/60 px-4 py-3">
              <p className="text-xs uppercase tracking-wider text-offwhite/50">
                Verified Offers Matched
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-cyan">
                {stats.verifiedOfferCount}
              </p>
            </div>
            <div className="rounded-xl border border-offwhite/10 bg-navy/60 px-4 py-3">
              <p className="text-xs uppercase tracking-wider text-offwhite/50">
                Confirmed Brand Advisories
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber">
                {stats.confirmedAdvisoryCount}
              </p>
            </div>
          </div>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Domains & Authorized Recruiters */}
        <div className="space-y-6 lg:col-span-2">
          {/* Official Domains */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GlobeIcon size={18} className="text-cyan" />
                <span>Official Verified Domains</span>
              </CardTitle>
              <CardDescription>
                Legitimate offer letters and recruiter emails from {organization.name} must originate from one of these domains.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {organization.officialDomains.map((domain) => (
                  <div
                    key={domain}
                    className="flex items-center justify-between rounded-xl border border-offwhite/12 bg-navy/70 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircleIcon
                        size={15}
                        className={
                          organization.verificationStatus === "verified"
                            ? "text-emerald shrink-0"
                            : "text-amber shrink-0"
                        }
                      />
                      <span className="truncate font-mono text-sm text-offwhite">
                        @{domain}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyDomain(domain)}
                      aria-label={`Copy ${domain}`}
                      className="rounded-md p-1.5 text-offwhite/50 hover:bg-slate hover:text-cyan cursor-pointer"
                    >
                      <CopyIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>
              {organization.contactEmail && (
                <p className="mt-4 flex items-center gap-2 text-xs text-offwhite/60">
                  <MailIcon size={14} className="text-cyan" />
                  <span>
                    Trust & Compliance Contact:{" "}
                    <span className="font-mono text-offwhite/85">
                      {organization.contactEmail}
                    </span>
                  </span>
                </p>
              )}
            </CardContent>
          </Card>

          {/* Authorized Recruiters */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheckIcon size={18} className="text-emerald" />
                <span>Authorized Recruiting Personnel</span>
              </CardTitle>
              <CardDescription>
                Recruiters explicitly attested by {organization.name} to issue employment offers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recruiters.length === 0 ? (
                <EmptyState
                  title="No authorized recruiters listed"
                  description="This organization has not published authorized recruiter profiles yet."
                />
              ) : (
                <div className="space-y-3">
                  {recruiters.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex flex-col gap-2 rounded-xl border border-offwhite/10 bg-navy/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold text-offwhite">
                          {rec.name}
                        </p>
                        <p className="text-xs text-offwhite/60">
                          {rec.title || "Talent Acquisition"} •{" "}
                          <span className="font-mono text-cyan/90">
                            {rec.email}
                          </span>
                        </p>
                      </div>
                      <Badge
                        variant={rec.isAuthorized ? "verified" : "suspicious"}
                        dot
                        size="sm"
                      >
                        {rec.isAuthorized ? "Authorized" : "Revoked"}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Confirmed Advisories */}
          {confirmedAdvisories.length > 0 && (
            <Card accent="amber">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber">
                  <ShieldAlertIcon size={18} />
                  <span>Confirmed Impersonation Advisories</span>
                </CardTitle>
                <CardDescription>
                  Verified threat patterns targeting candidates under this brand.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {confirmedAdvisories.map((adv) => (
                  <div
                    key={adv.id}
                    className="rounded-xl border border-amber/25 bg-amber/[0.06] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-amber">
                        {adv.reportType.replace(/_/g, " ")}
                      </span>
                      {adv.emailDomain && (
                        <span className="font-mono text-xs text-coral">
                          Blocked domain: {adv.emailDomain}
                        </span>
                      )}
                    </div>
                    {adv.reviewNotes && (
                      <p className="mt-1.5 text-xs text-offwhite/75">
                        {adv.reviewNotes}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Verification History Timeline */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheckIcon size={18} className="text-cyan" />
              <span>Verification History</span>
            </CardTitle>
            <CardDescription>
              Audit trail of domain and compliance checks
            </CardDescription>
          </CardHeader>
          <CardContent>
            {timelineItems.length === 0 ? (
              <p className="text-xs text-offwhite/55">
                No verification checks recorded yet.
              </p>
            ) : (
              <Timeline items={timelineItems} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
