"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SearchBar,
  Select,
  useToast,
} from "@/components/ui";
import {
  ArrowRightIcon,
  FileCheckIcon,
  FileTextIcon,
  ScanIcon,
  TrashIcon,
  UploadIcon,
} from "@/components/layout/Icons";
import { cn, formatDate } from "@/lib/utils";

interface DocumentRecord {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  status: string;
  companyName: string | null;
  recruiterName: string | null;
  recruiterEmail: string | null;
  jobTitle: string | null;
  referenceId: string | null;
  createdAt: string;
  reportCode?: string | null;
  reportStatus?: string | null;
  verificationStatus?: string | null;
  riskScore?: number | null;
  riskLevel?: string | null;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "analyzed", label: "Analyzed" },
  { value: "processing", label: "Processing" },
  { value: "uploaded", label: "Uploaded" },
  { value: "failed", label: "Failed" },
  { value: "archived", label: "Archived" },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusBadge(
  docStatus: string,
  reportStatus?: string | null
): { label: string; variant: BadgeVariant } {
  const effective = reportStatus ?? docStatus;
  switch (effective) {
    case "verified":
      return { label: "Verified", variant: "verified" };
    case "suspicious":
      return { label: "Suspicious", variant: "suspicious" };
    case "needs_review":
      return { label: "Needs Review", variant: "pending" };
    case "analyzed":
      return { label: "Analyzed", variant: "active" };
    case "processing":
    case "uploaded":
      return { label: effective === "processing" ? "Processing" : "Uploaded", variant: "pending" };
    case "failed":
      return { label: "Failed", variant: "suspicious" };
    default:
      return { label: effective.replace(/_/g, " "), variant: "neutral" };
  }
}

export default function DocumentsPage() {
  const toast = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDocumentsList = useCallback(async (): Promise<DocumentRecord[]> => {
    const res = await fetch("/api/documents");
    if (res.status === 404) {
      const statsRes = await fetch("/api/dashboard/stats");
      const statsJson = await statsRes.json();
      if (!statsRes.ok || !statsJson.success) {
        throw new Error("Unable to load documents.");
      }
      return (statsJson.data?.recentDocuments ?? []) as DocumentRecord[];
    }

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error?.message ?? "Failed to fetch documents.");
    }

    return (
      json?.data?.documents ??
      (Array.isArray(json?.data) ? json.data : json?.documents) ??
      []
    ) as DocumentRecord[];
  }, []);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchDocumentsList();
      setDocuments(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load your documents."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchDocumentsList]);

  useEffect(() => {
    let active = true;
    fetchDocumentsList()
      .then((list) => {
        if (active) {
          setDocuments(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load your documents."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchDocumentsList]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== "all" && doc.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = [
          doc.fileName,
          doc.companyName,
          doc.jobTitle,
          doc.recruiterName,
          doc.recruiterEmail,
          doc.reportCode,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, search, statusFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Could not delete this document."
        );
      }
      setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      toast.success("Document removed", `${deleteTarget.fileName} deleted from vault.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof Error ? err.message : "Unable to delete document."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            My Offer Documents
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Inspect cryptographic verification reports, risk scores, and metadata forensics for your uploaded offers.
          </p>
        </div>

        <Link href="/verify">
          <Button variant="primary" icon={<UploadIcon size={16} />}>
            Upload New Offer
          </Button>
        </Link>
      </div>

      {/* Filters & View Toggle */}
      <Card padding="sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search by file name, employer, job title, or report code..."
              containerClassName="sm:max-w-sm"
            />
            <Select
              aria-label="Filter by document status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={STATUS_OPTIONS}
              containerClassName="sm:w-48"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-offwhite/12 bg-navy/80 p-1 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-cyan/15 text-cyan border border-cyan/35"
                  : "text-offwhite/60 hover:text-offwhite"
              )}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                viewMode === "list"
                  ? "bg-cyan/15 text-cyan border border-cyan/35"
                  : "text-offwhite/60 hover:text-offwhite"
              )}
            >
              List
            </button>
          </div>
        </div>
      </Card>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
          <LoadingSkeleton variant="card" count={1} />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load documents"
          description={error}
          onRetry={loadDocuments}
        />
      ) : filteredDocs.length === 0 ? (
        <EmptyState
          icon={<FileTextIcon size={24} />}
          title={
            documents.length === 0
              ? "No offer letters in your vault"
              : "No matching documents"
          }
          description={
            documents.length === 0
              ? "Upload an offer PDF or paste letter text to verify recruiter identity, domain alignment, and tampering risks."
              : "Try clearing your search term or switching the status filter."
          }
          action={
            documents.length === 0 ? (
              <Link href="/verify">
                <Button variant="primary" icon={<ScanIcon size={16} />}>
                  Verify an Offer
                </Button>
              </Link>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
              >
                Reset Filters
              </Button>
            )
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredDocs.map((doc, idx) => {
            const badge = getStatusBadge(doc.status, doc.verificationStatus ?? doc.reportStatus);
            return (
              <motion.div
                key={doc.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.22,
                  delay: prefersReducedMotion ? 0 : Math.min(idx * 0.04, 0.25),
                }}
              >
                <Card hover className="flex h-full flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan/25 bg-cyan/10 text-cyan">
                        <FileCheckIcon size={18} />
                      </span>
                      <Badge variant={badge.variant} dot size="sm">
                        {badge.label}
                      </Badge>
                    </div>

                    <h3 className="mt-4 truncate text-base font-semibold text-offwhite">
                      {doc.jobTitle || doc.fileName}
                    </h3>
                    <p className="mt-1 truncate text-xs text-offwhite/65">
                      {doc.companyName || "Employer pending extraction"}
                    </p>

                    <div className="mt-4 space-y-1.5 rounded-xl border border-offwhite/8 bg-navy/60 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-offwhite/50">File</span>
                        <span className="truncate font-mono text-offwhite/85 max-w-[180px]">
                          {doc.fileName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-offwhite/50">Size</span>
                        <span className="font-mono text-offwhite/85">
                          {formatBytes(doc.fileSize)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-offwhite/50">Uploaded</span>
                        <span className="font-mono text-offwhite/85">
                          {formatDate(doc.createdAt)}
                        </span>
                      </div>
                      {doc.riskScore !== null && doc.riskScore !== undefined && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-offwhite/50">Risk Score</span>
                          <span
                            className={cn(
                              "font-mono font-semibold",
                              doc.riskScore >= 70
                                ? "text-coral"
                                : doc.riskScore >= 40
                                  ? "text-amber"
                                  : "text-emerald"
                            )}
                          >
                            {doc.riskScore}/100
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-offwhite/10 pt-4">
                    <Link href={`/verify/${doc.id}`} className="flex-1">
                      <Button
                        variant="outline"
                        size="sm"
                        fullWidth
                        icon={<ArrowRightIcon size={14} />}
                        iconPosition="right"
                      >
                        View Report
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${doc.fileName}`}
                      onClick={() => setDeleteTarget(doc)}
                      className="text-coral/80 hover:bg-coral/15 hover:text-coral"
                    >
                      <TrashIcon size={15} />
                    </Button>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="divide-y divide-offwhite/8">
            {filteredDocs.map((doc) => {
              const badge = getStatusBadge(doc.status, doc.verificationStatus ?? doc.reportStatus);
              return (
                <div
                  key={doc.id}
                  className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan/25 bg-cyan/10 text-cyan">
                      <FileTextIcon size={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/verify/${doc.id}`}
                          className="truncate text-sm font-semibold text-offwhite hover:text-cyan"
                        >
                          {doc.jobTitle || doc.fileName}
                        </Link>
                        {doc.reportCode && (
                          <span className="rounded bg-slate px-1.5 py-0.5 font-mono text-[10px] text-offwhite/70">
                            {doc.reportCode}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-offwhite/60">
                        {doc.companyName || "Unknown Employer"} • {doc.fileName} •{" "}
                        {formatBytes(doc.fileSize)} • {formatDate(doc.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <Badge variant={badge.variant} dot size="sm">
                      {badge.label}
                    </Badge>
                    <Link href={`/verify/${doc.id}`}>
                      <Button variant="secondary" size="sm">
                        Inspect
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${doc.fileName}`}
                      onClick={() => setDeleteTarget(doc)}
                      className="text-coral/80 hover:bg-coral/15 hover:text-coral"
                    >
                      <TrashIcon size={15} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Offer Document"
        description="This permanently removes the document and its associated fingerprint from your vault."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              Delete Document
            </Button>
          </>
        }
      >
        <p className="text-sm text-offwhite/80">
          Are you sure you want to delete{" "}
          <span className="font-mono font-semibold text-offwhite">
            {deleteTarget?.fileName}
          </span>
          ?
        </p>
      </Modal>
    </div>
  );
}
