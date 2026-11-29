"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Select,
  useToast,
} from "@/components/ui";
import {
  ArrowRightIcon,
  BellIcon,
  BuildingIcon,
  CheckCircleIcon,
  CheckIcon,
  FileCheckIcon,
  FlagIcon,
  LockIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  type IconProps,
} from "@/components/layout/Icons";
import type { Notification, NotificationType } from "@/lib/db/types";
import { cn, formatDate, formatRelativeTime } from "@/lib/utils";

const TYPE_OPTIONS = [
  { value: "all", label: "All Notification Types" },
  { value: "verification_complete", label: "Verification Complete" },
  { value: "security_alert", label: "Security Alerts" },
  { value: "fraud_report_update", label: "Fraud Report Updates" },
  { value: "report_update", label: "Report Updates" },
  { value: "company_verified", label: "Company Verified" },
  { value: "consent_request", label: "Consent & Privacy" },
  { value: "system", label: "System Notices" },
];

function getNotificationMeta(type: NotificationType): {
  label: string;
  variant: BadgeVariant;
  Icon: React.ComponentType<IconProps>;
  iconClass: string;
} {
  switch (type) {
    case "verification_complete":
      return {
        label: "Verification",
        variant: "verified",
        Icon: FileCheckIcon,
        iconClass: "bg-emerald/15 border-emerald/35 text-emerald",
      };
    case "security_alert":
      return {
        label: "Security Alert",
        variant: "suspicious",
        Icon: ShieldAlertIcon,
        iconClass: "bg-coral/15 border-coral/35 text-coral",
      };
    case "fraud_report_update":
      return {
        label: "Fraud Advisory",
        variant: "pending",
        Icon: FlagIcon,
        iconClass: "bg-amber/15 border-amber/35 text-amber",
      };
    case "company_verified":
      return {
        label: "Employer Verified",
        variant: "verified",
        Icon: BuildingIcon,
        iconClass: "bg-emerald/15 border-emerald/35 text-emerald",
      };
    case "consent_request":
      return {
        label: "Privacy & Consent",
        variant: "active",
        Icon: LockIcon,
        iconClass: "bg-cyan/15 border-cyan/35 text-cyan",
      };
    case "report_update":
      return {
        label: "Report Update",
        variant: "active",
        Icon: ShieldCheckIcon,
        iconClass: "bg-cyan/15 border-cyan/35 text-cyan",
      };
    default:
      return {
        label: "System",
        variant: "neutral",
        Icon: BellIcon,
        iconClass: "bg-slate/80 border-offwhite/15 text-offwhite/80",
      };
  }
}

export default function NotificationsPage() {
  const toast = useToast();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");

  const fetchNotificationsData = useCallback(async () => {
    const res = await fetch("/api/notifications?limit=100");
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(
        json?.error?.message ?? "Failed to fetch notifications."
      );
    }
    return {
      items: (json.data?.notifications ?? []) as Notification[],
      unread: Number(json.data?.unreadCount ?? 0),
    };
  }, []);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNotificationsData();
      setNotifications(data.items);
      setUnreadCount(data.unread);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load security notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchNotificationsData]);

  useEffect(() => {
    let active = true;
    fetchNotificationsData()
      .then((data) => {
        if (!active) return;
        setNotifications(data.items);
        setUnreadCount(data.unread);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load security notifications."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchNotificationsData]);

  const markSingleRead = async (id: string) => {
    setMarkingId(id);
    try {
      const res = await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: id }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to mark notification as read."
        );
      }
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
      setUnreadCount(Number(json.data?.unreadCount ?? 0));
      toast.success("Notification marked as read");
    } catch (err) {
      toast.error(
        "Action failed",
        err instanceof Error ? err.message : "Could not update notification."
      );
    } finally {
      setMarkingId(null);
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to mark all notifications as read."
        );
      }
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      toast.success(
        "All notifications cleared",
        `${Number(json.data?.updatedCount ?? 0)} unread alert(s) marked as read.`
      );
    } catch (err) {
      toast.error(
        "Action failed",
        err instanceof Error ? err.message : "Could not mark all as read."
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (unreadOnly && item.isRead) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      return true;
    });
  }, [notifications, unreadOnly, typeFilter]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-lg" />
        <LoadingSkeleton variant="card" count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Notifications Feed Unavailable"
        description={error}
        onRetry={() => void loadNotifications()}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <Badge
              variant={unreadCount > 0 ? "active" : "verified"}
              dot
              pulse={unreadCount > 0}
              size="sm"
            >
              {unreadCount > 0 ? `${unreadCount} Unread Alerts` : "All Caught Up"}
            </Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Security Notifications
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Real-time alerts for offer verifications, employer authorization updates, fraud investigations, and consent activity.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          disabled={unreadCount === 0}
          loading={markingAll}
          onClick={() => void markAllRead()}
          icon={<CheckCircleIcon size={15} />}
        >
          Mark all as read
        </Button>
      </div>

      {/* Filters Bar */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant={!unreadOnly ? "primary" : "secondary"}
              size="sm"
              onClick={() => setUnreadOnly(false)}
            >
              All ({notifications.length})
            </Button>
            <Button
              variant={unreadOnly ? "primary" : "secondary"}
              size="sm"
              onClick={() => setUnreadOnly(true)}
            >
              Unread ({unreadCount})
            </Button>
          </div>

          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={TYPE_OPTIONS}
            aria-label="Filter notifications by type"
            containerClassName="sm:w-64"
          />
        </div>
      </Card>

      {/* Notifications List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<BellIcon size={24} />}
          title={
            unreadOnly
              ? "No unread notifications"
              : "No notifications match your filter"
          }
          description={
            unreadOnly
              ? "You have reviewed every alert in your inbox."
              : "Verification results, security advisories, and system alerts will appear here."
          }
          action={
            unreadOnly || typeFilter !== "all" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setUnreadOnly(false);
                  setTypeFilter("all");
                }}
              >
                Show All Notifications
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const meta = getNotificationMeta(item.type);
            const Icon = meta.Icon;

            return (
              <Card
                key={item.id}
                padding="sm"
                accent={!item.isRead ? "cyan" : "none"}
                className={cn(
                  "transition-colors",
                  !item.isRead && "bg-cyan/[0.04]"
                )}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <span
                      className={cn(
                        "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                        meta.iconClass
                      )}
                    >
                      <Icon size={18} />
                    </span>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.isRead && (
                          <span
                            aria-label="Unread notification"
                            className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_8px_rgba(24,213,229,0.85)]"
                          />
                        )}
                        <h2 className="text-sm font-semibold text-offwhite">
                          {item.title}
                        </h2>
                        <Badge variant={meta.variant} size="sm">
                          {meta.label}
                        </Badge>
                      </div>

                      <p className="text-sm leading-relaxed text-offwhite/75">
                        {item.message}
                      </p>

                      <p
                        title={formatDate(item.createdAt)}
                        className="font-mono text-[11px] text-offwhite/45"
                      >
                        {formatRelativeTime(item.createdAt)} •{" "}
                        {formatDate(item.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pl-4">
                    {!item.isRead && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={markingId === item.id}
                        onClick={() => void markSingleRead(item.id)}
                        icon={<CheckIcon size={14} />}
                      >
                        Mark as read
                      </Button>
                    )}

                    {item.link && (
                      <Link
                        href={item.link}
                        onClick={() => {
                          if (!item.isRead) {
                            void markSingleRead(item.id);
                          }
                        }}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<ArrowRightIcon size={14} />}
                          iconPosition="right"
                        >
                          Inspect
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
