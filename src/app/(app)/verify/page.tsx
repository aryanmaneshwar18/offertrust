"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  BuildingIcon,
  FileCheckIcon,
  LockIcon,
  MailIcon,
  ScanIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/layout/Icons";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  ProgressBar,
  UploadZone,
  type UploadFileItem,
} from "@/components/ui";
import { useToast } from "@/components/ui/ToastProvider";
import { ProcessingAnimation } from "@/components/verification/ProcessingAnimation";
import { formatRelativeTime } from "@/lib/utils";
import type { StageResult, VerificationResult } from "@/lib/verification/types";

interface MetadataFormState {
  companyName: string;
  recruiterName: string;
  recruiterEmail: string;
  jobTitle: string;
  referenceId: string;
}

interface RecentDocumentItem {
  id: string;
  fileName: string;
  companyName: string | null;
  status: string;
  riskLevel: string | null;
  reportCode: string | null;
  verificationStatus: string | null;
  createdAt: string;
}

interface UploadApiResponse {
  success: boolean;
  data?: {
    document: { id: string; fileName: string };
    sha256Hash: string;
  };
  error?: { message?: string };
}

function uploadWithProgress(
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/documents/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText) as UploadApiResponse;
        if (xhr.status >= 200 && xhr.status < 300 && parsed.success) {
          onProgress(100);
          resolve(parsed);
        } else {
          reject(new Error(parsed.error?.message || "Document upload failed."));
        }
      } catch {
        reject(new Error("Unexpected server response during upload."));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading document."));
    };

    xhr.send(formData);
  });
}

export default function VerifyOfferPage() {
  const router = useRouter();
  const toast = useToast();

  const [selectedFiles, setSelectedFiles] = React.useState<UploadFileItem[]>([]);
  const [form, setForm] = React.useState<MetadataFormState>({
    companyName: "",
    recruiterName: "",
    recruiterEmail: "",
    jobTitle: "",
    referenceId: "",
  });

  const [phase, setPhase] = React.useState<
    "idle" | "uploading" | "processing" | "complete"
  >("idle");
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [completedStages, setCompletedStages] = React.useState<StageResult[]>();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [recentDocs, setRecentDocs] = React.useState<RecentDocumentItem[]>([]);

  React.useEffect(() => {
    let active = true;
    fetch("/api/documents?limit=5")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { success?: boolean; data?: RecentDocumentItem[] } | null) => {
        if (active && payload?.success && Array.isArray(payload.data)) {
          setRecentDocs(payload.data);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const handleFieldChange =
    (field: keyof MetadataFormState) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const activeFile = selectedFiles[0]?.file;
    if (!activeFile) {
      setErrorMessage("Please select or drop an offer letter (PDF, PNG, or JPG) first.");
      return;
    }

    if (
      form.recruiterEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.recruiterEmail.trim())
    ) {
      setErrorMessage("Please enter a valid recruiter email address.");
      return;
    }

    try {
      setPhase("uploading");
      setUploadProgress(10);
      setCompletedStages(undefined);

      const formData = new FormData();
      formData.append("file", activeFile);
      if (form.companyName.trim()) formData.append("companyName", form.companyName.trim());
      if (form.recruiterName.trim()) formData.append("recruiterName", form.recruiterName.trim());
      if (form.recruiterEmail.trim()) formData.append("recruiterEmail", form.recruiterEmail.trim());
      if (form.jobTitle.trim()) formData.append("jobTitle", form.jobTitle.trim());
      if (form.referenceId.trim()) formData.append("referenceId", form.referenceId.trim());

      const uploadRes = await uploadWithProgress(formData, setUploadProgress);
      const documentId = uploadRes.data?.document.id;
      if (!documentId) {
        throw new Error("Document ID missing after upload.");
      }

      setPhase("processing");

      const verifyRes = await fetch(`/api/documents/${encodeURIComponent(documentId)}/verify`, {
        method: "POST",
      });
      const verifyPayload = (await verifyRes.json()) as {
        success: boolean;
        data?: VerificationResult;
        error?: { message?: string };
      };

      if (!verifyRes.ok || !verifyPayload.success || !verifyPayload.data) {
        throw new Error(
          verifyPayload.error?.message || "Verification pipeline failed to complete."
        );
      }

      setCompletedStages(verifyPayload.data.stages);
      setPhase("complete");
      toast.success(
        "Verification Complete",
        `Report ${verifyPayload.data.reportCode} is ready.`
      );

      window.setTimeout(() => {
        router.push(`/verify/${documentId}`);
      }, 950);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to verify this document right now.";
      setErrorMessage(msg);
      setPhase("idle");
      toast.error("Verification Failed", msg);
    }
  };

  const isBusy = phase === "uploading" || phase === "processing" || phase === "complete";

  return (
    <div className="mx-auto max-w-6xl space-y-8 animate-[fade-in_0.25s_ease-out]">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-cyan">
            <ScanIcon size={13} />
            <span>Zero-Trust Offer Verification</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Verify an Employment Offer Letter
          </h1>
          <p className="max-w-2xl text-sm text-offwhite/65">
            Upload your offer PDF or screenshot to run SHA-256 fingerprinting, domain &
            typosquatting analysis, authorized recruiter checks, and rule-based fraud detection.
          </p>
        </div>

        <Link
          href="/documents"
          className="inline-flex items-center gap-2 rounded-xl border border-offwhite/15 bg-navy/80 px-4 py-2 text-xs font-medium text-offwhite/85 transition-colors hover:border-cyan/40 hover:text-cyan"
        >
          <span>View Document Vault</span>
          <ArrowRightIcon size={14} />
        </Link>
      </div>

      {/* Processing Pipeline View */}
      {(phase === "processing" || phase === "complete") && (
        <ProcessingAnimation
          isRunning={phase === "processing"}
          completedStages={completedStages}
          fileName={selectedFiles[0]?.file.name}
          error={errorMessage}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Upload & Metadata Form */}
        <div className="lg:col-span-8">
          <Card accent="cyan" padding="lg">
            <CardHeader>
              <CardTitle>1. Artifact Upload & Sender Context</CardTitle>
              <CardDescription>
                Accepted formats: PDF, PNG, JPG up to 10 MB. Adding recruiter email improves domain
                and impersonation detection.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <UploadZone
                  files={selectedFiles}
                  onFilesAdded={(items) => {
                    setSelectedFiles(items.slice(0, 1));
                    setErrorMessage(null);
                  }}
                  onFileRemove={() => setSelectedFiles([])}
                  multiple={false}
                  maxFiles={1}
                  maxSizeBytes={10 * 1024 * 1024}
                  disabled={isBusy}
                  label="Drop Offer Letter PDF or Screenshot Here"
                  hint="PDF, PNG, or JPG · Max 10 MB · Encrypted local vault"
                />

                {phase === "uploading" && (
                  <div className="rounded-xl border border-cyan/30 bg-obsidian/70 p-4">
                    <ProgressBar
                      value={uploadProgress}
                      color="cyan"
                      showValue
                      label="Uploading encrypted artifact..."
                    />
                  </div>
                )}

                <div className="space-y-4 border-t border-offwhite/10 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-offwhite/75">
                      Optional Offer Context (Recommended)
                    </h3>
                    <span className="font-mono text-[11px] text-offwhite/45">
                      Supplements OCR / PDF parsing
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Company Name"
                      placeholder="e.g. NovaTech Solutions"
                      value={form.companyName}
                      onChange={handleFieldChange("companyName")}
                      disabled={isBusy}
                      icon={<BuildingIcon size={16} />}
                    />
                    <Input
                      label="Recruiter Email"
                      type="email"
                      placeholder="e.g. sarah.chen@novatech.io"
                      value={form.recruiterEmail}
                      onChange={handleFieldChange("recruiterEmail")}
                      disabled={isBusy}
                      icon={<MailIcon size={16} />}
                    />
                    <Input
                      label="Recruiter Name"
                      placeholder="e.g. Sarah Chen"
                      value={form.recruiterName}
                      onChange={handleFieldChange("recruiterName")}
                      disabled={isBusy}
                      icon={<UserIcon size={16} />}
                    />
                    <Input
                      label="Job Title"
                      placeholder="e.g. Senior Systems Engineer"
                      value={form.jobTitle}
                      onChange={handleFieldChange("jobTitle")}
                      disabled={isBusy}
                      icon={<FileCheckIcon size={16} />}
                    />
                  </div>

                  <Input
                    label="Offer Reference ID"
                    placeholder="e.g. NVT-2026-88412"
                    value={form.referenceId}
                    onChange={handleFieldChange("referenceId")}
                    disabled={isBusy}
                    helperText="Optional requisition or offer code printed on the letterhead."
                  />
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2 text-xs text-offwhite/55">
                    <LockIcon size={14} className="text-emerald" />
                    <span>Files are hashed locally and restricted to your account.</span>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    loading={isBusy}
                    disabled={selectedFiles.length === 0 || isBusy}
                    icon={<ShieldCheckIcon size={18} />}
                  >
                    {phase === "uploading"
                      ? "Uploading..."
                      : phase === "processing"
                      ? "Verifying..."
                      : phase === "complete"
                      ? "Opening Report..."
                      : "Run 10-Stage Verification"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right: Security Pillars & Recent Verifications */}
        <div className="space-y-6 lg:col-span-4">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="text-base">What OfferTrust Inspects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-offwhite/70">
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
                <p className="font-semibold text-offwhite">1. Domain & Lookalike Defense</p>
                <p className="mt-1 text-offwhite/60">
                  Flags free webmail (Gmail, ProtonMail), disposable domains, and typosquatted
                  lookalike corporate domains.
                </p>
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
                <p className="font-semibold text-offwhite">2. Fraud & Coercion Patterns</p>
                <p className="mt-1 text-offwhite/60">
                  Rule-based Analysis (Demo Mode) detects equipment deposits, crypto requests,
                  24-hour deadlines, and premature PII demands.
                </p>
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
                <p className="font-semibold text-offwhite">3. Fingerprint & Registry Cross-Check</p>
                <p className="mt-1 text-offwhite/60">
                  Matches SHA-256 and Jaccard text similarity against known templates and verified
                  employer/recruiter registries.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card padding="md">
            <CardHeader>
              <CardTitle className="text-base">Recent Verifications</CardTitle>
              <CardDescription className="text-xs">
                Jump back into an existing verification report.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {recentDocs.length === 0 ? (
                <p className="text-xs text-offwhite/50">
                  No documents uploaded yet. Upload your first offer letter to generate a report.
                </p>
              ) : (
                recentDocs.map((item) => (
                  <Link
                    key={item.id}
                    href={`/verify/${item.id}`}
                    className="block rounded-xl border border-offwhite/10 bg-obsidian/60 p-3 transition-colors hover:border-cyan/40 hover:bg-slate/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-offwhite">
                        {item.fileName}
                      </p>
                      <Badge
                        size="sm"
                        variant={
                          item.verificationStatus === "verified"
                            ? "verified"
                            : item.verificationStatus === "suspicious"
                            ? "suspicious"
                            : item.verificationStatus === "needs_review"
                            ? "pending"
                            : "neutral"
                        }
                      >
                        {item.verificationStatus
                          ? item.verificationStatus.replace(/_/g, " ")
                          : item.status}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-offwhite/50">
                      <span className="truncate">{item.companyName ?? "Unassigned Org"}</span>
                      <span className="font-mono shrink-0">
                        {item.reportCode ?? formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
