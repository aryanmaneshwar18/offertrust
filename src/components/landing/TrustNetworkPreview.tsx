"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import {
  ArrowRightIcon,
  GlobeIcon,
  NetworkIcon,
} from "@/components/layout/Icons";
import { cn } from "@/lib/utils";

type EntityKind = "company" | "recruiter" | "document" | "verification" | "report";

interface NetworkNode {
  id: string;
  label: string;
  kind: EntityKind;
  x: number;
  y: number;
  color: string;
  status: string;
  detail: string;
}

const PREVIEW_NODES: NetworkNode[] = [
  {
    id: "comp-1",
    label: "Helios Cloud Corp",
    kind: "company",
    x: 260,
    y: 160,
    color: "#32D583",
    status: "Verified Employer",
    detail: "Domain helioscloud.io verified via DNS TXT + authorized HR roster.",
  },
  {
    id: "rec-1",
    label: "Maya Lin (HR Lead)",
    kind: "recruiter",
    x: 135,
    y: 95,
    color: "#32D583",
    status: "Authorized Signatory",
    detail: "Active corporate recruiter bound to helioscloud.io DKIM key.",
  },
  {
    id: "doc-1",
    label: "Offer #OT-8841",
    kind: "document",
    x: 130,
    y: 235,
    color: "#18D5E5",
    status: "SHA-256 Fingerprinted",
    detail: "Senior Staff Engineer offer letter matched to authentic template.",
  },
  {
    id: "ver-1",
    label: "Verification 96/100",
    kind: "verification",
    x: 385,
    y: 95,
    color: "#32D583",
    status: "Low Risk • Passed",
    detail: "All 10 forensic pipeline stages passed with zero anomalies.",
  },
  {
    id: "rep-1",
    label: "Lookalike Domain Alert",
    kind: "report",
    x: 395,
    y: 238,
    color: "#F36B72",
    status: "Under Review",
    detail: "helios-careers[.]com flagged for advance-fee equipment check pattern.",
  },
  {
    id: "comp-2",
    label: "Northstar Fintech",
    kind: "company",
    x: 505,
    y: 162,
    color: "#F5B942",
    status: "Domain Claim Pending",
    detail: "Employer verification submitted; awaiting MX & corporate registry check.",
  },
];

const PREVIEW_EDGES: Array<{ from: string; to: string; dashed?: boolean }> = [
  { from: "comp-1", to: "rec-1" },
  { from: "comp-1", to: "doc-1" },
  { from: "comp-1", to: "ver-1" },
  { from: "rec-1", to: "doc-1" },
  { from: "doc-1", to: "ver-1" },
  { from: "comp-1", to: "rep-1", dashed: true },
  { from: "ver-1", to: "comp-2" },
  { from: "rep-1", to: "comp-2", dashed: true },
];

const KIND_LABELS: Record<EntityKind, string> = {
  company: "Company",
  recruiter: "Recruiter",
  document: "Document",
  verification: "Verification",
  report: "Fraud Report",
};

export function TrustNetworkPreview() {
  const [selectedNodeId, setSelectedNodeId] = useState<string>("comp-1");
  const selectedNode =
    PREVIEW_NODES.find((n) => n.id === selectedNodeId) ?? PREVIEW_NODES[0];

  return (
    <section
      aria-labelledby="trust-network-preview-heading"
      className="relative border-t border-[#19283C] bg-[#080D18] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left Description */}
          <div className="lg:col-span-5">
            <Badge variant="active" size="md" dot>
              Connected Trust Graph
            </Badge>
            <h2
              id="trust-network-preview-heading"
              className="mt-4 text-3xl font-bold tracking-tight text-[#EAF0F8] sm:text-4xl"
            >
              See how employers, recruiters, and evidence connect
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#EAF0F8]/70">
              Scams rarely happen in isolation. OfferTrust maps verified
              organizations, authorized recruiters, fingerprinted offer templates,
              and evidence-backed reports into one transparent intelligence graph.
            </p>

            {/* Selected Node Card */}
            <Card accent="cyan" padding="md" className="mt-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-[#18D5E5]">
                  {KIND_LABELS[selectedNode.kind]}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#080D18]/80 px-2.5 py-0.5 text-[11px] font-medium"
                  style={{ color: selectedNode.color }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: selectedNode.color }}
                  />
                  {selectedNode.status}
                </span>
              </div>
              <h3 className="mt-2 text-lg font-semibold text-[#EAF0F8]">
                {selectedNode.label}
              </h3>
              <p className="mt-1.5 text-sm text-[#EAF0F8]/70">
                {selectedNode.detail}
              </p>
            </Card>

            <div className="mt-7">
              <Link
                href="/trust-network"
                className="inline-flex h-11 items-center gap-2.5 rounded-xl border border-[#18D5E5]/50 bg-[#101B2D] px-5 text-sm font-semibold text-[#18D5E5] shadow-[0_0_20px_rgba(24,213,229,0.14)] transition-all hover:border-[#18D5E5] hover:bg-[#18D5E5]/10"
              >
                <GlobeIcon size={17} />
                <span>Explore Full Network</span>
                <ArrowRightIcon size={16} />
              </Link>
            </div>
          </div>

          {/* Right Interactive SVG Network Preview */}
          <div className="lg:col-span-7">
            <Card padding="sm" className="overflow-hidden border-[#19283C] bg-[#0B1220]">
              <div className="flex items-center justify-between border-b border-[#19283C] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <NetworkIcon size={15} className="text-[#18D5E5]" />
                  <span className="font-mono text-xs text-[#EAF0F8]/70">
                    Interactive Graph Preview — Click any node
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#32D583]">
                  6 ENTITIES • 8 LINKS
                </span>
              </div>

              <div className="relative bg-grid-pattern p-2 sm:p-4">
                <svg
                  viewBox="0 0 640 320"
                  className="h-auto w-full select-none"
                  role="img"
                  aria-label="Interactive trust network graph connecting companies, recruiters, documents, verifications, and fraud reports"
                >
                  {/* Edges */}
                  {PREVIEW_EDGES.map((edge) => {
                    const fromNode = PREVIEW_NODES.find((n) => n.id === edge.from);
                    const toNode = PREVIEW_NODES.find((n) => n.id === edge.to);
                    if (!fromNode || !toNode) return null;
                    const highlighted =
                      fromNode.id === selectedNode.id ||
                      toNode.id === selectedNode.id;

                    return (
                      <line
                        key={`${edge.from}-${edge.to}`}
                        x1={fromNode.x}
                        y1={fromNode.y}
                        x2={toNode.x}
                        y2={toNode.y}
                        stroke={
                          edge.dashed
                            ? "#F36B72"
                            : highlighted
                              ? "#18D5E5"
                              : "#334A6B"
                        }
                        strokeWidth={highlighted ? 2 : 1.25}
                        strokeOpacity={highlighted ? 0.85 : 0.45}
                        strokeDasharray={edge.dashed ? "5 5" : undefined}
                      />
                    );
                  })}

                  {/* Nodes */}
                  {PREVIEW_NODES.map((node) => {
                    const isSelected = node.id === selectedNode.id;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        onMouseEnter={() => setSelectedNodeId(node.id)}
                        className="cursor-pointer"
                        role="button"
                        tabIndex={0}
                        aria-label={`${KIND_LABELS[node.kind]}: ${node.label}`}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedNodeId(node.id);
                          }
                        }}
                      >
                        <circle
                          r={isSelected ? 26 : 19}
                          fill={node.color}
                          fillOpacity={isSelected ? 0.2 : 0.1}
                        />
                        <circle
                          r={13}
                          fill="#080D18"
                          stroke={node.color}
                          strokeWidth={isSelected ? 2.5 : 1.8}
                        />
                        <circle r={4.5} fill={node.color} />

                        <g transform="translate(0, 29)">
                          <rect
                            x={-68}
                            y={-9}
                            width={136}
                            height={18}
                            rx={6}
                            fill="#080D18"
                            fillOpacity={0.9}
                            stroke={isSelected ? node.color : "#19283C"}
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#EAF0F8"
                            fontSize={10}
                            fontFamily="var(--font-sans), sans-serif"
                            fontWeight={isSelected ? 600 : 500}
                          >
                            {node.label}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </svg>

                {/* Mini Legend */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-4 border-t border-[#19283C]/80 pt-3 text-[11px] text-[#EAF0F8]/65">
                  {(
                    [
                      ["Companies", "bg-[#32D583]"],
                      ["Recruiters", "bg-[#32D583]"],
                      ["Documents", "bg-[#18D5E5]"],
                      ["Verifications", "bg-[#F5B942]"],
                      ["Fraud Reports", "bg-[#F36B72]"],
                    ] as const
                  ).map(([label, dotClass]) => (
                    <span key={label} className={cn("inline-flex items-center gap-1.5")}>
                      <span className={cn("h-2 w-2 rounded-full", dotClass)} />
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
