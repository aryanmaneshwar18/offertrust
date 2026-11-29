"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { LoadingSkeleton } from "./LoadingSkeleton";
import { EmptyState } from "./EmptyState";
import { Button } from "./Button";

export type SortDirection = "asc" | "desc";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  width?: string;
  sortValue?: (row: T) => string | number | Date;
  render?: (row: T, index: number) => React.ReactNode;
  hideOnMobile?: boolean;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  pageSize?: number;
  initialSortKey?: string;
  initialSortDirection?: SortDirection;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  className?: string;
}

export function DataTable<T extends object>({
  data,
  columns,
  rowKey,
  pageSize = 10,
  initialSortKey,
  initialSortDirection = "asc",
  loading = false,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filter criteria.",
  onRowClick,
  className,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = React.useState<string | undefined>(initialSortKey);
  const [sortDirection, setSortDirection] = React.useState<SortDirection>(initialSortDirection);
  const [page, setPage] = React.useState(1);

  const sortedData = React.useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return data;

    const copy = [...data];
    copy.sort((a, b) => {
      const rawA = col.sortValue
        ? col.sortValue(a)
        : (a as Record<string, unknown>)[col.key];
      const rawB = col.sortValue
        ? col.sortValue(b)
        : (b as Record<string, unknown>)[col.key];

      const normA = rawA instanceof Date ? rawA.getTime() : rawA;
      const normB = rawB instanceof Date ? rawB.getTime() : rawB;

      let cmp = 0;
      if (typeof normA === "number" && typeof normB === "number") {
        cmp = normA - normB;
      } else {
        cmp = String(normA ?? "").localeCompare(String(normB ?? ""), undefined, {
          numeric: true,
          sensitivity: "base",
        });
      }

      return sortDirection === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [data, columns, sortKey, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedData = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const renderCell = (row: T, col: DataTableColumn<T>, idx: number) => {
    if (col.render) return col.render(row, idx);
    const val = (row as Record<string, unknown>)[col.key];
    return val !== undefined && val !== null ? String(val) : "—";
  };

  if (loading) {
    return <LoadingSkeleton variant="table-row" count={Math.min(pageSize, 5)} className={className} />;
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} className={className} />;
  }

  const startIndex = (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, sortedData.length);

  return (
    <div className={cn("w-full space-y-4", className)}>
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-offwhite/10 glass">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-offwhite/10 bg-obsidian/45">
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                const alignClass =
                  col.align === "right"
                    ? "text-right"
                    : col.align === "center"
                    ? "text-center"
                    : "text-left";

                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={col.width ? { width: col.width } : undefined}
                    aria-sort={
                      isSorted ? (sortDirection === "asc" ? "ascending" : "descending") : undefined
                    }
                    className={cn(
                      "px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-offwhite/65 select-none",
                      alignClass
                    )}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={cn(
                          "inline-flex items-center gap-1.5 hover:text-cyan transition-colors cursor-pointer",
                          col.align === "right" && "flex-row-reverse"
                        )}
                      >
                        <span>{col.header}</span>
                        <span className="inline-flex flex-col text-[10px] leading-none" aria-hidden="true">
                          <span className={isSorted && sortDirection === "asc" ? "text-cyan" : "text-offwhite/30"}>
                            ▲
                          </span>
                          <span className={isSorted && sortDirection === "desc" ? "text-cyan" : "text-offwhite/30"}>
                            ▼
                          </span>
                        </span>
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-offwhite/8">
            {paginatedData.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={cn(
                  "transition-colors hover:bg-slate/45",
                  onRowClick &&
                    "cursor-pointer focus-visible:outline-none focus-visible:bg-slate/60"
                )}
              >
                {columns.map((col) => {
                  const alignClass =
                    col.align === "right"
                      ? "text-right"
                      : col.align === "center"
                      ? "text-center"
                      : "text-left";
                  return (
                    <td key={col.key} className={cn("px-4 py-3.5 text-offwhite/90", alignClass)}>
                      {renderCell(row, col, idx)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {paginatedData.map((row, idx) => (
          <div
            key={rowKey(row, idx)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            role={onRowClick ? "button" : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            onKeyDown={
              onRowClick
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onRowClick(row);
                    }
                  }
                : undefined
            }
            className={cn(
              "glass rounded-xl border border-offwhite/10 p-4 space-y-2.5",
              onRowClick && "cursor-pointer active:scale-[0.99] transition-transform"
            )}
          >
            {columns
              .filter((col) => !col.hideOnMobile)
              .map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-4 text-sm">
                  <span className="text-xs font-medium uppercase tracking-wider text-offwhite/50 shrink-0">
                    {col.header}
                  </span>
                  <div className="text-right text-offwhite/90">{renderCell(row, col, idx)}</div>
                </div>
              ))}
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-offwhite/60">
          <span>
            Showing <span className="font-mono text-offwhite">{startIndex}</span>–
            <span className="font-mono text-offwhite">{endIndex}</span> of{" "}
            <span className="font-mono text-offwhite">{sortedData.length}</span>
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="font-mono px-2 text-offwhite/80">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
