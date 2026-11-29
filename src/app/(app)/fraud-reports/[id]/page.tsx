"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
  Modal,
  Textarea,
  Timeline,
  type TimelineItem,
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  FlagIcon,
  GlobeIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import { formatDate, formatRelativeTime } from "@/lib/utils";

interface FraudReportDetailPayload {
  report: {
    id: string;
    reporterId: string;
    reportType: string;
    companyName: string | null;
    recruiterName: string | null;
    contactInfo: string | null;
    emailDomain: string | null;
    websiteUrl: string | null;
    description: string;
    evidence: {
      urls?: string[];
      emailHeaders?: string;
      requestedAmount?: string;
      paymentMethod?: string;
      attachmentNames?: string[];
      additionalNotes?: string;
    } | null;
    incidentDate: string | null;
    status: string;
    isAnonymous: boolean;
    consentToShare: boolean;
    reviewNotes: string | null;
    reviewedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  appeals: Array<{
    id: string;
    reason: string;
    status: string;
    decision: string | null;
    decidedAt: string | null;
    createdAt: string;
  }>;
  reviewer: {
    id: string;
    displayName: string;
  } | null;
}

function getStatusBadge(status: string): {
  label: string;
  variant: BadgeVariant;
  pulse?: boolean;
} {
  switch (status) {
    case "evidence_confirmed":
      return { label: "Evidence Confirmed", variant: "verified" };
    case "resolved":
      return { label: "Resolved", variant: "active" };
    case "under_investigation":
      return { label: "Under Investigation", variant: "pending", pulse: true };
    case "pending_review":
    case "submitted":
      return {
        label: status === "submitted" ? "Submitted" : "Pending Review",
        variant: "pending",
      };
    case "rejected":
      return { label: "Rejected", variant: "suspicious" };
    default:
      return { label: status.replace(/_/g, " "), variant: "neutral" };
  }
}

export default function FraudReportDetailPage() {
  const params = useParams<{ id: string }>();
  const reportId = params?.id;
  const toast = useToast();

  const [data, setData] = useState<FraudReportDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Appeal Modal State
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealReason, setAppealReason] = useState("");
  const [appealStatement, setAppealStatement] = useState("");
  const [submittingAppeal, setSubmittingAppeal] = useState(false);

  const fetchReportDetail = useCallback(async () => {
    if (!reportId) return null;
    const res = await fetch(`/api/fraud-reports/${reportId}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json?.error?.message ?? "Failed to load fraud report details."
      );
    }
    return json.data as FraudReportDetailPayload;
  }, [reportId]);

  const loadReport = useCallback(async () => {
    if (!reportId) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchReportDetail();
      if (payload) setData(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load fraud report."
      );
    } finally {
      setLoading(false);
    }
  }, [reportId, fetchReportDetail]);

  useEffect(() => {
    if (!reportId) return;
    let active = true;
    fetchReportDetail()
      .then((payload) => {
        if (active && payload) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load fraud report."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reportId, fetchReportDetail]);

  const handleSubmitAppeal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reportId) return;

    if (appealReason.trim().length < 20) {
      toast.error(
        "Appeal reason too short",
        "Provide at least 20 characters explaining why this decision should be reviewed."
      );
      return;
    }

    setSubmittingAppeal(true);
    try {
      const res = await fetch(`/api/fraud-reports/${reportId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: appealReason.trim(),
          ...(appealStatement.trim().length >= 10
            ? { evidence: { statement: appealStatement.trim() } }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message ?? "Failed to submit appeal.");
      }

      toast.success(
        "Appeal submitted",
        "Your appeal has been logged for governance review."
      );
      setAppealOpen(false);
      setAppealReason("");
      setAppealStatement("");
      await loadReport();
    } catch (err) {
      toast.error(
        "Appeal failed",
        err instanceof Error ? err.message : "Unable to submit appeal."
      );
    } finally {
      setSubmittingAppeal(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="card" count={1} />
        <LoadingSkeleton variant="card" count={1} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load fraud report"
        description={error ?? "This report may not exist or you lack permission."}
        onRetry={loadReport}
      />
    );
  }

  const { report, appeals, reviewer } = data;
  const statusBadge = getStatusBadge(report.status);

  const lifecycleItems: TimelineItem[] = [
    {
      id: "submitted",
      title: "Report Logged & Timestamped",
      description: `Filed as ${report.reportType.replace(/_/g, " ")}${
        report.isAnonymous ? " (anonymous mode)" : ""
      }.`,
      timestamp: formatDate(report.createdAt),
      color: "cyan",
    },
  ];

  if (
    report.status === "under_investigation" ||
    report.status === "pending_review"
  ) {
    lifecycleItems.push({
      id: "triage",
      title: "Trust & Safety Investigation Active",
      description:
        report.reviewNotes ??
        "Analysts are cross-referencing domains, DNS records, and duplicate signatures.",
      timestamp: formatRelativeTime(report.updatedAt),
      color: "amber",
    });
  }

  if (
    report.reviewedAt ||
    report.status === "evidence_confirmed" ||
    report.status === "resolved" ||
    report.status === "rejected"
  ) {
    lifecycleItems.push({
      id: "reviewed",
      title: `Decision: ${statusBadge.label}`,
      description: report.reviewNotes ?? "Review completed by Trust & Safety.",
      timestamp: formatDate(report.reviewedAt ?? report.updatedAt),
      color:
        report.status === "rejected"
          ? "coral"
          : report.status === "evidence_confirmed" ||
              report.status === "resolved"
            ? "emerald"
            : "amber",
      meta: reviewer ? (
        <span className="text-xs text-offwhite/60">
          Reviewer: {reviewer.displayName}
        </span>
      ) : undefined,
    });
  }

  for (const appeal of appeals) {
    lifecycleItems.push({
      id: `appeal-${appeal.id}`,
      title: `Appeal (${appeal.status.replace(/_/g, " ")})`,
      description: appeal.decision ?? appeal.reason,
      timestamp: formatDate(appeal.decidedAt ?? appeal.createdAt),
      color:
        appeal.status === "overturned"
          ? "emerald"
          : appeal.status === "dismissed"
            ? "coral"
            : "cyan",
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/fraud-reports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-offwhite/65 transition-colors hover:text-cyan"
        >
          <ArrowLeftIcon size={14} />
          <span>Back to Fraud Reports</span>
        </Link>

        <Button
          variant="outline"
          size="sm"
          icon={<FlagIcon size={15} />}
          onClick={() => setAppealOpen(true)}
        >
          Appeal Decision / Add Statement
        </Button>
      </div>

      {/* Header Card */}
      <Card
        accent={
          report.status === "evidence_confirmed"
            ? "emerald"
            : report.status === "rejected"
              ? "coral"
              : "amber"
        }
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                variant={statusBadge.variant}
                dot
                pulse={statusBadge.pulse}
              >
                {statusBadge.label}
              </Badge>
              <Badge variant="neutral" size="sm">
                {report.reportType.replace(/_/g, " ")}
              </Badge>
              {report.isAnonymous && (
                <Badge variant="active" size="sm">
                  Anonymous Reporter
                </Badge>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-offwhite">
              {report.companyName || "Fraud Intelligence Case"}
            </h1>
            <p className="font-mono text-xs text-offwhite/50">
              Case ID: {report.id} • Filed {formatDate(report.createdAt)}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-offwhite/10 pt-5 sm:grid-cols-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
              Recruiter / Alias
            </p>
            <p className="mt-1 text-sm font-medium text-offwhite">
              {report.recruiterName || "Not specified"}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
              Email Domain
            </p>
            <p className="mt-1 font-mono text-sm text-cyan">
              {report.emailDomain || "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-offwhite/45">
              Contact Info
            </p>
            <p className="mt-1 truncate text-sm text-offwhite/85">
              {report.contactInfo || "—"}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Description, Evidence, Review Decision */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlertIcon size={18} className="text-amber" />
                <span>Incident Narrative & Evidence</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-offwhite/85">
                {report.description}
              </p>

              {report.websiteUrl && (
                <div className="flex items-center gap-2 rounded-xl border border-offwhite/10 bg-navy/60 px-3.5 py-2.5 text-xs">
                  <GlobeIcon size={14} className="text-coral shrink-0" />
                  <span className="text-offwhite/55">Reported URL:</span>
                  <span className="truncate font-mono text-coral">
                    {report.websiteUrl}
                  </span>
                </div>
              )}

              {report.evidence && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-offwhite/10 bg-navy/60 p-4 text-xs sm:grid-cols-2">
                  {report.evidence.requestedAmount && (
                    <div>
                      <span className="text-offwhite/50">Requested Amount</span>
                      <p className="mt-0.5 font-mono font-semibold text-coral">
                        {report.evidence.requestedAmount}
                      </p>
                    </div>
                  )}
                  {report.evidence.paymentMethod && (
                    <div>
                      <span className="text-offwhite/50">Payment Method</span>
                      <p className="mt-0.5 font-medium text-offwhite">
                        {report.evidence.paymentMethod}
                      </p>
                    </div>
                  )}
                  {report.evidence.attachmentNames &&
                    report.evidence.attachmentNames.length > 0 && (
                      <div className="sm:col-span-2">
                        <span className="text-offwhite/50">Attachments</span>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {report.evidence.attachmentNames.map((name) => (
                            <span
                              key={name}
                              className="rounded border border-offwhite/12 bg-obsidian px-2 py-0.5 font-mono text-[11px] text-offwhite/80"
                            >
                              {name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  {report.evidence.additionalNotes && (
                    <div className="sm:col-span-2">
                      <span className="text-offwhite/50">Additional Notes</span>
                      <p className="mt-0.5 text-offwhite/80">
                        {report.evidence.additionalNotes}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Review Decision */}
          <Card accent={report.reviewNotes ? "cyan" : "none"}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheckIcon size={18} className="text-cyan" />
                <span>Trust & Safety Review Decision</span>
              </CardTitle>
              <CardDescription>
                Official determination from OfferTrust governance analysts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {report.reviewNotes ? (
                <div className="space-y-2 rounded-xl border border-cyan/25 bg-cyan/[0.05] p-4">
                  <p className="text-sm leading-relaxed text-offwhite/90">
                    {report.reviewNotes}
                  </p>
                  <p className="font-mono text-[11px] text-offwhite/50">
                    {reviewer ? `Reviewed by ${reviewer.displayName}` : "Trust & Safety"}
                    {report.reviewedAt ? ` • ${formatDate(report.reviewedAt)}` : ""}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-offwhite/60">
                  This case is currently awaiting analyst review. You will receive a notification as soon as the status changes.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Case Lifecycle Timeline */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Case Lifecycle</CardTitle>
            <CardDescription>
              Verification & appeal milestones
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Timeline items={lifecycleItems} />
          </CardContent>
        </Card>
      </div>

      {/* Appeal Modal */}
      <Modal
        open={appealOpen}
        onClose={() => !submittingAppeal && setAppealOpen(false)}
        title="Submit Case Appeal"
        description="Request a secondary Trust & Safety review or supply new evidence."
        size="md"
      >
        <form onSubmit={handleSubmitAppeal} className="space-y-4">
          <Textarea
            label="Appeal Reason"
            required
            rows={4}
            value={appealReason}
            onChange={(e) => setAppealReason(e.target.value)}
            placeholder="Explain why this decision should be reconsidered or what new context applies (minimum 20 characters)..."
          />
          <Input
            label="Supporting Statement (optional)"
            value={appealStatement}
            onChange={(e) => setAppealStatement(e.target.value)}
            placeholder="Reference ticket ID, DNS code, or additional verification proof..."
          />
          <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
            <Button
              variant="ghost"
              disabled={submittingAppeal}
              onClick={() => setAppealOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submittingAppeal}
              icon={<FlagIcon size={15} />}
            >
              Submit Appeal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
