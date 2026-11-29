"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  ErrorState,
  LoadingSkeleton,
  SearchBar,
  Tabs,
  useToast,
} from "@/components/ui";
import {
  ArrowLeftIcon,
  NetworkIcon,
  RefreshIcon,
} from "@/components/layout/Icons";
import {
  ENTITY_COLORS,
  ENTITY_LABELS,
  type TrustGraphLink,
  type TrustGraphNode,
} from "@/components/trust-network/NetworkGraph";
import {
  SYNTHETIC_DEMO_NETWORK,
  fetchTrustNetworkDataset,
  formatRelationLabel,
  getTrustStatusBadge,
} from "@/components/trust-network/data";

interface EntityRow extends TrustGraphNode {
  connectionsCount: number;
  metaSummary: string;
}

interface ConnectionRow {
  id: string;
  sourceLabel: string;
  sourceType: string;
  relationLabel: string;
  targetLabel: string;
  targetType: string;
  verified: boolean;
}

export default function TrustNetworkAccessibleViewPage() {
  const toast = useToast();

  const [nodes, setNodes] = useState<TrustGraphNode[]>([]);
  const [links, setLinks] = useState<TrustGraphLink[]>([]);
  const [isFallback, setIsFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("entities");

  const loadData = useCallback(
    async (allowFallback = true) => {
      setLoading(true);
      setError(null);
      try {
        const dataset = await fetchTrustNetworkDataset();
        setNodes(dataset.nodes);
        setLinks(dataset.links);
        setIsFallback(dataset.isSyntheticFallback);
      } catch (err) {
        if (allowFallback) {
          setNodes(SYNTHETIC_DEMO_NETWORK.nodes);
          setLinks(SYNTHETIC_DEMO_NETWORK.links);
          setIsFallback(true);
          toast.info(
            "Using synthetic network topology",
            "Live graph API was unavailable; showing demo accessible tables."
          );
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load trust network tables."
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    let active = true;
    fetchTrustNetworkDataset()
      .then((dataset) => {
        if (!active) return;
        setNodes(dataset.nodes);
        setLinks(dataset.links);
        setIsFallback(dataset.isSyntheticFallback);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setNodes(SYNTHETIC_DEMO_NETWORK.nodes);
        setLinks(SYNTHETIC_DEMO_NETWORK.links);
        setIsFallback(true);
        setError(null);
        toast.info(
          "Using synthetic network topology",
          "Live graph API was unavailable; showing demo accessible tables."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const entityRows = useMemo<EntityRow[]>(() => {
    const degreeMap = new Map<string, number>();
    for (const l of links) {
      degreeMap.set(l.source, (degreeMap.get(l.source) ?? 0) + 1);
      degreeMap.set(l.target, (degreeMap.get(l.target) ?? 0) + 1);
    }

    const q = search.trim().toLowerCase();

    return nodes
      .map((node) => {
        const metaEntries = node.meta
          ? Object.entries(node.meta)
              .filter(([, v]) => v !== null && v !== undefined && v !== "")
              .map(([k, v]) => `${k}: ${String(v)}`)
          : [];
        return {
          ...node,
          connectionsCount: degreeMap.get(node.id) ?? 0,
          metaSummary: metaEntries.join(" • ") || "—",
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.label.toLowerCase().includes(q) ||
          ENTITY_LABELS[row.type].toLowerCase().includes(q) ||
          row.status.toLowerCase().includes(q) ||
          row.metaSummary.toLowerCase().includes(q)
        );
      });
  }, [nodes, links, search]);

  const connectionRows = useMemo<ConnectionRow[]>(() => {
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const q = search.trim().toLowerCase();

    return links
      .map((link) => {
        const src = nodeById.get(link.source);
        const tgt = nodeById.get(link.target);
        return {
          id: link.id,
          sourceLabel: src?.label ?? link.source,
          sourceType: src ? ENTITY_LABELS[src.type] : "Entity",
          relationLabel: formatRelationLabel(link.relation),
          targetLabel: tgt?.label ?? link.target,
          targetType: tgt ? ENTITY_LABELS[tgt.type] : "Entity",
          verified: Boolean(link.verified),
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.sourceLabel.toLowerCase().includes(q) ||
          row.targetLabel.toLowerCase().includes(q) ||
          row.relationLabel.toLowerCase().includes(q)
        );
      });
  }, [nodes, links, search]);

  const entityColumns = useMemo<DataTableColumn<EntityRow>[]>(
    () => [
      {
        key: "label",
        header: "Entity",
        sortable: true,
        render: (row) => (
          <div className="space-y-0.5">
            <p className="font-medium text-offwhite">{row.label}</p>
            <p className="font-mono text-[11px] text-offwhite/45">{row.id}</p>
          </div>
        ),
      },
      {
        key: "type",
        header: "Type",
        sortable: true,
        render: (row) => (
          <span className="inline-flex items-center gap-2 text-xs font-medium text-offwhite/85">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: ENTITY_COLORS[row.type] }}
            />
            {ENTITY_LABELS[row.type]}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        sortable: true,
        render: (row) => {
          const badge = getTrustStatusBadge(row.status);
          return (
            <Badge variant={badge.variant} dot size="sm">
              {badge.label}
            </Badge>
          );
        },
      },
      {
        key: "metaSummary",
        header: "Attributes",
        render: (row) => (
          <span className="text-xs text-offwhite/70">{row.metaSummary}</span>
        ),
      },
      {
        key: "connectionsCount",
        header: "Links",
        align: "right",
        sortable: true,
        render: (row) => (
          <span className="font-mono text-xs text-cyan">
            {row.connectionsCount}
          </span>
        ),
      },
    ],
    []
  );

  const connectionColumns = useMemo<DataTableColumn<ConnectionRow>[]>(
    () => [
      {
        key: "sourceLabel",
        header: "Source Entity",
        sortable: true,
        render: (row) => (
          <div>
            <p className="font-medium text-offwhite">{row.sourceLabel}</p>
            <p className="font-mono text-[11px] text-offwhite/50">
              {row.sourceType}
            </p>
          </div>
        ),
      },
      {
        key: "relationLabel",
        header: "Relationship",
        sortable: true,
        render: (row) => (
          <span className="rounded-md border border-offwhite/12 bg-navy px-2 py-1 font-mono text-xs text-cyan">
            {row.relationLabel}
          </span>
        ),
      },
      {
        key: "targetLabel",
        header: "Target Entity",
        sortable: true,
        render: (row) => (
          <div>
            <p className="font-medium text-offwhite">{row.targetLabel}</p>
            <p className="font-mono text-[11px] text-offwhite/50">
              {row.targetType}
            </p>
          </div>
        ),
      },
      {
        key: "verified",
        header: "Verification",
        sortable: true,
        sortValue: (row) => (row.verified ? 1 : 0),
        render: (row) => (
          <Badge variant={row.verified ? "verified" : "pending"} dot size="sm">
            {row.verified ? "Verified Link" : "Unverified / Signal"}
          </Badge>
        ),
      },
    ],
    []
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-lg" />
        <LoadingSkeleton variant="table-row" count={6} />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Accessible Network Table Unavailable"
        description={error}
        onRetry={() => void loadData(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="active" dot size="sm">
              WCAG Accessible View
            </Badge>
            {isFallback && (
              <Badge variant="pending" size="sm">
                Synthetic Demo Topology
              </Badge>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Trust Network — Accessible Table View
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Keyboard-navigable, screen-reader-friendly tabular directory of all Trust Network entities and relationships.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadData(true)}
            icon={<RefreshIcon size={15} />}
          >
            Refresh
          </Button>
          <Link href="/trust-network">
            <Button variant="outline" size="sm" icon={<ArrowLeftIcon size={15} />}>
              Back to Interactive Graph
            </Button>
          </Link>
        </div>
      </div>

      <Card padding="sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search entities, relationships, statuses, or domains..."
            containerClassName="sm:max-w-md"
          />
          <div className="flex items-center gap-2 font-mono text-xs text-offwhite/60">
            <NetworkIcon size={15} className="text-cyan" />
            <span>
              {entityRows.length} entities • {connectionRows.length} connections
            </span>
          </div>
        </div>
      </Card>

      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "entities",
            label: "Entities",
            badge: entityRows.length,
            content: (
              <DataTable
                data={entityRows}
                columns={entityColumns}
                rowKey={(row) => row.id}
                pageSize={10}
                initialSortKey="connectionsCount"
                initialSortDirection="desc"
                emptyTitle="No matching entities"
                emptyDescription="Adjust your search query to view trust network entities."
              />
            ),
          },
          {
            id: "connections",
            label: "Connections",
            badge: connectionRows.length,
            content: (
              <DataTable
                data={connectionRows}
                columns={connectionColumns}
                rowKey={(row) => row.id}
                pageSize={10}
                initialSortKey="sourceLabel"
                initialSortDirection="asc"
                emptyTitle="No matching connections"
                emptyDescription="Adjust your search query to view relationships between entities."
              />
            ),
          },
        ]}
      />
    </div>
  );
}
