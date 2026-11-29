"use client";

import { ThemeToggle } from "@/components/layout/ThemeToggle";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/ToastProvider";
import type { UserRole } from "@/lib/auth/types";
import { cn } from "@/lib/utils";
import {
  BellIcon,
  BuildingIcon,
  ChevronDownIcon,
  DollarSignIcon,
  FileTextIcon,
  FlagIcon,
  LayoutDashboardIcon,
  LockIcon,
  LogOutIcon,
  MenuIcon,
  NetworkIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  RadarIcon,
  ScanIcon,
  SearchIcon,
  SettingsIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShieldIcon,
  UserCheckIcon,
  UserIcon,
  XIcon,
  type IconProps,
} from "@/components/layout/Icons";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<IconProps>;
  roles?: UserRole[];
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Intelligence",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
      { label: "Verify Offer", href: "/verify", icon: ScanIcon, badge: "AI" },
      { label: "Documents", href: "/documents", icon: FileTextIcon },
      { label: "Organizations", href: "/organizations", icon: BuildingIcon },
      { label: "Fraud Reports", href: "/fraud-reports", icon: ShieldAlertIcon },
      { label: "Compensation", href: "/compensation", icon: DollarSignIcon },
    ],
  },
  {
    title: "Organization & Trust",
    items: [
      {
        label: "Recruiter Auth",
        href: "/recruiters",
        icon: UserCheckIcon,
        roles: ["hr", "company", "admin"],
      },
      {
        label: "Trust Network",
        href: "/analytics",
        icon: NetworkIcon,
        roles: ["hr", "company", "admin"],
      },
    ],
  },
  {
    title: "Governance",
    items: [
      {
        label: "Admin Console",
        href: "/admin",
        icon: ShieldIcon,
        roles: ["admin"],
      },
      {
        label: "Appeals Queue",
        href: "/appeals",
        icon: FlagIcon,
        roles: ["admin"],
      },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Consent & Privacy", href: "/consent", icon: LockIcon },
      { label: "Notifications", href: "/notifications", icon: BellIcon },
      { label: "Settings", href: "/settings", icon: SettingsIcon },
    ],
  },
];

const ROLE_LABELS: Record<UserRole, string> = {
  candidate: "Candidate",
  hr: "HR / Recruiter",
  company: "Organization",
  admin: "Administrator",
};

const ROLE_BADGE_COLORS: Record<UserRole, string> = {
  candidate: "border-[#18D5E5]/35 bg-[#18D5E5]/10 text-[#18D5E5]",
  hr: "border-[#32D583]/35 bg-[#32D583]/10 text-[#32D583]",
  company: "border-[#F5B942]/35 bg-[#F5B942]/10 text-[#F5B942]",
  admin: "border-[#F36B72]/35 bg-[#F36B72]/10 text-[#F36B72]",
};

function getInitials(name?: string | null, email?: string | null): string {
  if (name && name.trim().length > 0) {
    const parts = name.trim().split(/\s+/);
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("");
  }
  return (email?.[0] ?? "U").toUpperCase();
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, isLoading, isAuthenticated, logout } = useAuth();
  const toast = useToast();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpenPath, setNotifOpenPath] = useState<string | null>(null);
  const [userMenuOpenPath, setUserMenuOpenPath] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const mobileSidebarOpen = mobileOpenPath === pathname;
  const notifOpen = notifOpenPath === pathname;
  const userMenuOpen = userMenuOpenPath === pathname;

  const setMobileSidebarOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setMobileOpenPath((prevPath) => {
        const current = prevPath === pathname;
        const resolved = typeof next === "function" ? next(current) : next;
        return resolved ? pathname : null;
      });
    },
    [pathname]
  );

  const setNotifOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setNotifOpenPath((prevPath) => {
        const current = prevPath === pathname;
        const resolved = typeof next === "function" ? next(current) : next;
        return resolved ? pathname : null;
      });
    },
    [pathname]
  );

  const setUserMenuOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setUserMenuOpenPath((prevPath) => {
        const current = prevPath === pathname;
        const resolved = typeof next === "function" ? next(current) : next;
        return resolved ? pathname : null;
      });
    },
    [pathname]
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Client-side session guard as defense-in-depth
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const target = pathname ? `/login?callbackUrl=${encodeURIComponent(pathname)}` : "/login";
      router.replace(target);
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  // Fetch user notifications when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    fetch("/api/notifications?limit=6")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            notifications?: NotificationItem[];
            data?: { notifications?: NotificationItem[] };
          } | null
        ) => {
          const items = payload?.data?.notifications ?? payload?.notifications;
          if (active && Array.isArray(items)) {
            setNotifications(items);
          }
        }
      )
      .catch(() => {
        // Endpoint may not be seeded yet; fail quietly
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  // Keyboard shortcuts: Cmd/Ctrl+K or '/' to focus search, Escape to close popovers
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setNotifOpenPath(null);
        setUserMenuOpenPath(null);
        setMobileOpenPath(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpenPath(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpenPath(null);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const visibleSections = useMemo(() => {
    const activeRole: UserRole = role ?? "candidate";
    return NAV_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.roles || item.roles.includes(activeRole)
      ),
    })).filter((section) => section.items.length > 0);
  }, [role]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleSearchSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const q = searchQuery.trim();
      if (!q) return;
      router.push(`/organizations?q=${encodeURIComponent(q)}`);
    },
    [searchQuery, router]
  );

  const handleMarkAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
    } catch {
      // Ignore if endpoint is unavailable
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    toast.info("Signing out", "Terminating your encrypted session.");
    await logout("/login");
  }, [logout, toast]);

  const activeRole: UserRole = role ?? "candidate";
  const initials = getInitials(user?.name, user?.email);

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-[#19283C] px-3",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#18D5E5]/40 bg-[#080D18] text-[#18D5E5] shadow-[0_0_16px_rgba(24,213,229,0.22)]">
            <ShieldCheckIcon size={19} />
          </span>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-[#EAF0F8]">
                Offer<span className="text-[#18D5E5]">Trust</span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#EAF0F8]/45">
                Trust OS
              </span>
            </div>
          )}
        </Link>

        {!collapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Collapse sidebar"
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#EAF0F8]/55 transition-colors hover:bg-[#19283C] hover:text-[#18D5E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5] lg:inline-flex"
          >
            <PanelLeftCloseIcon size={17} />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="hidden justify-center border-b border-[#19283C] py-2 lg:flex">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            aria-label="Expand sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#EAF0F8]/55 transition-colors hover:bg-[#19283C] hover:text-[#18D5E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
          >
            <PanelLeftOpenIcon size={17} />
          </button>
        </div>
      )}

      {/* Navigation Sections */}
      <nav
        aria-label="Workspace navigation"
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      >
        {visibleSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EAF0F8]/40">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname?.startsWith(`${item.href}/`));

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium transition-all duration-150",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]",
                        collapsed && "justify-center px-0",
                        isActive
                          ? "border border-[#18D5E5]/35 bg-[#18D5E5]/12 text-[#18D5E5] shadow-[inset_0_1px_0_rgba(24,213,229,0.18)]"
                          : "border border-transparent text-[#EAF0F8]/70 hover:border-[#19283C] hover:bg-[#19283C]/65 hover:text-[#EAF0F8]"
                      )}
                    >
                      <Icon
                        size={18}
                        className={cn(
                          "shrink-0 transition-colors",
                          isActive
                            ? "text-[#18D5E5]"
                            : "text-[#EAF0F8]/55 group-hover:text-[#18D5E5]"
                        )}
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge && (
                            <span className="rounded bg-[#18D5E5]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#18D5E5]">
                              {item.badge}
                            </span>
                          )}
                          {item.href === "/notifications" && unreadCount > 0 && (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#18D5E5] px-1.5 font-mono text-[10px] font-bold text-[#080D18]">
                              {unreadCount}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom status telemetry */}
      <div className="shrink-0 border-t border-[#19283C] p-3">
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl border border-[#19283C] bg-[#080D18]/80 p-2.5",
            collapsed && "justify-center p-2"
          )}
        >
          <RadarIcon size={16} className="shrink-0 text-[#32D583]" />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-[#EAF0F8]">
                Shield Engine
              </p>
              <p className="truncate font-mono text-[10px] text-[#32D583]">
                ONLINE • ZERO-TRUST
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#080D18] text-[#EAF0F8]">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-[#19283C] bg-[#101B2D]/95 backdrop-blur-xl transition-all duration-200 lg:block",
          sidebarCollapsed ? "w-[74px]" : "w-64"
        )}
      >
        {renderNavContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Sidebar Backdrop + Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-[#080D18]/80 backdrop-blur-sm"
          />
          <aside
            aria-label="Mobile navigation drawer"
            className="fixed inset-y-0 left-0 z-50 w-72 border-r border-[#19283C] bg-[#101B2D] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-[#EAF0F8]/70 hover:bg-[#19283C] hover:text-[#EAF0F8]"
            >
              <XIcon size={18} />
            </button>
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#19283C] bg-[#080D18]/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#19283C] bg-[#101B2D] text-[#EAF0F8] hover:border-[#18D5E5]/50 hover:text-[#18D5E5] lg:hidden"
            >
              <MenuIcon size={18} />
            </button>

            {/* Search bar */}
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative w-full max-w-md"
            >
              <SearchIcon
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#EAF0F8]/45"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search verified companies, domains, or reports..."
                aria-label="Search organizations and reports"
                className="h-9 w-full rounded-xl border border-[#19283C] bg-[#101B2D]/90 pl-9 pr-14 text-sm text-[#EAF0F8] placeholder:text-[#EAF0F8]/40 transition-colors focus:border-[#18D5E5] focus:outline-none focus:ring-2 focus:ring-[#18D5E5]/30"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#19283C] bg-[#080D18] px-1.5 py-0.5 font-mono text-[10px] text-[#EAF0F8]/45 sm:inline-block">
                ⌘K
              </kbd>
            </form>
          </div>

          {/* Right Controls: Notifications + User Dropdown */}
          <div className="flex items-center gap-2.5">
            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setUserMenuOpen(false);
                }}
                aria-expanded={notifOpen}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#19283C] bg-[#101B2D] text-[#EAF0F8]/80 transition-colors hover:border-[#18D5E5]/45 hover:text-[#18D5E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
              >
                <BellIcon size={17} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#18D5E5] px-1 font-mono text-[10px] font-bold text-[#080D18]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Recent notifications"
                  className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#19283C] bg-[#101B2D] shadow-[0_20px_50px_rgba(3,6,14,0.8)]"
                >
                  <div className="flex items-center justify-between border-b border-[#19283C] px-4 py-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#EAF0F8]">
                      Security Alerts
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-[#18D5E5] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 divide-y divide-[#19283C] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#EAF0F8]/55">
                        No recent alerts. All trust signals are nominal.
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <Link
                          key={item.id}
                          href={item.link || "/notifications"}
                          onClick={() => setNotifOpen(false)}
                          className={cn(
                            "block px-4 py-3 transition-colors hover:bg-[#19283C]/60",
                            !item.isRead && "bg-[#18D5E5]/[0.04]"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#EAF0F8]">
                              {item.title}
                            </p>
                            {!item.isRead && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#18D5E5]" />
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-[#EAF0F8]/65">
                            {item.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>

                  <div className="border-t border-[#19283C] bg-[#080D18]/50 px-4 py-2.5 text-center">
                    <Link
                      href="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-[#18D5E5] hover:underline"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* User Dropdown */}
            <ThemeToggle />
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="flex h-9 items-center gap-2.5 rounded-xl border border-[#19283C] bg-[#101B2D] pl-1.5 pr-2.5 text-left transition-colors hover:border-[#18D5E5]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18D5E5]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#18D5E5]/15 font-mono text-xs font-bold text-[#18D5E5]">
                  {initials}
                </span>
                <div className="hidden min-w-0 sm:block">
                  <p className="max-w-[120px] truncate text-xs font-semibold text-[#EAF0F8]">
                    {user?.name || "Trust Member"}
                  </p>
                </div>
                <ChevronDownIcon size={14} className="text-[#EAF0F8]/55" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  aria-label="User menu"
                  className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-[#19283C] bg-[#101B2D] shadow-[0_20px_50px_rgba(3,6,14,0.8)]"
                >
                  <div className="border-b border-[#19283C] px-4 py-3.5">
                    <p className="truncate text-sm font-semibold text-[#EAF0F8]">
                      {user?.name || "Authenticated User"}
                    </p>
                    <p className="truncate text-xs text-[#EAF0F8]/55">
                      {user?.email || ""}
                    </p>
                    <span
                      className={cn(
                        "mt-2 inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide",
                        ROLE_BADGE_COLORS[activeRole]
                      )}
                    >
                      {ROLE_LABELS[activeRole]}
                    </span>
                  </div>

                  <div className="p-1.5">
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#EAF0F8]/80 transition-colors hover:bg-[#19283C] hover:text-[#EAF0F8]"
                    >
                      <UserIcon size={16} className="text-[#18D5E5]" />
                      <span>Profile & Identity</span>
                    </Link>
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#EAF0F8]/80 transition-colors hover:bg-[#19283C] hover:text-[#EAF0F8]"
                    >
                      <SettingsIcon size={16} className="text-[#18D5E5]" />
                      <span>Security Settings</span>
                    </Link>
                  </div>

                  <div className="border-t border-[#19283C] p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#F36B72] transition-colors hover:bg-[#F36B72]/10 cursor-pointer"
                    >
                      <LogOutIcon size={16} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main id="main-content" tabIndex={-1} className="relative flex-1 bg-[#080D18] p-4 outline-none sm:p-6 lg:p-8">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-[#101B2D]" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="h-32 animate-pulse rounded-2xl border border-[#19283C] bg-[#101B2D]/70" />
                <div className="h-32 animate-pulse rounded-2xl border border-[#19283C] bg-[#101B2D]/70" />
                <div className="h-32 animate-pulse rounded-2xl border border-[#19283C] bg-[#101B2D]/70" />
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
