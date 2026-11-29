"use client";

import * as React from "react";
import { useDropzone, type Accept, type FileRejection } from "react-dropzone";
import { cn } from "@/lib/utils";
import { ProgressBar } from "./ProgressBar";

function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export interface UploadFileItem {
  id: string;
  file: File;
  previewUrl?: string;
  progress?: number;
  status?: "ready" | "uploading" | "done" | "error";
  error?: string;
}

export interface UploadZoneProps {
  files?: UploadFileItem[];
  onFilesAdded?: (files: UploadFileItem[]) => void;
  onFileRemove?: (id: string) => void;
  onRejected?: (rejections: FileRejection[]) => void;
  accept?: Accept;
  maxSizeBytes?: number;
  maxFiles?: number;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  hint?: string;
  className?: string;
}

const DEFAULT_ACCEPT: Accept = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
};

export function UploadZone({
  files,
  onFilesAdded,
  onFileRemove,
  onRejected,
  accept = DEFAULT_ACCEPT,
  maxSizeBytes = 10 * 1024 * 1024,
  maxFiles = 5,
  multiple = true,
  disabled = false,
  label = "Upload Offer Letter or Verification Artifacts",
  hint,
  className,
}: UploadZoneProps) {
  const [internalFiles, setInternalFiles] = React.useState<UploadFileItem[]>([]);
  const [rejectionMessage, setRejectionMessage] = React.useState<string | null>(null);
  const activeFiles = files ?? internalFiles;

  // Keep track of created object URLs so we only revoke URLs we created
  const ownedUrlsRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    const owned = ownedUrlsRef.current;
    return () => {
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);

  const handleDrop = React.useCallback(
    (accepted: File[], rejections: FileRejection[]) => {
      if (rejections.length > 0) {
        const firstErr = rejections[0]?.errors[0]?.message ?? "File validation failed.";
        setRejectionMessage(`${rejections[0].file.name}: ${firstErr}`);
        onRejected?.(rejections);
      } else {
        setRejectionMessage(null);
      }

      if (accepted.length === 0) return;

      const availableSlots = Math.max(0, maxFiles - activeFiles.length);
      const sliced = multiple ? accepted.slice(0, availableSlots || accepted.length) : [accepted[0]];

      const mapped: UploadFileItem[] = sliced.map((file) => {
        const isImage = file.type.startsWith("image/");
        const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
        if (previewUrl) ownedUrlsRef.current.add(previewUrl);

        return {
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl,
          progress: 100,
          status: "ready",
        };
      });

      if (files === undefined) {
        setInternalFiles((prev) => (multiple ? [...prev, ...mapped] : mapped));
      }
      onFilesAdded?.(mapped);
    },
    [activeFiles.length, files, maxFiles, multiple, onFilesAdded, onRejected]
  );

  const handleRemove = (item: UploadFileItem) => {
    if (item.previewUrl && ownedUrlsRef.current.has(item.previewUrl)) {
      URL.revokeObjectURL(item.previewUrl);
      ownedUrlsRef.current.delete(item.previewUrl);
    }

    if (files === undefined) {
      setInternalFiles((prev) => prev.filter((f) => f.id !== item.id));
    }
    onFileRemove?.(item.id);
  };

  const { getRootProps, getInputProps, isDragActive, isDragAccept, isDragReject } = useDropzone({
    onDrop: handleDrop,
    accept,
    maxSize: maxSizeBytes,
    maxFiles,
    multiple,
    disabled,
  });

  const acceptLabels = Object.values(accept).flat().join(", ");

  return (
    <div className={cn("w-full space-y-3", className)}>
      <div
        {...getRootProps()}
        className={cn(
          "relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all duration-150 cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan",
          disabled && "opacity-50 cursor-not-allowed",
          isDragReject
            ? "border-coral bg-coral/10"
            : isDragAccept || isDragActive
            ? "border-cyan bg-cyan/10 shadow-[0_0_24px_rgba(24,213,229,0.18)]"
            : "border-offwhite/18 bg-navy/65 hover:border-cyan/50 hover:bg-navy/90"
        )}
      >
        <input {...getInputProps()} aria-label={label} />

        <div
          className={cn(
            "mb-3 flex h-12 w-12 items-center justify-center rounded-xl border",
            isDragReject
              ? "border-coral/40 bg-coral/15 text-coral"
              : "border-cyan/30 bg-cyan/10 text-cyan"
          )}
          aria-hidden="true"
        >
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m0-12l-4 4m4-4l4 4"
            />
          </svg>
        </div>

        <p className="text-sm font-semibold text-offwhite">{label}</p>
        <p className="mt-1 text-xs text-offwhite/60">
          {hint ??
            `Drag & drop or browse (${acceptLabels || "PDF, PNG, JPG"} · up to ${formatBytes(maxSizeBytes)})`}
        </p>
      </div>

      {rejectionMessage && (
        <p role="alert" className="text-xs text-coral">
          {rejectionMessage}
        </p>
      )}

      {activeFiles.length > 0 && (
        <ul className="space-y-2.5" aria-label="Selected files">
          {activeFiles.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-xl border border-offwhite/10 bg-navy/80 p-3"
            >
              {item.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-10 w-10 rounded-lg object-cover border border-offwhite/10 shrink-0"
                />
              ) : (
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate/90 border border-offwhite/10 text-xs font-mono text-cyan shrink-0"
                  aria-hidden="true"
                >
                  DOC
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-offwhite">{item.file.name}</p>
                  <span className="text-xs font-mono text-offwhite/50 shrink-0">
                    {formatBytes(item.file.size)}
                  </span>
                </div>

                {item.status === "uploading" && typeof item.progress === "number" && (
                  <ProgressBar value={item.progress} size="sm" color="cyan" />
                )}

                {item.error && <p className="text-xs text-coral">{item.error}</p>}
              </div>

              <button
                type="button"
                onClick={() => handleRemove(item)}
                aria-label={`Remove ${item.file.name}`}
                className="rounded-lg p-1.5 text-offwhite/50 transition-colors hover:bg-coral/15 hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
