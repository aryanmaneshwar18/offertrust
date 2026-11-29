"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingSkeleton,
  useToast,
} from "@/components/ui";
import { ConsentSwitch } from "@/components/privacy/ConsentControls";
import {
  ArrowRightIcon,
  BellIcon,
  KeyIcon,
  LockIcon,
  LogOutIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import type { PublicUser, UserProfile } from "@/lib/db/types";
import { formatDate, formatRelativeTime } from "@/lib/utils";

interface SettingsPreferences {
  emailAlerts: boolean;
  securityDigests: boolean;
  fraudAlerts: boolean;
  defaultAnonymousReports: boolean;
  hasPublicBenchmark?: boolean;
}

interface SettingsApiResponse {
  user: PublicUser;
  profile: UserProfile | null;
  preferences: SettingsPreferences;
}

export default function SettingsPage() {
  const { logout } = useAuth();
  const toast = useToast();

  const [userRecord, setUserRecord] = useState<PublicUser | null>(null);
  const [preferences, setPreferences] = useState<SettingsPreferences>({
    emailAlerts: true,
    securityDigests: true,
    fraudAlerts: true,
    defaultAnonymousReports: false,
    hasPublicBenchmark: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingPref, setSavingPref] = useState(false);

  const fetchSettingsData = useCallback(async () => {
    const res = await fetch("/api/profile");
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.error?.message ?? "Failed to load settings.");
    }
    return json.data as SettingsApiResponse;
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchSettingsData();
      setUserRecord(payload.user);
      if (payload.preferences) {
        setPreferences(payload.preferences);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load security settings."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchSettingsData]);

  useEffect(() => {
    let active = true;
    fetchSettingsData()
      .then((payload) => {
        if (!active) return;
        setUserRecord(payload.user);
        if (payload.preferences) {
          setPreferences(payload.preferences);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load security settings."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSettingsData]);

  const updatePreference = async (
    key: keyof Omit<SettingsPreferences, "hasPublicBenchmark">,
    value: boolean,
    label: string
  ) => {
    const nextPrefs = { ...preferences, [key]: value };
    setPreferences(nextPrefs);
    setSavingPref(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferences: {
            emailAlerts: nextPrefs.emailAlerts,
            securityDigests: nextPrefs.securityDigests,
            fraudAlerts: nextPrefs.fraudAlerts,
            defaultAnonymousReports: nextPrefs.defaultAnonymousReports,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to update security preference."
        );
      }
      toast.success("Preference updated", `${label} ${value ? "enabled" : "disabled"}.`);
    } catch (err) {
      setPreferences(preferences);
      toast.error(
        "Update failed",
        err instanceof Error ? err.message : "Could not save preference."
      );
    } finally {
      setSavingPref(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-lg" />
        <LoadingSkeleton variant="card" count={2} />
      </div>
    );
  }

  if (error || !userRecord) {
    return (
      <ErrorState
        title="Security Settings Unavailable"
        description={error ?? "Unable to load account security settings."}
        onRetry={() => void loadSettings()}
      />
    );
  }

  const isDemoMode = Boolean(
    userRecord.isDemo || userRecord.email.endsWith("@offertrust.demo")
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Badge variant="verified" dot size="sm">
          Account Security & Governance
        </Badge>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
          Security Settings & Preferences
        </h1>
        <p className="mt-1 text-sm text-offwhite/65">
          Inspect active session telemetry, tune security alert channels, and enforce strict privacy defaults.
        </p>
      </div>

      {/* Demo Mode Banner */}
      {isDemoMode && (
        <Card accent="amber" padding="sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlertIcon
                size={19}
                className="mt-0.5 shrink-0 text-amber"
              />
              <div>
                <p className="text-sm font-semibold text-offwhite">
                  Demo Sandbox Environment Active
                </p>
                <p className="text-xs text-offwhite/70">
                  You are signed in with a pre-seeded OfferTrust demo account ({userRecord.email}). All forensic pipelines and consent controls run against sandboxed local storage.
                </p>
              </div>
            </div>
            <Badge variant="pending" size="sm">
              DEMO MODE
            </Badge>
          </div>
        </Card>
      )}

      {/* Session Info Card */}
      <Card accent="cyan">
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyIcon size={18} className="text-cyan" />
              <span>Active Session Telemetry</span>
            </CardTitle>
            <CardDescription>
              Encrypted NextAuth JWT session details for your current workspace
            </CardDescription>
          </div>
          <Badge variant="verified" dot pulse size="sm">
            Authenticated
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="divide-y divide-offwhite/10 rounded-xl border border-offwhite/10 bg-obsidian/60">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-offwhite/55">Account Email</span>
              <span className="font-mono text-xs text-offwhite">
                {userRecord.email}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-offwhite/55">Account Role</span>
              <span className="font-mono text-xs uppercase text-cyan">
                {userRecord.role}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-offwhite/55">Email Verification</span>
              <Badge
                variant={userRecord.emailVerified ? "verified" : "pending"}
                size="sm"
              >
                {userRecord.emailVerified ? "Verified" : "Unverified"}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-offwhite/55">Last Login</span>
              <span className="font-mono text-xs text-offwhite/80">
                {userRecord.lastLoginAt
                  ? `${formatRelativeTime(userRecord.lastLoginAt)} (${formatDate(userRecord.lastLoginAt)})`
                  : "Current session"}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="text-offwhite/55">User Identifier</span>
              <span className="font-mono text-xs text-offwhite/65">
                {userRecord.id}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Link href="/profile">
              <Button variant="secondary" size="sm">
                Edit Profile Identity
              </Button>
            </Link>
            <Button
              variant="danger"
              size="sm"
              onClick={() => void logout("/login")}
              icon={<LogOutIcon size={15} />}
            >
              Sign Out Current Session
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellIcon size={18} className="text-cyan" />
            <span>Notification Preferences</span>
          </CardTitle>
          <CardDescription>
            Choose which security signals and forensic status alerts are routed to your inbox
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ConsentSwitch
            label="Verification & Report Alerts"
            description="Notify immediately when a document analysis or verification report completes"
            checked={preferences.emailAlerts}
            disabled={savingPref}
            onChange={(val) =>
              void updatePreference("emailAlerts", val, "Verification alerts")
            }
          />
          <ConsentSwitch
            label="Weekly Security Digests"
            description="Periodic summary of domain anomalies, lookalike threats, and consent expirations"
            checked={preferences.securityDigests}
            disabled={savingPref}
            onChange={(val) =>
              void updatePreference("securityDigests", val, "Security digests")
            }
          />
          <ConsentSwitch
            label="High-Risk Fraud Advisories"
            description="Priority alerts when a reported recruiter or domain matches your scanned offers"
            checked={preferences.fraudAlerts}
            disabled={savingPref}
            onChange={(val) =>
              void updatePreference("fraudAlerts", val, "Fraud advisories")
            }
          />
        </CardContent>
      </Card>

      {/* Privacy Defaults */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockIcon size={18} className="text-emerald" />
            <span>Privacy & Zero-Trust Defaults</span>
          </CardTitle>
          <CardDescription>
            Configure default anonymity rules for fraud submissions and compensation benchmarks
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ConsentSwitch
            label="Anonymous Fraud Reporting by Default"
            description="Pre-select identity shielding when filing new fraud intelligence reports"
            checked={preferences.defaultAnonymousReports}
            disabled={savingPref}
            onChange={(val) =>
              void updatePreference(
                "defaultAnonymousReports",
                val,
                "Anonymous reporting default"
              )
            }
          />

          <div className="flex flex-col gap-3 rounded-xl border border-offwhite/10 bg-navy/65 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheckIcon
                size={18}
                className="mt-0.5 shrink-0 text-emerald"
              />
              <div>
                <p className="text-sm font-semibold text-offwhite">
                  Compensation Consent Status
                </p>
                <p className="text-xs text-offwhite/65">
                  {preferences.hasPublicBenchmark
                    ? "At least one compensation record is currently opted into anonymized market benchmarks."
                    : "All compensation records are strictly private in your encrypted vault."}
                </p>
              </div>
            </div>
            <Link href="/consent">
              <Button
                variant="outline"
                size="sm"
                icon={<ArrowRightIcon size={14} />}
                iconPosition="right"
              >
                Manage Consent Vault
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
