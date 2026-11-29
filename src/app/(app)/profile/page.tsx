"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  ErrorState,
  Input,
  LoadingSkeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import {
  CheckCircleIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/layout/Icons";
import type { PublicUser, UserProfile, UserRole } from "@/lib/db/types";
import { formatDate } from "@/lib/utils";

interface ProfileApiResponse {
  user: PublicUser;
  profile: UserProfile | null;
}

const ROLE_META: Record<UserRole, { label: string; variant: BadgeVariant }> = {
  candidate: { label: "Candidate", variant: "active" },
  hr: { label: "HR / Recruiter", variant: "verified" },
  company: { label: "Organization", variant: "pending" },
  admin: { label: "Administrator", variant: "suspicious" },
};

function computeInitials(
  firstName: string,
  lastName: string,
  email?: string
): string {
  const first = firstName.trim()[0] ?? "";
  const last = lastName.trim()[0] ?? "";
  const combined = `${first}${last}`.toUpperCase();
  if (combined) return combined;
  return (email?.[0] ?? "U").toUpperCase();
}

export default function ProfilePage() {
  const { update: updateSession } = useAuth();
  const toast = useToast();

  const [userRecord, setUserRecord] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [industry, setIndustry] = useState("");
  const [experience, setExperience] = useState("");
  const [bio, setBio] = useState("");

  const applyProfilePayload = useCallback((payload: ProfileApiResponse) => {
    setUserRecord(payload.user);
    const p = payload.profile;
    setFirstName(p?.firstName ?? "");
    setLastName(p?.lastName ?? "");
    setPhone(p?.phone ?? "");
    setLocation(p?.location ?? "");
    setIndustry(p?.industry ?? "");
    setExperience(p?.experience ?? "");
    setBio(p?.bio ?? "");
  }, []);

  const fetchProfileData = useCallback(async () => {
    const res = await fetch("/api/profile");
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.error?.message ?? "Failed to fetch profile.");
    }
    return json.data as ProfileApiResponse;
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchProfileData();
      applyProfilePayload(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your profile."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchProfileData, applyProfilePayload]);

  useEffect(() => {
    let active = true;
    fetchProfileData()
      .then((payload) => {
        if (!active) return;
        applyProfilePayload(payload);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load your profile."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchProfileData, applyProfilePayload]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      toast.error(
        "Name fields required",
        "Both first name and last name are required."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
          phone: phone.trim() || null,
          location: location.trim() || null,
          industry: industry.trim() || null,
          experience: experience.trim() || null,
          bio: bio.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message ?? "Failed to save profile changes."
        );
      }

      const updated = json.data as ProfileApiResponse;
      setUserRecord(updated.user);
      await updateSession({
        name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      toast.success(
        "Profile updated",
        "Your identity details have been saved securely."
      );
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="avatar" />
        <LoadingSkeleton variant="card" count={1} />
      </div>
    );
  }

  if (error || !userRecord) {
    return (
      <ErrorState
        title="Profile Unavailable"
        description={error ?? "Unable to load your identity profile."}
        onRetry={() => void loadProfile()}
      />
    );
  }

  const initials = computeInitials(firstName, lastName, userRecord.email);
  const fullName =
    `${firstName} ${lastName}`.trim() ||
    userRecord.profile?.displayName ||
    userRecord.email;
  const roleMeta = ROLE_META[userRecord.role];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Badge variant="active" dot size="sm">
          Identity & Credentials
        </Badge>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
          Profile & Identity
        </h1>
        <p className="mt-1 text-sm text-offwhite/65">
          Manage your OfferTrust workspace identity, contact details, and professional metadata.
        </p>
      </div>

      {/* Profile Header Card */}
      <Card accent="cyan">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-cyan/40 bg-cyan/15 font-mono text-xl font-bold text-cyan shadow-[0_0_24px_rgba(24,213,229,0.2)]"
            >
              {initials}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="truncate text-xl font-bold text-offwhite">
                  {fullName}
                </h2>
                <Badge variant={roleMeta.variant} size="sm">
                  {roleMeta.label}
                </Badge>
                {userRecord.emailVerified && (
                  <Badge variant="verified" dot size="sm">
                    Verified Email
                  </Badge>
                )}
              </div>
              <p className="truncate font-mono text-xs text-offwhite/65">
                {userRecord.email}
              </p>
              <p className="text-xs text-offwhite/45">
                Member since {formatDate(userRecord.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-offwhite/10 bg-navy/70 px-3.5 py-2 text-xs text-offwhite/70">
            <ShieldCheckIcon size={16} className="text-emerald" />
            <span>Zero-Trust Identity Active</span>
          </div>
        </div>
      </Card>

      {/* Editable Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon size={18} className="text-cyan" />
            <span>Personal & Professional Details</span>
          </CardTitle>
          <CardDescription>
            This information is visible only to you unless explicitly consented in reports or employer registries.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
              />
              <Input
                label="Last Name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
              />
              <Input
                label="Phone Number"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 010-9988"
              />
              <Input
                label="Location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. San Francisco, CA"
              />
              <Input
                label="Industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. Cybersecurity & Cloud"
              />
              <Input
                label="Experience Level"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="e.g. 6+ years"
              />
            </div>

            <Textarea
              label="Bio / Security Notes"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Brief professional summary or verification notes..."
              rows={4}
            />

            <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => void loadProfile()}
                disabled={saving}
              >
                Reset
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                icon={<CheckCircleIcon size={16} />}
              >
                Save Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
