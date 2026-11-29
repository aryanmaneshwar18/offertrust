"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
  XCircleIcon,
} from "@/components/layout/Icons";
import { RoleGateNotice } from "@/components/layout/RoleGateNotice";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import type { UserRole } from "@/lib/db/types";

interface AdminUserItem {
  id: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  profile?: {
    firstName: string;
    lastName: string;
    displayName: string | null;
  } | null;
}

const ROLE_FILTER_OPTIONS = [
  { value: "all", label: "All Roles" },
  { value: "candidate", label: "Candidate" },
  { value: "hr", label: "HR / Recruiter" },
  { value: "company", label: "Company" },
  { value: "admin", label: "Administrator" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Account States" },
  { value: "true", label: "Active Only" },
  { value: "false", label: "Suspended Only" },
];

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: "candidate", label: "Candidate" },
  { value: "hr", label: "HR / Recruiter" },
  { value: "company", label: "Company" },
  { value: "admin", label: "Administrator" },
];

function getRoleBadgeVariant(role: UserRole): BadgeVariant {
  switch (role) {
    case "admin":
      return "suspicious";
    case "hr":
      return "verified";
    case "company":
      return "pending";
    default:
      return "active";
  }
}

export default function AdminUsersPage() {
  const { user: currentUser, isLoading: authLoading, isAdmin } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");

  // Edit User Modal state
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [editRole, setEditRole] = useState<UserRole>("candidate");
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchUsersData = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
    if (roleFilter !== "all") params.set("role", roleFilter);
    if (activeFilter !== "all") params.set("isActive", activeFilter);

    const res = await fetch(`/api/admin/users?${params.toString()}`);
    if (res.status === 403 || res.status === 401) {
      return { isForbidden: true as const };
    }
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json?.error?.message ?? "Failed to load user accounts.");
    }
    return {
      isForbidden: false as const,
      list: (json.data.users ?? []) as AdminUserItem[],
    };
  }, [debouncedSearch, roleFilter, activeFilter]);

  const loadUsers = useCallback(async () => {
    if (authLoading || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUsersData();
      if (res.isForbidden) {
        setForbidden(true);
        return;
      }
      setUsers(res.list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load users list."
      );
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAdmin, fetchUsersData]);

  const handleRetry = useCallback(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    let active = true;
    fetchUsersData()
      .then((res) => {
        if (!active) return;
        if (res.isForbidden) {
          setForbidden(true);
          return;
        }
        setUsers(res.list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load users list."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, fetchUsersData]);

  const openEditModal = (u: AdminUserItem) => {
    setEditingUser(u);
    setEditRole(u.role);
    setEditActive(u.isActive);
  };

  const handleSaveUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingUser) return;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingUser.id,
          role: editRole,
          isActive: editActive,
        }),
      });

      if (res.status === 403) {
        setForbidden(true);
        setEditingUser(null);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update user access."
        );
      }

      toast.success(
        "User access updated",
        `${editingUser.email} updated to ${editRole} (${editActive ? "active" : "suspended"}).`
      );
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof Error ? err.message : "Could not update user record."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (u: AdminUserItem) => {
    setTogglingId(u.id);
    const nextActive = !u.isActive;
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: u.id,
          isActive: nextActive,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update account status."
        );
      }

      toast.success(
        nextActive ? "Account reactivated" : "Account suspended",
        `${u.email} is now ${nextActive ? "active" : "suspended"}.`
      );
      await loadUsers();
    } catch (err) {
      toast.error(
        "Status update failed",
        err instanceof Error ? err.message : "Could not change account status."
      );
    } finally {
      setTogglingId(null);
    }
  };

  const columns: DataTableColumn<AdminUserItem>[] = [
    {
      key: "email",
      header: "Account",
      sortable: true,
      sortValue: (u) => u.email,
      render: (u) => {
        const displayName =
          u.profile?.displayName ||
          (u.profile
            ? `${u.profile.firstName} ${u.profile.lastName}`.trim()
            : null);
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <p className="truncate font-semibold text-offwhite">
                {displayName || u.email}
              </p>
              {isSelf && (
                <Badge variant="active" size="sm">
                  You
                </Badge>
              )}
            </div>
            <p className="truncate font-mono text-xs text-offwhite/55">
              {u.email}
            </p>
          </div>
        );
      },
    },
    {
      key: "role",
      header: "Role",
      sortable: true,
      render: (u) => (
        <Badge variant={getRoleBadgeVariant(u.role)} size="sm">
          {u.role.toUpperCase()}
        </Badge>
      ),
    },
    {
      key: "isActive",
      header: "Status",
      sortable: true,
      sortValue: (u) => (u.isActive ? 1 : 0),
      render: (u) => (
        <Badge
          variant={u.isActive ? "verified" : "suspicious"}
          dot
          pulse={u.isActive}
          size="sm"
        >
          {u.isActive ? "Active" : "Suspended"}
        </Badge>
      ),
    },
    {
      key: "lastLoginAt",
      header: "Last Activity",
      hideOnMobile: true,
      sortable: true,
      sortValue: (u) => u.lastLoginAt ?? u.createdAt,
      render: (u) => (
        <div className="text-xs text-offwhite/65">
          <p>
            {u.lastLoginAt
              ? formatRelativeTime(u.lastLoginAt)
              : "Never signed in"}
          </p>
          <p className="font-mono text-[10px] text-offwhite/40">
            Joined {formatDate(u.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Governance",
      align: "right",
      render: (u) => {
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="inline-flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<SettingsIcon size={13} />}
              onClick={() => openEditModal(u)}
            >
              Role
            </Button>
            <Button
              variant={u.isActive ? "danger" : "outline"}
              size="sm"
              disabled={isSelf && u.isActive}
              loading={togglingId === u.id}
              icon={
                u.isActive ? (
                  <XCircleIcon size={13} />
                ) : (
                  <CheckCircleIcon size={13} />
                )
              }
              onClick={() => handleQuickToggleStatus(u)}
            >
              {u.isActive ? "Suspend" : "Activate"}
            </Button>
          </div>
        );
      },
    },
  ];

  if (authLoading || (isAdmin && !forbidden && loading)) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <LoadingSkeleton variant="table-row" count={5} />
      </div>
    );
  }

  if (forbidden || !isAdmin) {
    return (
      <RoleGateNotice
        title="Admin Access Required (403)"
        description="User role assignment and account suspension controls are strictly restricted to OfferTrust Administrators."
        requiredRoles="Administrator"
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="User Directory Unavailable"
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
            User & Role Access Management
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Assign RBAC clearance levels (`candidate`, `hr`, `company`, `admin`) and suspend or reactivate accounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="active" size="md">
            <UsersIcon size={13} />
            {users.length} Account{users.length === 1 ? "" : "s"}
          </Badge>
        </div>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            onDebouncedChange={setDebouncedSearch}
            placeholder="Search by email, display name, or role..."
            containerClassName="flex-1"
          />
          <Select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={ROLE_FILTER_OPTIONS}
            containerClassName="lg:w-48"
          />
          <Select
            aria-label="Filter by account status"
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            options={STATUS_FILTER_OPTIONS}
            containerClassName="lg:w-52"
          />
        </div>
      </Card>

      {/* Users Table */}
      <DataTable
        data={users}
        columns={columns}
        rowKey={(u) => u.id}
        pageSize={10}
        initialSortKey="email"
        emptyTitle="No user accounts matched"
        emptyDescription="Adjust your search query, role filter, or active status filter."
      />

      {/* Manage User Access Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => !saving && setEditingUser(null)}
        title={
          editingUser ? `Manage Access: ${editingUser.email}` : "Manage Access"
        }
        description="Update user role permissions and account activation state. All changes are recorded to the audit log."
        size="sm"
      >
        {editingUser && (
          <form onSubmit={handleSaveUser} className="space-y-4">
            <Select
              label="Assigned Role"
              value={editRole}
              disabled={currentUser?.id === editingUser.id}
              onChange={(e) => setEditRole(e.target.value as UserRole)}
              options={ROLE_OPTIONS}
              helperText={
                currentUser?.id === editingUser.id
                  ? "Administrators cannot demote their own active role."
                  : undefined
              }
            />

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-offwhite/12 bg-obsidian/60 px-4 py-3 text-sm text-offwhite">
              <input
                type="checkbox"
                checked={editActive}
                disabled={currentUser?.id === editingUser.id}
                onChange={(e) => setEditActive(e.target.checked)}
                className="h-4 w-4 rounded border-offwhite/30 bg-navy text-cyan"
              />
              <span>Account is active (allow authentication)</span>
            </label>

            <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => setEditingUser(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                icon={<ShieldCheckIcon size={15} />}
              >
                Save Access Policy
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
