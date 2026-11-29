"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import * as d3 from "d3";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type TrustEntityType =
  | "company"
  | "recruiter"
  | "document"
  | "verification"
  | "report";

export interface TrustGraphNode {
  id: string;
  entityId?: string;
  type: TrustEntityType;
  label: string;
  status: string;
  meta?: Record<string, unknown>;
}

export interface TrustGraphLink {
  id: string;
  source: string;
  target: string;
  relation: string;
  verified?: boolean;
}

export interface NetworkGraphHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
}

export interface NetworkGraphProps {
  nodes: TrustGraphNode[];
  links: TrustGraphLink[];
  selectedNodeId?: string | null;
  onSelectNode?: (node: TrustGraphNode | null) => void;
  className?: string;
  height?: number;
}

export const ENTITY_COLORS: Record<TrustEntityType, string> = {
  company: "#18D5E5",
  recruiter: "#A78BFA",
  document: "#8899AA",
  verification: "#32D583",
  report: "#F36B72",
};

export const ENTITY_LABELS: Record<TrustEntityType, string> = {
  company: "Company",
  recruiter: "Recruiter",
  document: "Document",
  verification: "Verification",
  report: "Fraud Report",
};

interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  entityId?: string;
  type: TrustEntityType;
  label: string;
  status: string;
  meta?: Record<string, unknown>;
  degree: number;
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  id: string;
  relation: string;
  verified: boolean;
}

interface HoveredTooltipState {
  node: TrustGraphNode;
  x: number;
  y: number;
}

function getEndpointId(endpoint: string | number | SimNode): string {
  if (typeof endpoint === "string" || typeof endpoint === "number") {
    return String(endpoint);
  }
  return endpoint.id;
}

function truncateLabel(text: string, max = 22): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export const NetworkGraph = forwardRef<NetworkGraphHandle, NetworkGraphProps>(
  function NetworkGraph(
    {
      nodes,
      links,
      selectedNodeId = null,
      onSelectNode,
      className,
      height = 580,
    },
    ref
  ) {
    const prefersReducedMotion = useReducedMotion() ?? false;
    const containerRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(
      null
    );
    const onSelectNodeRef = useRef(onSelectNode);

    useEffect(() => {
      onSelectNodeRef.current = onSelectNode;
    }, [onSelectNode]);

    const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
      width: 900,
      height,
    });
    const [hovered, setHovered] = useState<HoveredTooltipState | null>(null);

    // Measure responsive container size
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const updateSize = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0) {
          setDimensions({
            width: Math.max(320, Math.round(rect.width)),
            height: Math.max(360, height),
          });
        }
      };

      updateSize();

      if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(() => {
          updateSize();
        });
        observer.observe(el);
        return () => observer.disconnect();
      }

      window.addEventListener("resize", updateSize);
      return () => window.removeEventListener("resize", updateSize);
    }, [height]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          if (!svgRef.current || !zoomBehaviorRef.current) return;
          const svg = d3.select(svgRef.current);
          if (prefersReducedMotion) {
            svg.call(zoomBehaviorRef.current.scaleBy, 1.25);
          } else {
            svg.transition().duration(240).call(zoomBehaviorRef.current.scaleBy, 1.25);
          }
        },
        zoomOut: () => {
          if (!svgRef.current || !zoomBehaviorRef.current) return;
          const svg = d3.select(svgRef.current);
          if (prefersReducedMotion) {
            svg.call(zoomBehaviorRef.current.scaleBy, 0.8);
          } else {
            svg.transition().duration(240).call(zoomBehaviorRef.current.scaleBy, 0.8);
          }
        },
        resetZoom: () => {
          if (!svgRef.current || !zoomBehaviorRef.current) return;
          const svg = d3.select(svgRef.current);
          if (prefersReducedMotion) {
            svg.call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
          } else {
            svg
              .transition()
              .duration(280)
              .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
          }
        },
      }),
      [prefersReducedMotion]
    );

    // Build stable degree map for node sizing
    const degreeMap = useMemo(() => {
      const map = new Map<string, number>();
      for (const link of links) {
        map.set(link.source, (map.get(link.source) ?? 0) + 1);
        map.set(link.target, (map.get(link.target) ?? 0) + 1);
      }
      return map;
    }, [links]);

    // Render and update D3 force-directed graph
    useEffect(() => {
      const svgEl = svgRef.current;
      if (!svgEl) return;

      const { width, height: svgHeight } = dimensions;
      const svg = d3.select(svgEl);
      svg.selectAll("*").remove();

      if (nodes.length === 0) return;

      const nodeIds = new Set(nodes.map((n) => n.id));
      const simNodes: SimNode[] = nodes.map((n) => ({
        id: n.id,
        entityId: n.entityId,
        type: n.type,
        label: n.label,
        status: n.status,
        meta: n.meta,
        degree: degreeMap.get(n.id) ?? 0,
      }));

      const simLinks: SimLink[] = links
        .filter((l) => nodeIds.has(l.source) && nodeIds.has(l.target))
        .map((l) => ({
          id: l.id,
          source: l.source,
          target: l.target,
          relation: l.relation,
          verified: Boolean(l.verified),
        }));

      // Adjacency lookup for hover highlighting
      const neighborsByNode = new Map<string, Set<string>>();
      for (const n of simNodes) {
        neighborsByNode.set(n.id, new Set([n.id]));
      }
      for (const l of simLinks) {
        const sId = getEndpointId(l.source);
        const tId = getEndpointId(l.target);
        neighborsByNode.get(sId)?.add(tId);
        neighborsByNode.get(tId)?.add(sId);
      }

      // Defs: subtle glow filter and arrow markers
      const defs = svg.append("defs");
      const glowFilter = defs
        .append("filter")
        .attr("id", "ot-node-glow")
        .attr("x", "-50%")
        .attr("y", "-50%")
        .attr("width", "200%")
        .attr("height", "200%");
      glowFilter
        .append("feGaussianBlur")
        .attr("stdDeviation", "3")
        .attr("result", "blur");
      const merge = glowFilter.append("feMerge");
      merge.append("feMergeNode").attr("in", "blur");
      merge.append("feMergeNode").attr("in", "SourceGraphic");

      // Root zoomable layer
      const rootLayer = svg.append("g").attr("class", "ot-graph-root");

      const zoom = d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.3, 3.5])
        .on("zoom", (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
          rootLayer.attr("transform", event.transform.toString());
        });

      zoomBehaviorRef.current = zoom;
      svg.call(zoom);

      // Clicking canvas background clears selection
      svg.on("click", () => {
        onSelectNodeRef.current?.(null);
      });

      const linkGroup = rootLayer.append("g").attr("class", "ot-links");
      const nodeGroup = rootLayer.append("g").attr("class", "ot-nodes");

      const linkSel = linkGroup
        .selectAll<SVGLineElement, SimLink>("line")
        .data(simLinks, (d) => d.id)
        .join("line")
        .attr("stroke", (d) => {
          if (d.relation === "confirmed_threat_target") return "#F36B72";
          if (d.verified) return "#32D583";
          return "#3C5578";
        })
        .attr("stroke-width", (d) =>
          d.relation === "confirmed_threat_target" || d.verified ? 1.8 : 1.3
        )
        .attr("stroke-opacity", 0.55)
        .attr("stroke-dasharray", (d) =>
          d.relation === "confirmed_threat_target" || !d.verified ? "5 4" : "none"
        );

      const nodeRadius = (d: SimNode) =>
        Math.min(20, 12 + Math.min(d.degree, 4) * 1.6);

      const nodeSel = nodeGroup
        .selectAll<SVGGElement, SimNode>("g")
        .data(simNodes, (d) => d.id)
        .join("g")
        .attr("class", "ot-node")
        .style("cursor", "pointer")
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("aria-label", (d) => `${ENTITY_LABELS[d.type]}: ${d.label}`);

      // Outer halo ring
      nodeSel
        .append("circle")
        .attr("class", "ot-node-halo")
        .attr("r", (d) => nodeRadius(d) + 7)
        .attr("fill", (d) => ENTITY_COLORS[d.type])
        .attr("fill-opacity", (d) => (d.id === selectedNodeId ? 0.24 : 0.1))
        .attr("stroke", (d) =>
          d.id === selectedNodeId ? ENTITY_COLORS[d.type] : "transparent"
        )
        .attr("stroke-width", 1.5);

      // Core node circle
      nodeSel
        .append("circle")
        .attr("class", "ot-node-core")
        .attr("r", nodeRadius)
        .attr("fill", "#0B1322")
        .attr("stroke", (d) => ENTITY_COLORS[d.type])
        .attr("stroke-width", (d) => (d.id === selectedNodeId ? 2.8 : 2))
        .attr("filter", "url(#ot-node-glow)");

      // Inner center dot
      nodeSel
        .append("circle")
        .attr("r", 4.2)
        .attr("fill", (d) => ENTITY_COLORS[d.type]);

      // Label pill below node
      const labelGroup = nodeSel
        .append("g")
        .attr("transform", (d) => `translate(0, ${nodeRadius(d) + 15})`);

      labelGroup
        .append("rect")
        .attr("x", -66)
        .attr("y", -9)
        .attr("width", 132)
        .attr("height", 18)
        .attr("rx", 6)
        .attr("fill", "#080D18")
        .attr("fill-opacity", 0.88)
        .attr("stroke", (d) =>
          d.id === selectedNodeId ? ENTITY_COLORS[d.type] : "#19283C"
        )
        .attr("stroke-width", 1);

      labelGroup
        .append("text")
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "central")
        .attr("fill", "#EAF0F8")
        .attr("font-size", 10.5)
        .attr("font-weight", (d) => (d.id === selectedNodeId ? 600 : 500))
        .text((d) => truncateLabel(d.label));

      const applyPositions = () => {
        linkSel
          .attr("x1", (d) => (d.source as SimNode).x ?? 0)
          .attr("y1", (d) => (d.source as SimNode).y ?? 0)
          .attr("x2", (d) => (d.target as SimNode).x ?? 0)
          .attr("y2", (d) => (d.target as SimNode).y ?? 0);

        nodeSel.attr("transform", (d) => `translate(${d.x ?? 0}, ${d.y ?? 0})`);
      };

      const simulation = d3
        .forceSimulation<SimNode>(simNodes)
        .force(
          "link",
          d3
            .forceLink<SimNode, SimLink>(simLinks)
            .id((d) => d.id)
            .distance(115)
            .strength(0.65)
        )
        .force("charge", d3.forceManyBody().strength(-340))
        .force("center", d3.forceCenter(width / 2, svgHeight / 2))
        .force(
          "collide",
          d3.forceCollide<SimNode>().radius((d) => nodeRadius(d) + 28)
        );

      if (prefersReducedMotion) {
        simulation.stop();
        for (let i = 0; i < 180; i += 1) {
          simulation.tick();
        }
        applyPositions();
      } else {
        simulation.on("tick", applyPositions);
      }

      // Drag interaction
      const dragBehavior = d3
        .drag<SVGGElement, SimNode>()
        .on("start", (event, d) => {
          if (!event.active && !prefersReducedMotion) {
            simulation.alphaTarget(0.25).restart();
          }
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
          if (prefersReducedMotion) {
            d.x = event.x;
            d.y = event.y;
            applyPositions();
          }
        })
        .on("end", (event, d) => {
          if (!event.active && !prefersReducedMotion) {
            simulation.alphaTarget(0);
          }
          d.fx = null;
          d.fy = null;
        });

      nodeSel.call(dragBehavior);

      // Hover highlighting + tooltip
      nodeSel
        .on("mouseenter", function (event: MouseEvent, d) {
          const connected = neighborsByNode.get(d.id) ?? new Set([d.id]);

          nodeSel.style("opacity", (n) => (connected.has(n.id) ? 1 : 0.22));
          linkSel
            .attr("stroke-opacity", (l) => {
              const sId = getEndpointId(l.source);
              const tId = getEndpointId(l.target);
              return sId === d.id || tId === d.id ? 0.95 : 0.12;
            })
            .attr("stroke-width", (l) => {
              const sId = getEndpointId(l.source);
              const tId = getEndpointId(l.target);
              return sId === d.id || tId === d.id ? 2.4 : 1.1;
            });

          const containerRect = containerRef.current?.getBoundingClientRect();
          if (containerRect) {
            setHovered({
              node: {
                id: d.id,
                entityId: d.entityId,
                type: d.type,
                label: d.label,
                status: d.status,
                meta: d.meta,
              },
              x: Math.min(
                Math.max(16, event.clientX - containerRect.left + 14),
                Math.max(16, containerRect.width - 240)
              ),
              y: Math.min(
                Math.max(16, event.clientY - containerRect.top - 12),
                Math.max(16, containerRect.height - 110)
              ),
            });
          }
        })
        .on("mousemove", function (event: MouseEvent, d) {
          const containerRect = containerRef.current?.getBoundingClientRect();
          if (!containerRect) return;
          setHovered({
            node: {
              id: d.id,
              entityId: d.entityId,
              type: d.type,
              label: d.label,
              status: d.status,
              meta: d.meta,
            },
            x: Math.min(
              Math.max(16, event.clientX - containerRect.left + 14),
              Math.max(16, containerRect.width - 240)
            ),
            y: Math.min(
              Math.max(16, event.clientY - containerRect.top - 12),
              Math.max(16, containerRect.height - 110)
            ),
          });
        })
        .on("mouseleave", function () {
          nodeSel.style("opacity", 1);
          linkSel
            .attr("stroke-opacity", 0.55)
            .attr("stroke-width", (l) =>
              l.relation === "confirmed_threat_target" || l.verified ? 1.8 : 1.3
            );
          setHovered(null);
        })
        .on("click", function (event: MouseEvent, d) {
          event.stopPropagation();
          onSelectNodeRef.current?.({
            id: d.id,
            entityId: d.entityId,
            type: d.type,
            label: d.label,
            status: d.status,
            meta: d.meta,
          });
        })
        .on("keydown", function (event: KeyboardEvent, d) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectNodeRef.current?.({
              id: d.id,
              entityId: d.entityId,
              type: d.type,
              label: d.label,
              status: d.status,
              meta: d.meta,
            });
          }
        });

      return () => {
        simulation.stop();
      };
    }, [nodes, links, dimensions, degreeMap, selectedNodeId, prefersReducedMotion]);

    return (
      <div
        ref={containerRef}
        className={cn(
          "relative w-full overflow-hidden rounded-2xl border border-[#19283C] bg-[#080D18] bg-grid-pattern select-none",
          className
        )}
        style={{ height: dimensions.height }}
      >
        <svg
          ref={svgRef}
          width={dimensions.width}
          height={dimensions.height}
          viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
          className="block h-full w-full touch-none"
          role="img"
          aria-label="OfferTrust interactive trust network force-directed graph"
        />

        {/* Hover Tooltip */}
        {hovered && (
          <div
            role="status"
            style={{ left: hovered.x, top: hovered.y }}
            className="pointer-events-none absolute z-20 w-56 rounded-xl border border-[#19283C] bg-[#101B2D]/95 p-3 shadow-[0_12px_32px_rgba(3,6,14,0.85)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: ENTITY_COLORS[hovered.node.type] }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: ENTITY_COLORS[hovered.node.type] }}
                />
                {ENTITY_LABELS[hovered.node.type]}
              </span>
              <span className="rounded bg-[#080D18] px-1.5 py-0.5 font-mono text-[10px] text-[#EAF0F8]/70">
                {hovered.node.status.replace(/_/g, " ")}
              </span>
            </div>
            <p className="mt-1.5 truncate text-xs font-semibold text-[#EAF0F8]">
              {hovered.node.label}
            </p>
            <p className="mt-1 text-[11px] text-[#EAF0F8]/55">
              Click to inspect properties & links
            </p>
          </div>
        )}
      </div>
    );
  }
);

NetworkGraph.displayName = "NetworkGraph";
