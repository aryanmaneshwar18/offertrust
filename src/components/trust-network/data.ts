import type { BadgeVariant } from "@/components/ui";
import type {
  TrustEntityType,
  TrustGraphLink,
  TrustGraphNode,
} from "./NetworkGraph";

interface ApiTrustNode {
  id: string;
  entityId?: string;
  type: string;
  label: string;
  status: string;
  meta?: Record<string, unknown>;
}

interface ApiTrustLink {
  id: string;
  source: string;
  target: string;
  relation: string;
  verified?: boolean;
}

export interface TrustNetworkDataset {
  nodes: TrustGraphNode[];
  links: TrustGraphLink[];
  isSyntheticFallback: boolean;
}

export const ALL_ENTITY_TYPES: TrustEntityType[] = [
  "company",
  "recruiter",
  "document",
  "verification",
  "report",
];

export const SYNTHETIC_DEMO_NETWORK: {
  nodes: TrustGraphNode[];
  links: TrustGraphLink[];
} = {
  nodes: [
    {
      id: "org:demo-1",
      entityId: "demo-org-1",
      type: "company",
      label: "NovaTech Cloud Corp",
      status: "verified",
      meta: { domain: "novatech.io", industry: "Cloud Infrastructure" },
    },
    {
      id: "org:demo-2",
      entityId: "demo-org-2",
      type: "company",
      label: "Northstar Fintech",
      status: "pending",
      meta: { domain: "northstarfin.com", industry: "Financial Technology" },
    },
    {
      id: "rec:demo-1",
      entityId: "demo-rec-1",
      type: "recruiter",
      label: "Elena Rostova",
      status: "authorized",
      meta: { title: "Lead Technical Recruiter", emailDomain: "novatech.io" },
    },
    {
      id: "rec:demo-2",
      entityId: "demo-rec-2",
      type: "recruiter",
      label: "Marcus Vance",
      status: "unverified",
      meta: { title: "Talent Partner", emailDomain: "novatech-careers.co" },
    },
    {
      id: "doc:demo-1",
      entityId: "demo-doc-1",
      type: "document",
      label: "Senior Systems Engineer Offer",
      status: "verified",
      meta: {
        reportCode: "OT-VER-9041",
        companyName: "NovaTech Cloud Corp",
        riskLevel: "low",
      },
    },
    {
      id: "doc:demo-2",
      entityId: "demo-doc-2",
      type: "document",
      label: "Remote Security Analyst Offer",
      status: "suspicious",
      meta: {
        reportCode: "OT-VER-9088",
        companyName: "NovaTech Cloud Corp",
        riskLevel: "high",
      },
    },
    {
      id: "ver:demo-1",
      entityId: "demo-ver-1",
      type: "verification",
      label: "Verification OT-VER-9041",
      status: "verified",
      meta: { riskLevel: "low", domainMatched: true, sha256Verified: true },
    },
    {
      id: "ver:demo-2",
      entityId: "demo-ver-2",
      type: "verification",
      label: "Verification OT-VER-9088",
      status: "suspicious",
      meta: { riskLevel: "high", domainMatched: false, tamperingDetected: true },
    },
    {
      id: "threat:demo-1",
      entityId: "demo-threat-1",
      type: "report",
      label: "suspicious domain: novatech-careers.co",
      status: "evidence_confirmed",
      meta: {
        reportType: "suspicious_domain",
        emailDomain: "novatech-careers.co",
      },
    },
  ],
  links: [
    {
      id: "l-1",
      source: "rec:demo-1",
      target: "org:demo-1",
      relation: "authorized_recruiter",
      verified: true,
    },
    {
      id: "l-2",
      source: "rec:demo-2",
      target: "org:demo-1",
      relation: "unverified_recruiter",
      verified: false,
    },
    {
      id: "l-3",
      source: "doc:demo-1",
      target: "org:demo-1",
      relation: "offer_issued_by",
      verified: true,
    },
    {
      id: "l-4",
      source: "rec:demo-1",
      target: "doc:demo-1",
      relation: "recruiter_sent_offer",
      verified: true,
    },
    {
      id: "l-5",
      source: "doc:demo-1",
      target: "ver:demo-1",
      relation: "verification_report",
      verified: true,
    },
    {
      id: "l-6",
      source: "doc:demo-2",
      target: "org:demo-1",
      relation: "offer_issued_by",
      verified: false,
    },
    {
      id: "l-7",
      source: "rec:demo-2",
      target: "doc:demo-2",
      relation: "recruiter_sent_offer",
      verified: false,
    },
    {
      id: "l-8",
      source: "doc:demo-2",
      target: "ver:demo-2",
      relation: "verification_report",
      verified: false,
    },
    {
      id: "l-9",
      source: "threat:demo-1",
      target: "org:demo-1",
      relation: "confirmed_threat_target",
      verified: false,
    },
    {
      id: "l-10",
      source: "threat:demo-1",
      target: "org:demo-2",
      relation: "confirmed_threat_target",
      verified: false,
    },
  ],
};

function mapEntityType(rawType: string): TrustEntityType {
  switch (rawType) {
    case "organization":
    case "company":
      return "company";
    case "recruiter":
      return "recruiter";
    case "document":
      return "document";
    case "verification":
      return "verification";
    case "threat_signal":
    case "report":
    default:
      return "report";
  }
}

export function normalizeTrustNetworkPayload(
  rawNodes: ApiTrustNode[],
  rawLinks: ApiTrustLink[]
): TrustNetworkDataset {
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) {
    return {
      nodes: SYNTHETIC_DEMO_NETWORK.nodes,
      links: SYNTHETIC_DEMO_NETWORK.links,
      isSyntheticFallback: true,
    };
  }

  const nodes: TrustGraphNode[] = [];
  const links: TrustGraphLink[] = rawLinks.map((l) => ({
    id: l.id,
    source: l.source,
    target: l.target,
    relation: l.relation,
    verified: Boolean(l.verified),
  }));

  const existingIds = new Set<string>();

  for (const node of rawNodes) {
    const mappedType = mapEntityType(node.type);
    const mappedNode: TrustGraphNode = {
      id: node.id,
      entityId: node.entityId,
      type: mappedType,
      label: node.label,
      status: node.status,
      meta: node.meta,
    };
    nodes.push(mappedNode);
    existingIds.add(mappedNode.id);

    // Derive verification nodes from document nodes that carry a verification reportCode
    if (mappedType === "document" && node.meta?.reportCode) {
      const reportCode = String(node.meta.reportCode);
      const verId = `ver:${node.entityId ?? node.id}`;
      if (!existingIds.has(verId)) {
        existingIds.add(verId);
        nodes.push({
          id: verId,
          entityId: node.entityId,
          type: "verification",
          label: `Report ${reportCode}`,
          status: node.status,
          meta: {
            reportCode,
            documentLabel: node.label,
            companyName: node.meta.companyName ?? null,
            riskLevel: node.meta.riskLevel ?? null,
          },
        });
        links.push({
          id: `link-${node.id}-${verId}`,
          source: node.id,
          target: verId,
          relation: "verification_report",
          verified: node.status === "verified",
        });
      }
    }
  }

  return {
    nodes,
    links,
    isSyntheticFallback: false,
  };
}

export async function fetchTrustNetworkDataset(): Promise<TrustNetworkDataset> {
  const res = await fetch("/api/trust-network");
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(
      json?.error?.message ?? "Failed to load trust network graph."
    );
  }
  const rawNodes = (json.data?.nodes ?? []) as ApiTrustNode[];
  const rawLinks = (json.data?.links ?? []) as ApiTrustLink[];
  return normalizeTrustNetworkPayload(rawNodes, rawLinks);
}

export function getTrustStatusBadge(status: string): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case "verified":
    case "authorized":
    case "approved":
      return { label: status.replace(/_/g, " "), variant: "verified" };
    case "pending":
    case "needs_review":
    case "pending_review":
    case "incomplete":
    case "in_review":
      return { label: status.replace(/_/g, " "), variant: "pending" };
    case "suspicious":
    case "revoked":
    case "expired":
    case "evidence_confirmed":
    case "rejected":
      return { label: status.replace(/_/g, " "), variant: "suspicious" };
    case "analyzed":
    case "resolved":
      return { label: status.replace(/_/g, " "), variant: "active" };
    default:
      return { label: status.replace(/_/g, " "), variant: "neutral" };
  }
}

export function formatRelationLabel(relation: string): string {
  return relation
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
