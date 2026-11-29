"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  BuildingIcon,
  CheckCircleIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  FingerprintIcon,
  GlobeIcon,
  InfoIcon,
  RefreshIcon,
  ShieldAlertIcon,
  UserCheckIcon,
  XCircleIcon,
} from "@/components/layout/Icons";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  ProgressBar,
  Tabs,
} from "@/components/ui";
import { useToast } from "@/components/ui/ToastProvider";
import { FindingCard } from "@/components/verification/FindingCard";
import { ProcessingAnimation } from "@/components/verification/ProcessingAnimation";
import { StatusRing } from "@/components/verification/StatusRing";
import type {
  DocumentAnalysis,
  VerificationReport,
} from "@/lib/db/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import type {
  SafeDocument,
  SafeFingerprint,
} from "@/lib/verification/document-access";
import type { Finding, StageResult } from "@/lib/verification/types";

interface SafeOrganizationSummary {
  id: string;
  name: string;
  website: string | null;
  officialDomains: string[];
  verificationStatus: string;
  industry: string | null;
}

interface ReportPayload {
  document: SafeDocument;
  report: VerificationReport | null;
  analysis: DocumentAnalysis | null;
  fingerprint: SafeFingerprint | null;
  organization?: SafeOrganizationSummary | null;
}

export default function VerificationReportPage() {
  const params = useParams<{ id: string }>();
  const documentId = params?.id ?? "";
  const toast = useToast();

  const [data, setData] = React.useState<ReportPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reanalyzing, setReanalyzing] = React.useState(false);
  const [findingFilter, setFindingFilter] = React.useState<string>("all");

  const loadReport = React.useCallback(async (id: string): Promise<ReportPayload> => {
    const res = await fetch(`/api/documents/${encodeURIComponent(id)}/report`);
    if (res.ok) {
      const json = (await res.json()) as { success: boolean; data?: ReportPayload };
      if (json.success && json.data) {
        return json.data;
      }
    }

    const docRes = await fetch(`/api/documents/${encodeURIComponent(id)}`);
    const docJson = (await docRes.json()) as {
      success: boolean;
      data?: ReportPayload;
      error?: { message?: string };
    };

    if (!docRes.ok || !docJson.success || !docJson.data) {
      throw new Error(docJson.error?.message || "Unable to load verification report.");
    }

    return docJson.data;
  }, []);

  const fetchReportData = React.useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await loadReport(documentId);
      setData(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load verification report."
      );
    } finally {
      setLoading(false);
    }
  }, [documentId, loadReport]);

  React.useEffect(() => {
    if (!documentId) return;
    let active = true;

    loadReport(documentId)
      .then((payload) => {
        if (active) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load verification report."
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [documentId, loadReport]);

  const handleRunVerification = async () => {
    if (!documentId) return;
    setReanalyzing(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/verify`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Verification failed.");
      }

      toast.success("Verification Updated", "Report has been regenerated.");
      await fetchReportData();
    } catch (err) {
      toast.error(
        "Verification Failed",
        err instanceof Error ? err.message : "Unable to run verification."
      );
    } finally {
      setReanalyzing(false);
    }
  };

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      toast.success("SHA-256 Copied", "Document fingerprint copied to clipboard.");
    } catch {
      toast.error("Copy Failed", "Clipboard access is unavailable.");
    }
  };

  const handleDownloadJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${data.report?.reportCode ?? data.document.id}-offertrust-report.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <LoadingSkeleton variant="card" count={2} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <LoadingSkeleton variant="card" count={3} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl">
        <ErrorState
          title="Verification Report Unavailable"
          description={error ?? "Could not locate this document or report."}
          onRetry={() => void fetchReportData()}
        />
      </div>
    );
  }

  const { document: doc, report, analysis, fingerprint, organization } = data;

  if (reanalyzing) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <ProcessingAnimation isRunning fileName={doc.fileName} />
      </div>
    );
  }

  if (!report || !analysis) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          href="/verify"
          className="inline-flex items-center gap-2 text-xs font-medium text-offwhite/65 hover:text-cyan"
        >
          <ArrowLeftIcon size={14} />
          <span>Back to Verification</span>
        </Link>
        <EmptyState
          title="Verification Not Run Yet"
          description={`Document "${doc.fileName}" has been uploaded, but the 10-stage analysis pipeline has not generated a report yet.`}
          action={
            <Button onClick={() => void handleRunVerification()}>
              Run 10-Stage Verification
            </Button>
          }
        />
      </div>
    );
  }

  const findings = (analysis.findings ?? []) as Finding[];
  const filteredFindings = findings.filter((f) => {
    if (findingFilter === "critical_high") {
      return f.severity === "critical" || f.severity === "high";
    }
    if (findingFilter === "warnings") {
      return f.severity === "medium" || f.severity === "low";
    }
    if (findingFilter === "passed") {
      return f.severity === "info";
    }
    return true;
  });

  const criticalHighCount = findings.filter(
    (f) => f.severity === "critical" || f.severity === "high"
  ).length;
  const warningCount = findings.filter(
    (f) => f.severity === "medium" || f.severity === "low"
  ).length;
  const passedCount = findings.filter((f) => f.severity === "info").length;

  const domainInfo = analysis.domainAnalysis;
  const emailInfo = analysis.emailAnalysis;
  const integrity = report.documentIntegrity;
  const comp = analysis.extractedCompensation;

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-[fade-in_0.25s_ease-out] print:space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/verify"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-offwhite/12 bg-navy/80 px-3 text-xs font-medium text-offwhite/80 transition-colors hover:border-cyan/40 hover:text-cyan"
          >
            <ArrowLeftIcon size={14} />
            <span>New Verification</span>
          </Link>
          <span className="font-mono text-xs text-offwhite/45">/</span>
          <span className="font-mono text-xs font-semibold text-cyan">
            {report.reportCode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRunVerification()}
            icon={<RefreshIcon size={14} />}
          >
            Re-run Analysis
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadJson}
            icon={<DownloadIcon size={14} />}
          >
            Export JSON
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handlePrint}
            icon={<FileTextIcon size={14} />}
          >
            Print / PDF
          </Button>
        </div>
      </div>

      {/* Hero Summary Card */}
      <Card
        accent={
          report.status === "verified"
            ? "emerald"
            : report.status === "suspicious"
            ? "coral"
            : report.status === "needs_review"
            ? "amber"
            : "cyan"
        }
        padding="lg"
      >
        <div className="flex flex-col items-center gap-8 md:flex-row md:items-start">
          <div className="shrink-0">
            <StatusRing
              status={report.status}
              riskScore={analysis.overallRiskScore}
              riskLevel={analysis.riskLevel}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-cyan/30 bg-cyan/10 px-2 py-0.5 font-mono text-xs font-semibold text-cyan">
                    {report.reportCode}
                  </span>
                  {analysis.aiProvider && (
                    <Badge variant="neutral" size="sm">
                      {analysis.aiProvider}
                    </Badge>
                  )}
                </div>
                <h1 className="text-xl font-bold text-offwhite sm:text-2xl break-words">
                  {doc.fileName}
                </h1>
              </div>

              <div className="text-left md:text-right font-mono text-xs text-offwhite/55">
                <p>Issued {formatDate(report.createdAt)}</p>
                <p className="text-[11px] text-offwhite/40">
                  {new Date(report.createdAt).toLocaleTimeString()} ·{" "}
                  {analysis.processingDuration ?? 0}ms pipeline
                </p>
              </div>
            </div>

            <p className="rounded-xl border border-offwhite/10 bg-obsidian/65 p-4 text-sm leading-relaxed text-offwhite/90">
              {report.summary}
            </p>

            {/* Telemetry Meters */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/50 p-3">
                <ProgressBar
                  value={Math.round((analysis.consistencyScore ?? 0) * 100)}
                  color={
                    (analysis.consistencyScore ?? 0) >= 0.75
                      ? "emerald"
                      : (analysis.consistencyScore ?? 0) >= 0.45
                      ? "amber"
                      : "coral"
                  }
                  size="sm"
                  showValue
                  label="Consistency Score"
                />
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/50 p-3">
                <ProgressBar
                  value={Math.round((analysis.completenessScore ?? 0) * 100)}
                  color="cyan"
                  size="sm"
                  showValue
                  label="Offer Completeness"
                />
              </div>
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/50 p-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-offwhite/55">
                    Findings Summary
                  </p>
                  <p className="mt-1 font-mono text-xs text-offwhite">
                    <span className="text-coral">{criticalHighCount} high</span> ·{" "}
                    <span className="text-amber">{warningCount} warn</span> ·{" "}
                    <span className="text-emerald">{passedCount} ok</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 5 Verification Pillar Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* 1. Company Identity */}
        <Card padding="md">
          <CardHeader className="mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan">
                <BuildingIcon size={17} />
                <CardTitle className="text-sm">Company Identity</CardTitle>
              </div>
              <Badge variant={report.companyVerified ? "verified" : "pending"} size="sm" dot>
                {report.companyVerified ? "Verified" : "Unverified"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <p className="text-sm font-semibold text-offwhite">
              {organization?.name ??
                analysis.extractedCompanyName ??
                doc.companyName ??
                "Unknown Organization"}
            </p>
            {organization ? (
              <>
                <p className="text-offwhite/65">
                  Registry Status:{" "}
                  <span className="font-mono text-offwhite">
                    {organization.verificationStatus}
                  </span>
                </p>
                <p className="text-offwhite/65">
                  Official Domains:{" "}
                  <span className="font-mono text-cyan">
                    {organization.officialDomains.join(", ")}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-offwhite/55">
                Organization is not matched to a verified directory entry.
              </p>
            )}
          </CardContent>
        </Card>

        {/* 2. Recruiter Info */}
        <Card padding="md">
          <CardHeader className="mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan">
                <UserCheckIcon size={17} />
                <CardTitle className="text-sm">Recruiter Verification</CardTitle>
              </div>
              <Badge
                variant={
                  report.recruiterVerified
                    ? "verified"
                    : emailInfo?.isFreeProvider || emailInfo?.isDisposable
                    ? "suspicious"
                    : "pending"
                }
                size="sm"
                dot
              >
                {report.recruiterVerified ? "Authorized" : "Not Verified"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <p className="text-sm font-semibold text-offwhite">
              {analysis.extractedRecruiterName ?? doc.recruiterName ?? "Unnamed Signatory"}
            </p>
            <p className="font-mono text-offwhite/75 break-all">
              {analysis.extractedRecruiterEmail ?? doc.recruiterEmail ?? "No email supplied"}
            </p>
            {emailInfo?.roleBasedPrefix && (
              <p className="text-amber">Role-based inbox prefix detected ({emailInfo.localPart}@)</p>
            )}
            {analysis.extractedPhone && (
              <p className="text-offwhite/60 font-mono">Phone: {analysis.extractedPhone}</p>
            )}
          </CardContent>
        </Card>

        {/* 3. Domain Consistency */}
        <Card padding="md">
          <CardHeader className="mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan">
                <GlobeIcon size={17} />
                <CardTitle className="text-sm">Domain Consistency</CardTitle>
              </div>
              <Badge
                variant={
                  report.domainVerified
                    ? "verified"
                    : domainInfo?.isFreeEmailProvider ||
                      (domainInfo?.lookalikeScore ?? 0) >= 0.7
                    ? "suspicious"
                    : "neutral"
                }
                size="sm"
                dot
              >
                {report.domainVerified
                  ? "Official Match"
                  : domainInfo?.isFreeEmailProvider
                  ? "Free Webmail"
                  : (domainInfo?.lookalikeScore ?? 0) >= 0.7
                  ? "Lookalike Risk"
                  : "Unconfirmed"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <p className="font-mono text-sm font-semibold text-offwhite">
              {domainInfo?.domain ?? "No domain evaluated"}
            </p>
            {domainInfo && (
              <>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded bg-slate px-2 py-0.5 text-offwhite/75">
                    Corporate: {domainInfo.isCorporateDomain ? "Yes" : "No"}
                  </span>
                  <span className="rounded bg-slate px-2 py-0.5 font-mono text-offwhite/75">
                    Lookalike: {Math.round(domainInfo.lookalikeScore * 100)}%
                  </span>
                </div>
                {domainInfo.lookalikeTarget && (
                  <p className="text-coral">
                    Resembles official domain: <span className="font-mono">{domainInfo.lookalikeTarget}</span>
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* 4. Document Integrity */}
        <Card padding="md" className="md:col-span-2 lg:col-span-2">
          <CardHeader className="mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan">
                <FingerprintIcon size={17} />
                <CardTitle className="text-sm">Document Integrity & Metadata</CardTitle>
              </div>
              <Badge
                variant={integrity?.hasMetadataAnomalies ? "pending" : "verified"}
                size="sm"
                dot
              >
                {integrity?.hasMetadataAnomalies ? "Metadata Warnings" : "Hash Verified"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {fingerprint?.sha256Hash && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-offwhite/10 bg-obsidian/75 px-3 py-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-offwhite/45">
                    SHA-256 Digest
                  </p>
                  <p className="truncate font-mono text-xs text-cyan">
                    {fingerprint.sha256Hash}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleCopyHash(fingerprint.sha256Hash)}
                  aria-label="Copy SHA-256 digest"
                  icon={<CopyIcon size={14} />}
                >
                  Copy
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-offwhite/10 bg-obsidian/50 p-2.5">
                <span className="text-offwhite/45">Extraction Quality</span>
                <p className="mt-0.5 font-mono uppercase text-offwhite">
                  {integrity?.textExtractionQuality ?? "medium"}
                </p>
              </div>
              <div className="rounded-lg border border-offwhite/10 bg-obsidian/50 p-2.5">
                <span className="text-offwhite/45">Creator / Producer</span>
                <p className="mt-0.5 truncate font-mono text-offwhite">
                  {fingerprint?.metadata?.creator ??
                    fingerprint?.metadata?.producer ??
                    "Not embedded"}
                </p>
              </div>
              <div className="rounded-lg border border-offwhite/10 bg-obsidian/50 p-2.5">
                <span className="text-offwhite/45">File Format</span>
                <p className="mt-0.5 font-mono uppercase text-offwhite">
                  {doc.fileType} · {(doc.fileSize / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>

            {integrity?.metadataNotes && integrity.metadataNotes.length > 0 && (
              <ul className="space-y-1 text-offwhite/70">
                {integrity.metadataNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <InfoIcon size={13} className="mt-0.5 shrink-0 text-cyan" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* 5. Duplicate Analysis */}
        <Card padding="md">
          <CardHeader className="mb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan">
                <FileTextIcon size={17} />
                <CardTitle className="text-sm">Duplicate Analysis</CardTitle>
              </div>
              <Badge
                variant={analysis.duplicateCount > 0 ? "suspicious" : "verified"}
                size="sm"
                dot
              >
                {analysis.duplicateCount > 0
                  ? `${analysis.duplicateCount} Match${analysis.duplicateCount > 1 ? "es" : ""}`
                  : "Unique"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <p className="text-offwhite/75">
              Status:{" "}
              <span className="font-mono text-offwhite">
                {(report.duplicateStatus ?? "unique").replace(/_/g, " ")}
              </span>
            </p>
            {analysis.similarDocuments.length === 0 ? (
              <p className="text-offwhite/55">
                No matching binaries or high-similarity offer templates found in database.
              </p>
            ) : (
              <ul className="space-y-2">
                {analysis.similarDocuments.slice(0, 3).map((match) => (
                  <li
                    key={match.documentId}
                    className="rounded-lg border border-coral/25 bg-coral/[0.05] p-2"
                  >
                    <p className="truncate font-semibold text-offwhite">{match.fileName}</p>
                    <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-coral">
                      <span>{match.matchType.replace(/_/g, " ")}</span>
                      <span>{Math.round(match.similarityScore * 100)}%</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Extracted Offer Details & Evidence Checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card padding="md" className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Evidence Checklist</CardTitle>
            <CardDescription>
              Deterministic verification controls evaluated during pipeline execution.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {report.evidenceChecklist.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-offwhite/10 bg-obsidian/60 p-3"
              >
                <span className="mt-0.5 shrink-0">
                  {item.status === "passed" && (
                    <CheckCircleIcon size={17} className="text-emerald" />
                  )}
                  {item.status === "warning" && (
                    <AlertTriangleIcon size={17} className="text-amber" />
                  )}
                  {item.status === "failed" && (
                    <XCircleIcon size={17} className="text-coral" />
                  )}
                  {item.status === "not_applicable" && (
                    <AlertCircleIcon size={17} className="text-offwhite/45" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-offwhite">{item.label}</p>
                  <p className="mt-0.5 text-xs text-offwhite/65">{item.detail}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card padding="md" className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Extracted Offer Entities</CardTitle>
            <CardDescription>
              Structured fields parsed from offer content and submission context.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
              <p className="text-offwhite/45">Job Title</p>
              <p className="mt-1 font-semibold text-offwhite">
                {analysis.extractedJobTitle ?? doc.jobTitle ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
              <p className="text-offwhite/45">Reference ID</p>
              <p className="mt-1 font-mono text-cyan">
                {analysis.extractedReferenceId ?? doc.referenceId ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
              <p className="text-offwhite/45">Base Compensation</p>
              <p className="mt-1 font-mono font-semibold text-offwhite">
                {comp?.baseSalary
                  ? `${formatCurrency(comp.baseSalary, comp.currency)} / ${comp.frequency}`
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
              <p className="text-offwhite/45">Joining / Offer Date</p>
              <p className="mt-1 font-mono text-offwhite">
                {analysis.extractedJoiningDate ?? analysis.extractedOfferDate ?? "—"}
              </p>
            </div>
            {comp?.signingBonus && (
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
                <p className="text-offwhite/45">Signing Bonus</p>
                <p className="mt-1 font-mono text-emerald">
                  {formatCurrency(comp.signingBonus, comp.currency)}
                </p>
              </div>
            )}
            {comp?.equityGrant && (
              <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-3">
                <p className="text-offwhite/45">Equity Grant</p>
                <p className="mt-1 font-mono text-offwhite">{comp.equityGrant}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Findings Section */}
      <Card padding="lg">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Evidence-Based Findings ({findings.length})</CardTitle>
            <CardDescription>
              Expand any finding to inspect extracted evidence and remediation guidance.
            </CardDescription>
          </div>
          <Tabs
            value={findingFilter}
            onChange={setFindingFilter}
            items={[
              { id: "all", label: "All", badge: findings.length },
              { id: "critical_high", label: "Critical / High", badge: criticalHighCount },
              { id: "warnings", label: "Warnings", badge: warningCount },
              { id: "passed", label: "Passed", badge: passedCount },
            ]}
          />
        </CardHeader>

        <CardContent className="space-y-3">
          {filteredFindings.length === 0 ? (
            <p className="rounded-xl border border-offwhite/10 bg-obsidian/50 p-6 text-center text-sm text-offwhite/55">
              No findings match this filter category.
            </p>
          ) : (
            filteredFindings.map((finding, index) => (
              <FindingCard
                key={finding.id}
                finding={finding}
                defaultExpanded={
                  index === 0 ||
                  finding.severity === "critical" ||
                  finding.severity === "high"
                }
              />
            ))
          )}
        </CardContent>
      </Card>

      {/* Limitations & Recommended Actions */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card padding="md">
          <CardHeader className="mb-3">
            <CardTitle className="text-base">Recommended Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ul className="space-y-2 text-sm text-offwhite/80">
              {report.recommendedActions.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>

            {report.status === "suspicious" && (
              <div className="pt-2 print:hidden">
                <Link
                  href="/fraud-reports"
                  className="inline-flex items-center gap-2 rounded-xl border border-coral/40 bg-coral/12 px-4 py-2 text-xs font-semibold text-coral transition-colors hover:bg-coral/20"
                >
                  <ShieldAlertIcon size={15} />
                  <span>Report Fraudulent Offer to Threat Intel</span>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card padding="md">
          <CardHeader className="mb-3">
            <CardTitle className="text-base">Verification Limitations</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-offwhite/70">
              {report.limitations.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <InfoIcon size={15} className="mt-0.5 shrink-0 text-amber" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Telemetry Audit Trail */}
      {analysis.processingStages && analysis.processingStages.length > 0 && (
        <Card padding="md">
          <CardHeader className="mb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-offwhite/75">
              Pipeline Telemetry ({analysis.processingStages.length} Stages)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {(analysis.processingStages as StageResult[]).map((stage) => (
                <div
                  key={stage.stage}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs",
                    stage.status === "completed"
                      ? "border-emerald/20 bg-emerald/[0.04]"
                      : stage.status === "skipped"
                      ? "border-amber/20 bg-amber/[0.04]"
                      : "border-coral/25 bg-coral/[0.05]"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-mono text-[11px] text-offwhite">
                      {stage.stage}
                    </span>
                    <span className="font-mono text-[10px] text-offwhite/50">
                      {stage.durationMs}ms
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
