"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Modal,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import {
  BuildingIcon,
  ClockIcon,
  FlagIcon,
  PlusIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import { formatDate, formatRelativeTime } from "@/lib/utils";

interface AppealRecord {
  id: string;
  fraudReportId: string | null;
  organizationVerificationId: string | null;
  appellantId: string;
  reason: string;
  evidence: {
    statement?: string;
    supportingDocs?: string[];
    domainVerificationCode?: string;
  } | null;
  status: string;
  reviewerId: string | null;
  decision: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
  appellant: {
    id: string;
    email: string;
    role: string;
    displayName: string;
  } | null;
  targetSummary: {
    kind: "fraud_report" | "organization_verification";
    id: string;
    label: string;
    status: string;
  } | null;
}

interface FraudTargetOption {
  id: string;
  companyName: string | null;
  reportType: string;
  status: string;
}

interface OrgVerificationTargetOption {
  id: string;
  organizationName: string;
  status: string;
  createdAt: string;
}

const APPEAL_STATUS_FILTERS = [
  { value: "all", label: "All Appeals" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "upheld", label: "Upheld" },
  { value: "overturned", label: "Overturned" },
  { value: "dismissed", label: "Dismissed" },
];

function getAppealBadge(status: string): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "submitted":
      return { label: "Submitted", variant: "pending" };
    case "under_review":
      return { label: "Under Review", variant: "active" };
    case "overturned":
      return { label: "Overturned / Reinstated", variant: "verified" };
    case "upheld":
      return { label: "Decision Upheld", variant: "neutral" };
    case "dismissed":
      return { label: "Dismissed", variant: "suspicious" };
    default:
      return { label: status.replace(/_/g, " "), variant: "neutral" };
  }
}

export default function AppealsPage() {
  const { isLoading: authLoading, hasRole, isAdmin } = useAuth();
  const toast = useToast();
  const canAppealOrgVerification = hasRole(["hr", "company", "admin"]);

  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [fraudTargets, setFraudTargets] = useState<FraudTargetOption[]>([]);
  const [orgVerifTargets, setOrgVerifTargets] = useState<
    OrgVerificationTargetOption[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [targetKind, setTargetKind] = useState<
    "fraud_report" | "organization_verification"
  >("fraud_report");
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [manualTargetId, setManualTargetId] = useState("");
  const [reason, setReason] = useState("");
  const [statement, setStatement] = useState("");
  const [supportingDocs, setSupportingDocs] = useState("");
  const [domainVerificationCode, setDomainVerificationCode] = useState("");

  const fetchAppealsData = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);

    const [appealsRes, fraudRes, orgsRes] = await Promise.all([
      fetch(`/api/appeals?${params.toString()}`),
      fetch("/api/fraud-reports"),
      canAppealOrgVerification ? fetch("/api/organizations") : Promise.resolve(null),
    ]);

    const appealsJson = await appealsRes.json();
    if (!appealsRes.ok || !appealsJson.success) {
      throw new Error(appealsJson?.error?.message ?? "Failed to load appeals.");
    }

    let nextFraudTargets: FraudTargetOption[] = [];
    if (fraudRes.ok) {
      const fraudJson = await fraudRes.json();
      if (fraudJson.success) {
        nextFraudTargets = (fraudJson.data.reports ?? []) as FraudTargetOption[];
      }
    }

    let nextOrgTargets: OrgVerificationTargetOption[] = [];
    if (orgsRes && orgsRes.ok) {
      const orgsJson = await orgsRes.json();
      if (orgsJson.success) {
        const orgs = (orgsJson.data.organizations ?? []) as Array<{
          id: string;
          name: string;
        }>;
        const verifLists = await Promise.all(
          orgs.map(async (org) => {
            try {
              const detailRes = await fetch(`/api/organizations/${org.id}`);
              const detailJson = await detailRes.json();
              if (!detailRes.ok || !detailJson.success) return [];
              const history = (detailJson.data.verificationHistory ?? []) as Array<{
                id: string;
                status: string;
                createdAt: string;
              }>;
              return history.map((h) => ({
                id: h.id,
                organizationName: org.name,
                status: h.status,
                createdAt: h.createdAt,
              }));
            } catch {
              return [];
            }
          })
        );
        nextOrgTargets = verifLists.flat();
      }
    }

    return {
      appealsList: (appealsJson.data.appeals ?? []) as AppealRecord[],
      nextFraudTargets,
      nextOrgTargets,
    };
  }, [statusFilter, canAppealOrgVerification]);

  const loadAppeals = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      const { appealsList, nextFraudTargets, nextOrgTargets } =
        await fetchAppealsData();
      setAppeals(appealsList);
      setFraudTargets(nextFraudTargets);
      setOrgVerifTargets(nextOrgTargets);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load appeals queue."
      );
    } finally {
      setLoading(false);
    }
  }, [authLoading, fetchAppealsData]);

  const handleRetry = useCallback(() => {
    void loadAppeals();
  }, [loadAppeals]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    fetchAppealsData()
      .then(({ appealsList, nextFraudTargets, nextOrgTargets }) => {
        if (!active) return;
        setAppeals(appealsList);
        setFraudTargets(nextFraudTargets);
        setOrgVerifTargets(nextOrgTargets);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Unable to load appeals queue."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, fetchAppealsData]);

  const activeTargetOptions = useMemo(() => {
    if (targetKind === "fraud_report") {
      return fraudTargets.map((f) => ({
        value: f.id,
        label: `${f.companyName || f.reportType.replace(/_/g, " ")} — ${f.status.replace(/_/g, " ")} (${f.id.slice(0, 8)})`,
      }));
    }
    return orgVerifTargets.map((v) => ({
      value: v.id,
      label: `${v.organizationName} (${v.status}) — ${formatDate(v.createdAt)}`,
    }));
  }, [targetKind, fraudTargets, orgVerifTargets]);

  const effectiveTargetId =
    selectedTargetId &&
    activeTargetOptions.some((o) => o.value === selectedTargetId)
      ? selectedTargetId
      : activeTargetOptions[0]?.value ?? "";

  const resolvedTargetId = manualTargetId.trim() || effectiveTargetId;

  const handleSubmitAppeal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!resolvedTargetId) {
      toast.error(
        "Target record required",
        "Select a fraud report or organization verification record, or paste its ID."
      );
      return;
    }

    if (reason.trim().length < 20) {
      toast.error(
        "Appeal reason too short",
        "Please provide at least 20 characters explaining the correction or appeal."
      );
      return;
    }

    if (statement.trim().length > 0 && statement.trim().length < 10) {
      toast.error(
        "Evidence statement too short",
        "Supporting statement must be at least 10 characters when provided."
      );
      return;
    }

    setSubmitting(true);
    try {
      const docs = supportingDocs
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload: Record<string, unknown> = {
        reason: reason.trim(),
      };

      if (targetKind === "fraud_report") {
        payload.fraudReportId = resolvedTargetId;
      } else {
        payload.organizationVerificationId = resolvedTargetId;
      }

      if (statement.trim().length >= 10) {
        payload.evidence = {
          statement: statement.trim(),
          supportingDocs: docs.length > 0 ? docs : undefined,
          domainVerificationCode: domainVerificationCode.trim() || undefined,
        };
      }

      const res = await fetch("/api/appeals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json?.error?.message ?? "Failed to submit appeal request."
        );
      }

      toast.success(
        "Appeal submitted",
        "Your appeal has been logged for Trust & Safety governance review."
      );
      setModalOpen(false);
      setReason("");
      setStatement("");
      setSupportingDocs("");
      setDomainVerificationCode("");
      setManualTargetId("");
      await loadAppeals();
    } catch (err) {
      toast.error(
        "Submission failed",
        err instanceof Error ? err.message : "Could not submit appeal."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-md" />
        <LoadingSkeleton variant="card" count={3} />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Appeals Queue Unavailable"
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
          <Badge variant="active" dot size="sm">
            {isAdmin ? "Governance Appeals Queue" : "Disputes & Corrections"}
          </Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            {isAdmin ? "Appeals & Reinstatement Queue" : "Appeals & Correction Requests"}
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            {isAdmin
              ? "Inspect submitted appeals against fraud report determinations and organization verification decisions."
              : "Submit formal appeals or remediation proof against fraud report outcomes or organization verification status."}
          </p>
        </div>

        <Button
          variant="primary"
          icon={<PlusIcon size={16} />}
          onClick={() => setModalOpen(true)}
        >
          Submit Appeal
        </Button>
      </div>

      {/* Filter Bar */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-offwhite/60">
            Showing{" "}
            <span className="font-mono font-semibold text-offwhite">
              {appeals.length}
            </span>{" "}
            {isAdmin ? "total appeals in governance scope" : "appeals submitted by your account"}
          </p>
          <Select
            aria-label="Filter appeals by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={APPEAL_STATUS_FILTERS}
            containerClassName="sm:w-56"
          />
        </div>
      </Card>

      {/* Appeals List */}
      {appeals.length === 0 ? (
        <EmptyState
          icon={<FlagIcon size={24} />}
          title="No appeals found"
          description={
            statusFilter === "all"
              ? "No correction requests or governance appeals have been submitted yet."
              : "No appeals match the selected status filter."
          }
          action={
            <Button
              variant="primary"
              size="sm"
              icon={<PlusIcon size={15} />}
              onClick={() => setModalOpen(true)}
            >
              Submit New Appeal
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {appeals.map((appeal) => {
            const badge = getAppealBadge(appeal.status);
            return (
              <Card
                key={appeal.id}
                accent={
                  appeal.status === "overturned"
                    ? "emerald"
                    : appeal.status === "submitted" || appeal.status === "under_review"
                      ? "amber"
                      : "none"
                }
              >
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={badge.variant} dot size="sm">
                          {badge.label}
                        </Badge>
                        {appeal.targetSummary && (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-offwhite/12 bg-obsidian/70 px-2 py-0.5 font-mono text-[11px] text-cyan">
                            {appeal.targetSummary.kind === "organization_verification" ? (
                              <BuildingIcon size={12} />
                            ) : (
                              <ShieldAlertIcon size={12} />
                            )}
                            {appeal.targetSummary.label} (
                            {appeal.targetSummary.status.replace(/_/g, " ")})
                          </span>
                        )}
                      </div>

                      <p className="pt-1 text-sm font-semibold text-offwhite">
                        Appeal ID:{" "}
                        <span className="font-mono text-xs text-offwhite/75">
                          {appeal.id}
                        </span>
                      </p>
                      {appeal.appellant && (
                        <p className="text-xs text-offwhite/55">
                          Filed by {appeal.appellant.displayName} ({appeal.appellant.email}) •{" "}
                          <span className="uppercase">{appeal.appellant.role}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-xs text-offwhite/50">
                      <ClockIcon size={13} />
                      <span>{formatRelativeTime(appeal.createdAt)}</span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-offwhite/10 bg-obsidian/60 p-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-offwhite/50">
                      Appeal Reason
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-offwhite/90">
                      {appeal.reason}
                    </p>

                    {appeal.evidence?.statement && (
                      <div className="mt-3 border-t border-offwhite/10 pt-3">
                        <p className="text-xs font-medium uppercase tracking-wider text-offwhite/50">
                          Supporting Statement
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-offwhite/75">
                          {appeal.evidence.statement}
                        </p>
                      </div>
                    )}

                    {(appeal.evidence?.domainVerificationCode ||
                      (appeal.evidence?.supportingDocs &&
                        appeal.evidence.supportingDocs.length > 0)) && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-offwhite/10 pt-3">
                        {appeal.evidence.domainVerificationCode && (
                          <span className="rounded border border-cyan/25 bg-cyan/10 px-2 py-0.5 font-mono text-[11px] text-cyan">
                            DNS Proof: {appeal.evidence.domainVerificationCode}
                          </span>
                        )}
                        {appeal.evidence.supportingDocs?.map((doc) => (
                          <span
                            key={doc}
                            className="rounded border border-offwhite/15 bg-slate/70 px-2 py-0.5 font-mono text-[11px] text-offwhite/80"
                          >
                            {doc}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {appeal.decision && (
                    <div className="rounded-xl border border-emerald/25 bg-emerald/8 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald">
                        <ShieldCheckIcon size={15} />
                        <span>
                          Governance Decision
                          {appeal.decidedAt ? ` • ${formatDate(appeal.decidedAt)}` : ""}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-offwhite/85">
                        {appeal.decision}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Submit Appeal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Submit Governance Appeal"
        description="Request a correction or reinstatement review against a fraud report or organization verification decision."
        size="lg"
      >
        <form onSubmit={handleSubmitAppeal} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Decision Type"
              value={targetKind}
              onChange={(e) => {
                setTargetKind(
                  e.target.value as "fraud_report" | "organization_verification"
                );
                setSelectedTargetId("");
              }}
              options={[
                { value: "fraud_report", label: "Fraud Report Decision" },
                ...(canAppealOrgVerification
                  ? [
                      {
                        value: "organization_verification",
                        label: "Organization Verification Decision",
                      },
                    ]
                  : []),
              ]}
            />

            <Select
              label="Select Target Record"
              value={effectiveTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
              options={
                activeTargetOptions.length > 0
                  ? activeTargetOptions
                  : [
                      {
                        value: "",
                        label: "No records found — enter ID below",
                      },
                    ]
              }
            />
          </div>

          <Input
            label="Or Paste Target Record ID (Optional Override)"
            value={manualTargetId}
            onChange={(e) => setManualTargetId(e.target.value)}
            placeholder="UUID of fraud report or organization verification record"
          />

          <Textarea
            label="Appeal Reason & Context"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why the decision should be corrected or reinstated (minimum 20 characters)..."
            helperText={`${reason.trim().length} / 20 minimum characters`}
          />

          <Textarea
            label="Supporting Evidence Statement (Optional)"
            value={statement}
            onChange={(e) => setStatement(e.target.value)}
            placeholder="Detail remediation steps, DNS updates, or corroborating documentation (minimum 10 characters if provided)..."
            rows={3}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Supporting Document Names (Optional)"
              value={supportingDocs}
              onChange={(e) => setSupportingDocs(e.target.value)}
              placeholder="remediation-audit.pdf, dmarc-proof.txt"
            />
            {targetKind === "organization_verification" && (
              <Input
                label="DNS Verification Code (Optional)"
                value={domainVerificationCode}
                onChange={(e) => setDomainVerificationCode(e.target.value)}
                placeholder="offertrust-verify=abc123"
              />
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-offwhite/10 pt-4">
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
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
