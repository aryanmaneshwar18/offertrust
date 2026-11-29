"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  useToast,
} from "@/components/ui";
import {
  BuildingIcon,
  CheckCircleIcon,
  MailIcon,
  PlusIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UsersIcon,
  XCircleIcon,
} from "@/components/layout/Icons";
import { OfferReferenceGenerator } from "@/components/hr/OfferReferenceGenerator";
import { formatDate } from "@/lib/utils";

interface RecruiterRow {
  id: string;
  userId: string | null;
  organizationId: string | null;
  name: string;
  email: string;
  phone: string | null;
  title: string | null;
  isAuthorized: boolean;
  authorizedAt: string | null;
  authorizedBy: string | null;
  createdAt: string;
  updatedAt: string;
  organizationName: string | null;
  organizationStatus: string | null;
}

interface OrgOption {
  id: string;
  name: string;
  verificationStatus: string;
  officialDomains: string[];
}

function getOrgStatusVariant(status: string | null): BadgeVariant {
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

export default function RecruitersPage() {
  const { isLoading: authLoading, hasRole } = useAuth();
  const toast = useToast();

  const canManage = hasRole(["hr", "company", "admin"]);

  const [recruiters, setRecruiters] = useState<RecruiterRow[]>([]);
  const [organizations, setOrganizations] = useState<OrgOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");
  const [authFilter, setAuthFilter] = useState("all");

  // Add Recruiter Modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [formOrgId, setFormOrgId] = useState("");
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAuthorized, setFormAuthorized] = useState(true);

  const fetchDirectory = useCallback(async () => {
    const orgRes = await fetch("/api/organizations");
    const orgJson = await orgRes.json();
    if (!orgRes.ok || !orgJson.success) {
      throw new Error(
        orgJson?.error?.message ?? "Failed to load organizations directory."
      );
    }

    const orgList: OrgOption[] = orgJson.data.organizations ?? [];
    let recList: RecruiterRow[] = [];

    if (canManage) {
      const recRes = await fetch("/api/recruiters");
      const recJson = await recRes.json();
      if (!recRes.ok || !recJson.success) {
        throw new Error(
          recJson?.error?.message ?? "Failed to load recruiter directory."
        );
      }
      recList = recJson.data.recruiters ?? [];
    } else {
      const orgDetails = await Promise.all(
        orgList.map(async (org) => {
          try {
            const res = await fetch(`/api/organizations/${org.id}`);
            const json = await res.json();
            if (!res.ok || !json.success) return [];
            const list = (json.data.recruiters ?? []) as Array<
              Omit<RecruiterRow, "organizationName" | "organizationStatus">
            >;
            return list
              .filter((r) => r.isAuthorized)
              .map((r) => ({
                ...r,
                organizationName: org.name,
                organizationStatus: org.verificationStatus,
              }));
          } catch {
            return [];
          }
        })
      );
      recList = orgDetails.flat();
    }

    return { orgList, recList };
  }, [canManage]);

  const loadData = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      const { orgList, recList } = await fetchDirectory();
      setOrganizations(orgList);
      setFormOrgId((prev) =>
        prev && orgList.some((o) => o.id === prev)
          ? prev
          : orgList.find((o) => o.verificationStatus === "verified")?.id ??
            orgList[0]?.id ??
            ""
      );
      setRecruiters(recList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load recruiter records."
      );
    } finally {
      setLoading(false);
    }
  }, [authLoading, fetchDirectory]);

  const handleRetry = useCallback(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    fetchDirectory()
      .then(({ orgList, recList }) => {
        if (!active) return;
        setOrganizations(orgList);
        setFormOrgId((prev) =>
          prev && orgList.some((o) => o.id === prev)
            ? prev
            : orgList.find((o) => o.verificationStatus === "verified")?.id ??
              orgList[0]?.id ??
              ""
        );
        setRecruiters(recList);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load recruiter records."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, fetchDirectory]);

  const filteredRecruiters = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return recruiters.filter((rec) => {
      if (orgFilter !== "all" && rec.organizationId !== orgFilter) {
        return false;
      }
      if (canManage) {
        if (authFilter === "authorized" && !rec.isAuthorized) return false;
        if (authFilter === "pending" && rec.isAuthorized) return false;
      }
      if (q) {
        const hay = [
          rec.name,
          rec.email,
          rec.title,
          rec.organizationName,
          rec.phone,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recruiters, orgFilter, authFilter, debouncedSearch, canManage]);

  const stats = useMemo(() => {
    const total = recruiters.length;
    const authorized = recruiters.filter((r) => r.isAuthorized).length;
    const pendingOrRevoked = total - authorized;
    return { total, authorized, pendingOrRevoked };
  }, [recruiters]);

  const handleAddRecruiter = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formOrgId || !formName.trim() || !formEmail.trim()) {
      toast.error(
        "Missing required fields",
        "Organization, recruiter name, and corporate email are required."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/recruiters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: formOrgId,
          name: formName.trim(),
          email: formEmail.trim().toLowerCase(),
          title: formTitle.trim() || undefined,
          phone: formPhone.trim() || undefined,
          isAuthorized: formAuthorized,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to add recruiter authorization."
        );
      }

      toast.success(
        "Recruiter added",
        `${formName.trim()} (${formEmail.trim().toLowerCase()}) has been registered.`
      );
      setAddModalOpen(false);
      setFormName("");
      setFormEmail("");
      setFormTitle("");
      setFormPhone("");
      setFormAuthorized(true);
      await loadData();
    } catch (err) {
      toast.error(
        "Could not add recruiter",
        err instanceof Error ? err.message : "Failed to register recruiter."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAuthorization = async (rec: RecruiterRow) => {
    setUpdatingId(rec.id);
    const nextState = !rec.isAuthorized;
    try {
      const res = await fetch("/api/recruiters", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recruiterId: rec.id,
          isAuthorized: nextState,
          reason: nextState
            ? "Authorized via Recruiter Authorization Directory."
            : "Authorization revoked via Recruiter Authorization Directory.",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update recruiter status."
        );
      }

      toast.success(
        nextState ? "Recruiter authorized" : "Authorization revoked",
        `${rec.name} is now ${nextState ? "authorized" : "revoked"}.`
      );
      await loadData();
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof Error
          ? err.message
          : "Unable to update recruiter authorization."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const columns: DataTableColumn<RecruiterRow>[] = [
    {
      key: "name",
      header: "Recruiter",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-offwhite">{row.name}</p>
          <p className="flex items-center gap-1.5 font-mono text-xs text-cyan/90">
            <MailIcon size={12} className="shrink-0" />
            <span className="truncate">{row.email}</span>
          </p>
        </div>
      ),
    },
    {
      key: "title",
      header: "Role & Contact",
      hideOnMobile: true,
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="text-offwhite/85">{row.title || "Talent Partner"}</p>
          <p className="font-mono text-offwhite/50">{row.phone || "No phone listed"}</p>
        </div>
      ),
    },
    {
      key: "organizationName",
      header: "Organization",
      sortable: true,
      sortValue: (row) => row.organizationName ?? "Unassigned",
      render: (row) =>
        row.organizationId && row.organizationName ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/organizations/${row.organizationId}`}
              className="text-xs font-medium text-offwhite hover:text-cyan hover:underline"
            >
              {row.organizationName}
            </Link>
            <Badge
              variant={getOrgStatusVariant(row.organizationStatus)}
              size="sm"
            >
              {row.organizationStatus ?? "unknown"}
            </Badge>
          </div>
        ) : (
          <span className="text-xs text-offwhite/45">Unassigned / External</span>
        ),
    },
    {
      key: "isAuthorized",
      header: "Status",
      sortable: true,
      sortValue: (row) => (row.isAuthorized ? 1 : 0),
      render: (row) => (
        <div className="space-y-1">
          <Badge
            variant={row.isAuthorized ? "verified" : "suspicious"}
            dot
            pulse={row.isAuthorized}
            size="sm"
          >
            {row.isAuthorized ? "Authorized" : "Unverified / Revoked"}
          </Badge>
          {row.authorizedAt && (
            <p className="font-mono text-[10px] text-offwhite/45">
              Since {formatDate(row.authorizedAt)}
            </p>
          )}
        </div>
      ),
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Actions",
            align: "right" as const,
            render: (row: RecruiterRow) => (
              <Button
                variant={row.isAuthorized ? "danger" : "outline"}
                size="sm"
                loading={updatingId === row.id}
                onClick={() => handleToggleAuthorization(row)}
                icon={
                  row.isAuthorized ? (
                    <XCircleIcon size={14} />
                  ) : (
                    <CheckCircleIcon size={14} />
                  )
                }
              >
                {row.isAuthorized ? "Revoke" : "Authorize"}
              </Button>
            ),
          },
        ]
      : []),
  ];

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
        <LoadingSkeleton variant="table-row" count={5} />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Recruiter Directory Unavailable"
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
          <div className="flex items-center gap-2">
            <Badge variant={canManage ? "active" : "verified"} dot size="sm">
              {canManage ? "HR & Issuer Governance" : "Read-Only Lookup"}
            </Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            {canManage
              ? "Recruiter Directory & Authorization"
              : "Authorized Recruiter Lookup"}
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            {canManage
              ? "Authorize corporate recruiters, revoke compromised aliases, and issue verifiable offer reference codes."
              : "Verify whether a recruiter contacting you is officially authorized by a registered OfferTrust organization."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canManage && (
            <>
              <Link href="/hr">
                <Button variant="secondary" size="sm" icon={<BuildingIcon size={15} />}>
                  HR Operations
                </Button>
              </Link>
              <Button
                variant="primary"
                icon={<PlusIcon size={16} />}
                onClick={() => setAddModalOpen(true)}
              >
                Authorize Recruiter
              </Button>
            </>
          )}
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card accent="cyan">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                {canManage ? "Total Roster" : "Verified Contacts"}
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                {stats.total}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/30 bg-cyan/12 text-cyan">
              <UsersIcon size={19} />
            </span>
          </div>
        </Card>

        <Card accent="emerald">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                Authorized Recruiters
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-emerald">
                {stats.authorized}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald/30 bg-emerald/12 text-emerald">
              <UserCheckIcon size={19} />
            </span>
          </div>
        </Card>

        <Card accent={canManage && stats.pendingOrRevoked > 0 ? "amber" : "none"}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-offwhite/55">
                {canManage ? "Unverified / Revoked" : "Registered Organizations"}
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-offwhite">
                {canManage ? stats.pendingOrRevoked : organizations.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-offwhite/15 bg-slate/70 text-offwhite/80">
              <ShieldCheckIcon size={19} />
            </span>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search recruiter name, corporate email, title, or company..."
            containerClassName="flex-1"
          />
          <Select
            aria-label="Filter by organization"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            options={[
              { value: "all", label: "All Organizations" },
              ...organizations.map((org) => ({
                value: org.id,
                label: org.name,
              })),
            ]}
            containerClassName="md:w-56"
          />
          {canManage && (
            <Select
              aria-label="Filter by authorization status"
              value={authFilter}
              onChange={(e) => setAuthFilter(e.target.value)}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "authorized", label: "Authorized Only" },
                { value: "pending", label: "Pending / Revoked" },
              ]}
              containerClassName="md:w-48"
            />
          )}
        </div>
      </Card>

      {/* Recruiter Table */}
      {filteredRecruiters.length === 0 ? (
        <EmptyState
          icon={<UserCheckIcon size={24} />}
          title="No recruiters match your filter"
          description="Try clearing the search query or selecting a different organization filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch("");
                setDebouncedSearch("");
                setOrgFilter("all");
                setAuthFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <DataTable
          data={filteredRecruiters}
          columns={columns}
          rowKey={(row) => row.id}
          pageSize={10}
          initialSortKey="name"
        />
      )}

      {/* Offer Reference Code Generator (HR / Company / Admin only) */}
      {canManage && (
        <OfferReferenceGenerator
          organizations={organizations}
          recruiters={recruiters}
        />
      )}

      {/* Add / Authorize Recruiter Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => !submitting && setAddModalOpen(false)}
        title="Add & Authorize Recruiter"
        description="Register an official talent partner under a verified or pending organization."
        size="md"
      >
        <form onSubmit={handleAddRecruiter} className="space-y-4">
          <Select
            label="Organization"
            required
            value={formOrgId}
            onChange={(e) => setFormOrgId(e.target.value)}
            options={organizations.map((o) => ({
              value: o.id,
              label: `${o.name} (${o.verificationStatus})`,
            }))}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Priya Nair"
            />
            <Input
              label="Corporate Email"
              type="email"
              required
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="priya.nair@novatech.io"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Role / Title"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Senior Technical Recruiter"
            />
            <Input
              label="Phone (Optional)"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="+1 (415) 555-0192"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-offwhite/12 bg-obsidian/60 px-4 py-3 text-sm text-offwhite">
            <input
              type="checkbox"
              checked={formAuthorized}
              onChange={(e) => setFormAuthorized(e.target.checked)}
              className="h-4 w-4 rounded border-offwhite/30 bg-navy text-cyan focus:ring-cyan"
            />
            <span>
              Immediately authorize this recruiter to issue verified offers
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              icon={<UserCheckIcon size={16} />}
            >
              Register Recruiter
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
