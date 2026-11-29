"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  SearchBar,
  useToast,
} from "@/components/ui";
import {
  ArrowRightIcon,
  NetworkIcon,
  PlusIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/layout/Icons";
import {
  ENTITY_COLORS,
  ENTITY_LABELS,
  NetworkGraph,
  type NetworkGraphHandle,
  type TrustEntityType,
  type TrustGraphLink,
  type TrustGraphNode,
} from "@/components/trust-network/NetworkGraph";
import {
  ALL_ENTITY_TYPES,
  SYNTHETIC_DEMO_NETWORK,
  fetchTrustNetworkDataset,
  formatRelationLabel,
  getTrustStatusBadge,
} from "@/components/trust-network/data";
import { cn } from "@/lib/utils";

export default function TrustNetworkPage() {
  const toast = useToast();
  const graphRef = useRef<NetworkGraphHandle>(null);

  const [nodes, setNodes] = useState<TrustGraphNode[]>([]);
  const [links, setLinks] = useState<TrustGraphLink[]>([]);
  const [isFallback, setIsFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [enabledTypes, setEnabledTypes] = useState<Record<TrustEntityType, boolean>>({
    company: true,
    recruiter: true,
    document: true,
    verification: true,
    report: true,
  });
  const [selectedNode, setSelectedNode] = useState<TrustGraphNode | null>(null);

  const fetchGraph = useCallback(
    async (allowDemoFallback = true) => {
      try {
        const dataset = await fetchTrustNetworkDataset();
        setNodes(dataset.nodes);
        setLinks(dataset.links);
        setIsFallback(dataset.isSyntheticFallback);
        setError(null);
      } catch (err) {
        if (allowDemoFallback) {
          setNodes(SYNTHETIC_DEMO_NETWORK.nodes);
          setLinks(SYNTHETIC_DEMO_NETWORK.links);
          setIsFallback(true);
          setError(null);
          toast.info(
            "Using synthetic network topology",
            "Live graph API was unavailable; displaying demo intelligence nodes."
          );
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load trust network graph."
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const loadGraph = useCallback(
    async (allowDemoFallback = true) => {
      setLoading(true);
      setError(null);
      await fetchGraph(allowDemoFallback);
    },
    [fetchGraph]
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
          "Live graph API was unavailable; displaying demo intelligence nodes."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const toggleType = (type: TrustEntityType) => {
    setEnabledTypes((prev) => ({
      ...prev,
      [type]: !prev[type],
    }));
  };

  const { filteredNodes, filteredLinks } = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matchingNodes = nodes.filter((node) => {
      if (!enabledTypes[node.type]) return false;
      if (!query) return true;
      const metaText = node.meta ? JSON.stringify(node.meta).toLowerCase() : "";
      return (
        node.label.toLowerCase().includes(query) ||
        node.status.toLowerCase().includes(query) ||
        ENTITY_LABELS[node.type].toLowerCase().includes(query) ||
        metaText.includes(query)
      );
    });

    const visibleIds = new Set(matchingNodes.map((n) => n.id));
    const matchingLinks = links.filter(
      (l) => visibleIds.has(l.source) && visibleIds.has(l.target)
    );

    return { filteredNodes: matchingNodes, filteredLinks: matchingLinks };
  }, [nodes, links, enabledTypes, search]);

  const nodeMap = useMemo(() => {
    return new Map(nodes.map((n) => [n.id, n]));
  }, [nodes]);

  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [];
    return links
      .filter(
        (l) => l.source === selectedNode.id || l.target === selectedNode.id
      )
      .map((l) => {
        const isOutgoing = l.source === selectedNode.id;
        const otherId = isOutgoing ? l.target : l.source;
        const otherNode = nodeMap.get(otherId) ?? null;
        return {
          link: l,
          direction: isOutgoing ? ("outgoing" as const) : ("incoming" as const),
          otherNode,
        };
      });
  }, [selectedNode, links, nodeMap]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="text" lines={2} className="max-w-lg" />
        <LoadingSkeleton variant="chart" className="h-[540px]" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Trust Network Graph Unavailable"
        description={error}
        onRetry={() => void loadGraph(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="active" dot pulse size="sm">
              Entity Graph Intelligence
            </Badge>
            {isFallback && (
              <Badge variant="pending" size="sm">
                Synthetic Demo Topology
              </Badge>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-offwhite sm:text-3xl">
            Trust Network Graph
          </h1>
          <p className="mt-1 text-sm text-offwhite/65">
            Explore real-time relationships connecting employers, recruiters, offer documents, forensic verifications, and confirmed threat signals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadGraph(true)}
            icon={<RefreshIcon size={15} />}
          >
            Refresh Graph
          </Button>
          <Link href="/trust-network/accessible-view">
            <Button
              variant="outline"
              size="sm"
              icon={<ArrowRightIcon size={15} />}
              iconPosition="right"
            >
              Accessible Table View
            </Button>
          </Link>
        </div>
      </div>

      {/* Top Control Bar */}
      <Card padding="sm">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Filter entities by name, domain, status, or report code..."
              containerClassName="lg:max-w-md"
            />

            {/* Zoom Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-xs text-offwhite/50">
                {filteredNodes.length} nodes • {filteredLinks.length} links
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => graphRef.current?.zoomIn()}
                aria-label="Zoom in graph"
                icon={<PlusIcon size={14} />}
              >
                Zoom In
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => graphRef.current?.zoomOut()}
                aria-label="Zoom out graph"
              >
                Zoom Out
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => graphRef.current?.resetZoom()}
                aria-label="Reset graph zoom"
              >
                Reset
              </Button>
            </div>
          </div>

          {/* Entity Filter Checkboxes + Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-offwhite/10 pt-3">
            <div
              role="group"
              aria-label="Filter by entity type"
              className="flex flex-wrap items-center gap-3"
            >
              <span className="font-mono text-[11px] uppercase tracking-wider text-offwhite/50">
                Entities:
              </span>
              {ALL_ENTITY_TYPES.map((type) => {
                const checked = enabledTypes[type];
                const color = ENTITY_COLORS[type];
                return (
                  <label
                    key={type}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                      checked
                        ? "border-offwhite/20 bg-navy/90 text-offwhite"
                        : "border-offwhite/8 bg-obsidian/50 text-offwhite/45"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleType(type)}
                      className="sr-only"
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full transition-opacity"
                      style={{
                        backgroundColor: color,
                        opacity: checked ? 1 : 0.3,
                      }}
                    />
                    <span>{ENTITY_LABELS[type]}</span>
                  </label>
                );
              })}
            </div>

            {/* Color Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-offwhite/60">
              <span className="font-mono uppercase tracking-wider text-offwhite/45">
                Legend:
              </span>
              {ALL_ENTITY_TYPES.map((type) => (
                <span key={type} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ENTITY_COLORS[type] }}
                  />
                  {ENTITY_LABELS[type]}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Graph Canvas or Empty State */}
      {filteredNodes.length === 0 ? (
        <EmptyState
          icon={<NetworkIcon size={24} />}
          title="No matching network entities"
          description="Try clearing your search query or enabling additional entity type filters above."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setEnabledTypes({
                  company: true,
                  recruiter: true,
                  document: true,
                  verification: true,
                  report: true,
                });
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <NetworkGraph
          ref={graphRef}
          nodes={filteredNodes}
          links={filteredLinks}
          selectedNodeId={selectedNode?.id ?? null}
          onSelectNode={setSelectedNode}
          height={580}
        />
      )}

      {/* Node Inspector Slide-In Drawer */}
      <Drawer
        open={Boolean(selectedNode)}
        onClose={() => setSelectedNode(null)}
        title={selectedNode?.label ?? "Entity Details"}
        description={
          selectedNode
            ? `${ENTITY_LABELS[selectedNode.type]} • ID ${selectedNode.entityId ?? selectedNode.id}`
            : undefined
        }
        size="md"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setSelectedNode(null)}>
            Close Inspector
          </Button>
        }
      >
        {selectedNode && (
          <div className="space-y-6">
            {/* Status & Type Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-offwhite/10 bg-navy/70 p-4">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: ENTITY_COLORS[selectedNode.type] }}
                />
                <span className="font-mono text-xs uppercase tracking-wider text-offwhite/80">
                  {ENTITY_LABELS[selectedNode.type]}
                </span>
              </div>
              <Badge
                variant={getTrustStatusBadge(selectedNode.status).variant}
                dot
                size="md"
              >
                {getTrustStatusBadge(selectedNode.status).label}
              </Badge>
            </div>

            {/* Entity Properties */}
            <div className="space-y-2.5">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-offwhite/55">
                Entity Properties
              </h3>
              <div className="divide-y divide-offwhite/10 rounded-xl border border-offwhite/10 bg-obsidian/60">
                <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                  <span className="text-offwhite/55">Node Identifier</span>
                  <span className="font-mono text-xs text-offwhite">
                    {selectedNode.id}
                  </span>
                </div>
                {selectedNode.meta &&
                  Object.entries(selectedNode.meta).map(([key, value]) => {
                    if (value === null || value === undefined || value === "") {
                      return null;
                    }
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                      >
                        <span className="capitalize text-offwhite/55">
                          {key.replace(/([A-Z])/g, " $1").trim()}
                        </span>
                        <span className="truncate font-mono text-xs text-offwhite">
                          {typeof value === "boolean"
                            ? value
                              ? "Yes"
                              : "No"
                            : String(value)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Connected Relationships */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-offwhite/55">
                  Connected Relationships ({selectedConnections.length})
                </h3>
                <ShieldCheckIcon size={15} className="text-cyan" />
              </div>

              {selectedConnections.length === 0 ? (
                <p className="rounded-xl border border-offwhite/10 bg-navy/50 p-4 text-xs text-offwhite/55">
                  No direct edges recorded for this entity.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedConnections.map(({ link, direction, otherNode }) => (
                    <div
                      key={link.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-offwhite/10 bg-navy/70 p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-cyan">
                            {direction === "outgoing" ? "→" : "←"}{" "}
                            {formatRelationLabel(link.relation)}
                          </span>
                          <Badge
                            variant={link.verified ? "verified" : "pending"}
                            size="sm"
                          >
                            {link.verified ? "Verified" : "Unverified"}
                          </Badge>
                        </div>
                        {otherNode ? (
                          <button
                            type="button"
                            onClick={() => setSelectedNode(otherNode)}
                            className="flex items-center gap-2 text-left text-sm font-medium text-offwhite transition-colors hover:text-cyan cursor-pointer"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor: ENTITY_COLORS[otherNode.type],
                              }}
                            />
                            <span className="truncate">{otherNode.label}</span>
                          </button>
                        ) : (
                          <span className="text-xs text-offwhite/55">
                            {direction === "outgoing" ? link.target : link.source}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
