"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import {
  ArrowRightIcon,
  BuildingIcon,
  GlobeIcon,
  PlusIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/layout/Icons";
import { cn } from "@/lib/utils";

interface OrganizationItem {
  id: string;
  name: string;
  website: string | null;
  officialDomains: string[];
  description: string | null;
  industry: string | null;
  size: string | null;
  verificationStatus: string;
  verifiedAt: string | null;
  authorizedRecruitersCount: number;
  advisoryCount: number;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All Verification States" },
  { value: "verified", label: "Verified" },
  { value: "pending", label: "Pending Review" },
  { value: "incomplete", label: "Incomplete" },
  { value: "revoked", label: "Revoked" },
  { value: "expired", label: "Expired" },
  { value: "unverified", label: "Unverified" },
];

function getOrgStatusBadge(status: string): {
  label: string;
  variant: BadgeVariant;
  pulse?: boolean;
} {
  switch (status) {
    case "verified":
      return { label: "Verified Org", variant: "verified", pulse: true };
    case "pending":
      return { label: "Pending Review", variant: "pending" };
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

function OrganizationsContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const { role } = useAuth();
  const toast = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState("all");

  // Register Org Modal (for company/hr/admin)
  const [registerOpen, setRegisterOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [orgWebsite, setOrgWebsite] = useState("");
  const [orgDomains, setOrgDomains] = useState("");
  const [orgIndustry, setOrgIndustry] = useState("");
  const [orgContactEmail, setOrgContactEmail] = useState("");
  const [orgDescription, setOrgDescription] = useState("");

  const canRegister = role === "company" || role === "hr" || role === "admin";

  const fetchOrganizationsList = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);

    const res = await fetch(`/api/organizations?${params.toString()}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json?.error?.message ?? "Failed to load organizations directory."
      );
    }
    return {
      organizations: (json.data.organizations ?? []) as OrganizationItem[],
      counts: (json.data.countsByStatus ?? {}) as Record<string, number>,
    };
  }, [debouncedSearch, statusFilter]);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchOrganizationsList();
      setOrganizations(payload.organizations);
      setCounts(payload.counts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load organization registry."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchOrganizationsList]);

  useEffect(() => {
    let active = true;
    fetchOrganizationsList()
      .then((payload) => {
        if (active) {
          setOrganizations(payload.organizations);
          setCounts(payload.counts);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load organization registry."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOrganizationsList]);

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const domains = orgDomains
      .split(/[,\s]+/)
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);

    if (!orgName.trim() || domains.length === 0) {
      toast.error(
        "Missing required fields",
        "Provide an organization name and at least one official domain."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName.trim(),
          website: orgWebsite.trim() || undefined,
          officialDomains: domains,
          industry: orgIndustry.trim() || undefined,
          contactEmail: orgContactEmail.trim() || undefined,
          description: orgDescription.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to register organization."
        );
      }

      toast.success(
        "Organization submitted",
        `${orgName.trim()} has been queued for DNS & compliance verification.`
      );
      setRegisterOpen(false);
      setOrgName("");
      setOrgWebsite("");
      setOrgDomains("");
      setOrgIndustry("");
      setOrgContactEmail("");
      setOrgDescription("");
      await loadOrganizations();
    } catch (err) {
      toast.error(
        "Registration failed",
        err instanceof Error ? err.message : "Unable to register organization."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Verified Organizations Directory
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Verify official employer email domains, authorized recruiting teams, and active brand advisories.
          </p>
        </div>

        {canRegister && (
          <Button
            variant="primary"
            icon={<PlusIcon size={16} />}
            onClick={() => setRegisterOpen(true)}
          >
            Register Organization
          </Button>
        )}
      </div>

      {/* Status Summary Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "All", count: counts.all ?? organizations.length },
          { key: "verified", label: "Verified", count: counts.verified ?? 0 },
          { key: "pending", label: "Pending", count: counts.pending ?? 0 },
          { key: "incomplete", label: "Incomplete", count: counts.incomplete ?? 0 },
          { key: "revoked", label: "Revoked", count: counts.revoked ?? 0 },
        ].map((pill) => {
          const active = statusFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setStatusFilter(pill.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-cyan/45 bg-cyan/15 text-cyan"
                  : "border-offwhite/12 bg-navy/70 text-offwhite/70 hover:border-offwhite/25 hover:text-offwhite"
              )}
            >
              <span>{pill.label}</span>
              <span className="rounded-full bg-obsidian/70 px-1.5 py-0.5 font-mono text-[10px]">
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Select Filter */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search by company name, official domain (e.g. novatech.io), or industry..."
            containerClassName="flex-1"
          />
          <Select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={STATUS_OPTIONS}
            containerClassName="sm:w-56"
          />
        </div>
      </Card>

      {/* Organization Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
      ) : error ? (
        <ErrorState
          title="Organization registry unavailable"
          description={error}
          onRetry={loadOrganizations}
        />
      ) : organizations.length === 0 ? (
        <EmptyState
          icon={<BuildingIcon size={24} />}
          title="No organizations matched your query"
          description="Try searching another domain or company name, or clear your verification status filter."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setStatusFilter("all");
              }}
            >
              Clear Search & Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {organizations.map((org, idx) => {
            const badge = getOrgStatusBadge(org.verificationStatus);
            return (
              <motion.div
                key={org.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.24,
                  delay: prefersReducedMotion ? 0 : Math.min(idx * 0.04, 0.24),
                }}
              >
                <Link href={`/organizations/${org.id}`} className="block h-full">
                  <Card
                    hover
                    accent={
                      org.verificationStatus === "verified"
                        ? "emerald"
                        : org.verificationStatus === "revoked"
                          ? "coral"
                          : "none"
                    }
                    className="flex h-full flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-offwhite/15 bg-slate/80 font-mono text-sm font-bold text-cyan">
                          {org.name.slice(0, 2).toUpperCase()}
                        </span>
                        <Badge
                          variant={badge.variant}
                          dot
                          pulse={badge.pulse}
                          size="sm"
                        >
                          {badge.label}
                        </Badge>
                      </div>

                      <h2 className="mt-4 text-lg font-semibold text-offwhite">
                        {org.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-cyan/90">
                        {org.industry || "Enterprise Organization"}
                      </p>

                      {org.description && (
                        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-offwhite/65">
                          {org.description}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {org.officialDomains.map((domain) => (
                          <span
                            key={domain}
                            className="inline-flex items-center gap-1 rounded-md border border-offwhite/12 bg-obsidian/70 px-2 py-0.5 font-mono text-[11px] text-offwhite/80"
                          >
                            <GlobeIcon size={11} className="text-cyan" />
                            <span>{domain}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-offwhite/10 pt-3.5 text-xs text-offwhite/60">
                      <span className="inline-flex items-center gap-1.5">
                        <UsersIcon size={14} className="text-emerald" />
                        <span>
                          {org.authorizedRecruitersCount} authorized recruiter
                          {org.authorizedRecruitersCount === 1 ? "" : "s"}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1 font-medium text-cyan">
                        <span>Inspect</span>
                        <ArrowRightIcon size={13} />
                      </span>
                    </div>
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Register Organization Modal */}
      <Modal
        open={registerOpen}
        onClose={() => !submitting && setRegisterOpen(false)}
        title="Register Organization"
        description="Submit your company and official email domains for OfferTrust cryptographic verification."
        size="lg"
      >
        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Organization Name"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Acme Cloud Corp"
            />
            <Input
              label="Official Website"
              type="url"
              value={orgWebsite}
              onChange={(e) => setOrgWebsite(e.target.value)}
              placeholder="https://acmecloud.io"
            />
          </div>

          <Input
            label="Official Email Domains (comma-separated)"
            required
            value={orgDomains}
            onChange={(e) => setOrgDomains(e.target.value)}
            placeholder="acmecloud.io, careers.acmecloud.io"
            helperText="Only offers originating from these domains will match as verified."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Industry"
              value={orgIndustry}
              onChange={(e) => setOrgIndustry(e.target.value)}
              placeholder="Cloud Infrastructure"
            />
            <Input
              label="Trust Contact Email"
              type="email"
              value={orgContactEmail}
              onChange={(e) => setOrgContactEmail(e.target.value)}
              placeholder="talent-trust@acmecloud.io"
            />
          </div>

          <Textarea
            label="Description"
            value={orgDescription}
            onChange={(e) => setOrgDescription(e.target.value)}
            placeholder="Brief summary of the organization and official hiring channels..."
          />

          <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={() => setRegisterOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              icon={<ShieldCheckIcon size={16} />}
            >
              Submit for Verification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function OrganizationsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <LoadingSkeleton variant="card" count={1} />
            <LoadingSkeleton variant="card" count={1} />
            <LoadingSkeleton variant="card" count={1} />
          </div>
        </div>
      }
    >
      <OrganizationsContent />
    </Suspense>
  );
}
