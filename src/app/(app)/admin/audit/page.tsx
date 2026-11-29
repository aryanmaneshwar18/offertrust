"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  ErrorState,
  Input,
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  CopyIcon,
  DatabaseIcon,
  EyeIcon,
  ShieldIcon,
} from "@/components/layout/Icons";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";
import { formatDate, formatRelativeTime } from "@/lib/utils";

interface AuditLogItem {
  id: string;
  userId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  actorEmail: string | null;
  actorRole: string | null;
  actorName: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function getActionBadgeVariant(action: string): BadgeVariant {
  if (action.includes("revoke") || action.includes("reject")) {
    return "suspicious";
  }
  if (
    action.includes("verify") ||
    action.includes("authorize") ||
    action.includes("approve")
  ) {
    return "verified";
  }
  if (action.includes("review") || action.includes("appeal")) {
    return "pending";
  }
  return "active";
}

export default function AdminAuditLogsPage() {
  const { isLoading: authLoading, isAdmin } = useAuth();
  const toast = useToast();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [entityTypes, setEntityTypes] = useState<string[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actionQuery, setActionQuery] = useState("");
  const [entityType, setEntityType] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const fetchAuditLogsData = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "25");
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (actionQuery.trim()) params.set("action", actionQuery.trim());
    if (entityType !== "all") params.set("entityType", entityType);

    const res = await fetch(`/api/admin/audit?${params.toString()}`);
    if (res.status === 403 || res.status === 401) {
      return { isForbidden: true as const };
    }

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json?.error?.message ?? "Failed to load immutable audit logs."
      );
    }

    return {
      isForbidden: false as const,
      nextLogs: (json.data.logs ?? []) as AuditLogItem[],
      nextEntityTypes: (json.data.entityTypes ?? []) as string[],
      nextPagination: (json.data.pagination ?? {
        page: 1,
        limit: 25,
        total: 0,
        totalPages: 1,
      }) as PaginationMeta,
    };
  }, [page, debouncedSearch, actionQuery, entityType]);

  const handleRetry = useCallback(() => {
    if (authLoading || !isAdmin) return;
    setLoading(true);
    setError(null);
    fetchAuditLogsData()
      .then((res) => {
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setLogs(res.nextLogs);
        setEntityTypes(res.nextEntityTypes);
        setPagination(res.nextPagination);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Unable to load audit trail."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [authLoading, isAdmin, fetchAuditLogsData]);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    let active = true;
    fetchAuditLogsData()
      .then((res) => {
        if (!active) return;
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setLogs(res.nextLogs);
        setEntityTypes(res.nextEntityTypes);
        setPagination(res.nextPagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load audit trail."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, fetchAuditLogsData]);

  const handleCopyJson = async (log: AuditLogItem) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(log, null, 2));
      toast.success("Copied JSON payload", `Event ${log.id.slice(0, 8)} copied.`);
    } catch {
      toast.error("Clipboard unavailable", "Copy the JSON manually from the viewer.");
    }
  };

  const columns: DataTableColumn<AuditLogItem>[] = [
    {
      key: "createdAt",
      header: "Timestamp",
      sortable: true,
      sortValue: (row) => row.createdAt,
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-mono text-offwhite">
            {formatDate(row.createdAt, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <p className="text-offwhite/45">{formatRelativeTime(row.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      sortable: true,
      render: (row) => (
        <Badge variant={getActionBadgeVariant(row.action)} size="sm">
          <span className="font-mono">{row.action}</span>
        </Badge>
      ),
    },
    {
      key: "actorEmail",
      header: "Actor",
      sortable: true,
      sortValue: (row) => row.actorEmail ?? "System",
      render: (row) => (
        <div className="min-w-0 space-y-0.5 text-xs">
          <p className="truncate font-medium text-offwhite">
            {row.actorEmail ?? row.actorName}
          </p>
          {row.actorRole && (
            <p className="font-mono text-[10px] uppercase text-offwhite/50">
              {row.actorRole}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "entityType",
      header: "Target Entity",
      hideOnMobile: true,
      sortable: true,
      sortValue: (row) => row.entityType ?? "",
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-mono text-cyan">
            {row.entityType || "system"}
          </p>
          {row.entityId && (
            <p className="font-mono text-[10px] text-offwhite/45">
              {row.entityId.slice(0, 12)}…
            </p>
          )}
        </div>
      ),
    },
    {
      key: "ipAddress",
      header: "Origin IP",
      hideOnMobile: true,
      render: (row) => (
        <span className="font-mono text-xs text-offwhite/65">
          {row.ipAddress || "—"}
        </span>
      ),
    },
    {
      key: "inspect",
      header: "Details",
      align: "right",
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          icon={<EyeIcon size={14} />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedLog(row);
          }}
        >
          JSON
        </Button>
      ),
    },
  ];

  if (authLoading || (isAdmin && !forbidden && loading)) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <LoadingSkeleton variant="table-row" count={6} />
      </div>
    );
  }

  if (forbidden || !isAdmin) {
    return (
      <RoleGateNotice
        title="Admin Access Required (403)"
        description="Immutable security audit logs can only be queried and inspected by OfferTrust Administrators."
        requiredRoles="Administrator"
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Audit Log Stream Unavailable"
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
            Immutable Security Audit Logs
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Append-only forensic ledger of authentication, verification decisions, fraud triage, and role changes.
          </p>
        </div>

        <Badge variant="active" dot size="md">
          <DatabaseIcon size={13} />
          {pagination.total} Logged Event{pagination.total === 1 ? "" : "s"}
        </Badge>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search actor email, entity ID, or JSON payload..."
            containerClassName="lg:col-span-5"
          />
          <Input
            aria-label="Filter by action"
            value={actionQuery}
            onChange={(e) => {
              setActionQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by action (e.g. admin.organization.verify)"
            containerClassName="lg:col-span-4"
          />
          <Select
            aria-label="Filter by entity type"
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All Entity Types" },
              ...entityTypes.map((et) => ({
                value: et,
                label: et.replace(/_/g, " "),
              })),
            ]}
            containerClassName="lg:col-span-3"
          />
        </div>
      </Card>

      {/* Audit Table */}
      <DataTable
        data={logs}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={25}
        onRowClick={(row) => setSelectedLog(row)}
        emptyTitle="No audit events matched your filters"
        emptyDescription="Try clearing the action search or selecting All Entity Types."
      />

      {/* Server-side Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-offwhite/65">
          <span>
            Page <span className="font-mono text-offwhite">{pagination.page}</span>{" "}
            of{" "}
            <span className="font-mono text-offwhite">
              {pagination.totalPages}
            </span>{" "}
            ({pagination.total} total events)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous Page
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                setPage((p) => Math.min(pagination.totalPages, p + 1))
              }
            >
              Next Page
            </Button>
          </div>
        </div>
      )}

      {/* JSON Details Modal */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={
          selectedLog ? `Audit Event: ${selectedLog.action}` : "Audit Event Details"
        }
        description={
          selectedLog
            ? `${selectedLog.actorEmail ?? "System"} • ${formatDate(selectedLog.createdAt, {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}`
            : undefined
        }
        size="lg"
        footer={
          selectedLog ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<CopyIcon size={14} />}
                onClick={() => handleCopyJson(selectedLog)}
              >
                Copy Event JSON
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setSelectedLog(null)}
              >
                Close
              </Button>
            </>
          ) : undefined
        }
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/70 p-3">
                <p className="text-offwhite/50 uppercase tracking-wider text-[10px]">
                  Event ID
                </p>
                <p className="mt-1 font-mono text-offwhite break-all">
                  {selectedLog.id}
                </p>
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/70 p-3">
                <p className="text-offwhite/50 uppercase tracking-wider text-[10px]">
                  Entity Target
                </p>
                <p className="mt-1 font-mono text-cyan break-all">
                  {selectedLog.entityType || "system"}:{" "}
                  {selectedLog.entityId || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/70 p-3">
                <p className="text-offwhite/50 uppercase tracking-wider text-[10px]">
                  IP Address
                </p>
                <p className="mt-1 font-mono text-offwhite">
                  {selectedLog.ipAddress || "Not recorded"}
                </p>
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/70 p-3">
                <p className="text-offwhite/50 uppercase tracking-wider text-[10px]">
                  User Agent
                </p>
                <p className="mt-1 truncate font-mono text-offwhite/80">
                  {selectedLog.userAgent || "Not recorded"}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-offwhite/65">
                <ShieldIcon size={14} className="text-cyan" />
                <span>Immutable JSON Payload</span>
              </div>
              <pre className="max-h-72 overflow-auto rounded-xl border border-offwhite/12 bg-obsidian p-4 font-mono text-xs leading-relaxed text-emerald">
                {JSON.stringify(selectedLog.details ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
