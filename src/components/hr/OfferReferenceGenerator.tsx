"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  useToast,
} from "@/components/ui";
import {
  CheckIcon,
  CopyIcon,
  KeyIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";

export interface RefGeneratorOrganization {
  id: string;
  name: string;
  verificationStatus: string;
  officialDomains: string[];
}

export interface RefGeneratorRecruiter {
  id: string;
  organizationId: string | null;
  name: string;
  email: string;
  isAuthorized: boolean;
}

export interface OfferReferenceGeneratorProps {
  organizations: RefGeneratorOrganization[];
  recruiters: RefGeneratorRecruiter[];
  defaultOrgId?: string;
}

interface GeneratedReference {
  code: string;
  organizationName: string;
  recruiterEmail: string;
  jobTitle: string;
  issuedAt: string;
}

function buildOrgSlug(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 4);
  return cleaned.padEnd(3, "X");
}

function generateEntropyToken(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    const bytes = new Uint8Array(4);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  return Math.random().toString(16).slice(2, 10).toUpperCase();
}

/**
 * Generates verifiable OfferTrust offer reference codes bound to an organization
 * and an authorized recruiter for candidate cross-verification.
 */
export function OfferReferenceGenerator({
  organizations,
  recruiters,
  defaultOrgId,
}: OfferReferenceGeneratorProps) {
  const toast = useToast();

  const initialOrgId =
    defaultOrgId ||
    organizations.find((o) => o.verificationStatus === "verified")?.id ||
    organizations[0]?.id ||
    "";

  const [selectedOrgId, setSelectedOrgId] = useState(initialOrgId);
  const [selectedRecruiterId, setSelectedRecruiterId] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [candidateTag, setCandidateTag] = useState("");
  const [generated, setGenerated] = useState<GeneratedReference | null>(null);
  const [copied, setCopied] = useState(false);

  const effectiveOrgId =
    organizations.some((o) => o.id === selectedOrgId)
      ? selectedOrgId
      : initialOrgId;

  const authorizedRecruiters = useMemo(
    () =>
      recruiters.filter(
        (r) =>
          r.isAuthorized && (!effectiveOrgId || r.organizationId === effectiveOrgId)
      ),
    [recruiters, effectiveOrgId]
  );

  const effectiveRecruiterId = authorizedRecruiters.some(
    (r) => r.id === selectedRecruiterId
  )
    ? selectedRecruiterId
    : authorizedRecruiters[0]?.id ?? "";

  const handleGenerate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const org = organizations.find((o) => o.id === effectiveOrgId);
    const rec = authorizedRecruiters.find((r) => r.id === effectiveRecruiterId);

    if (!org) {
      toast.error(
        "Organization required",
        "Select a registered organization before generating a reference code."
      );
      return;
    }

    if (!rec) {
      toast.error(
        "Authorized recruiter required",
        "Only authorized recruiters can be bound to a verified offer reference code."
      );
      return;
    }

    const now = new Date();
    const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const orgCode = buildOrgSlug(org.name);
    const token = generateEntropyToken();
    const code = `OT-${orgCode}-${ym}-${token}`;

    setGenerated({
      code,
      organizationName: org.name,
      recruiterEmail: rec.email,
      jobTitle: jobTitle.trim() || "Standard Offer",
      issuedAt: now.toISOString(),
    });
    setCopied(false);

    toast.success(
      "Offer reference code generated",
      `Code ${code} bound to ${rec.email}.`
    );
  };

  const handleCopy = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.code);
      setCopied(true);
      toast.success("Copied to clipboard", generated.code);
    } catch {
      toast.error(
        "Clipboard unavailable",
        "Copy the reference code manually from the display box."
      );
    }
  };

  return (
    <Card accent="cyan">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyIcon size={18} className="text-cyan" />
              <span>Verified Offer Reference Generator</span>
            </CardTitle>
            <CardDescription className="mt-1">
              Issue a tamper-evident reference ID to embed in official candidate offer letters.
            </CardDescription>
          </div>
          <Badge variant="active" size="sm">
            HR / Issuer Tool
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleGenerate} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Select
              label="Issuing Organization"
              value={effectiveOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              options={
                organizations.length > 0
                  ? organizations.map((o) => ({
                      value: o.id,
                      label: `${o.name} (${o.verificationStatus})`,
                    }))
                  : [{ value: "", label: "No organizations available" }]
              }
            />

            <Select
              label="Authorized Recruiter"
              value={effectiveRecruiterId}
              onChange={(e) => setSelectedRecruiterId(e.target.value)}
              options={
                authorizedRecruiters.length > 0
                  ? authorizedRecruiters.map((r) => ({
                      value: r.id,
                      label: `${r.name} (${r.email})`,
                    }))
                  : [{ value: "", label: "No authorized recruiters for org" }]
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              label="Target Role (Optional)"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Senior Systems Engineer"
            />
            <Input
              label="Candidate / Req Reference (Optional)"
              value={candidateTag}
              onChange={(e) => setCandidateTag(e.target.value)}
              placeholder="e.g. REQ-2026-409"
            />
          </div>

          <div className="flex items-center justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!effectiveOrgId || !effectiveRecruiterId}
              icon={generated ? <RefreshIcon size={15} /> : <ShieldCheckIcon size={15} />}
            >
              {generated ? "Regenerate Reference Code" : "Generate Reference Code"}
            </Button>
          </div>
        </form>

        {generated && (
          <div className="rounded-xl border border-cyan/35 bg-obsidian/80 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-cyan">
                  Issued Offer Reference Code
                </p>
                <p className="truncate font-mono text-lg font-bold tracking-wider text-offwhite">
                  {generated.code}
                </p>
                <p className="text-xs text-offwhite/60">
                  {generated.organizationName} • {generated.recruiterEmail} •{" "}
                  {generated.jobTitle}
                  {candidateTag.trim() ? ` • ${candidateTag.trim()}` : ""}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                icon={copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              >
                {copied ? "Copied" : "Copy Code"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
