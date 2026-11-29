import { requireAuth } from "@/lib/api/helpers";
import { apiSuccess, handleApiError } from "@/lib/api/response";

export interface TrustNode {
  id: string;
  entityId: string;
  type: "company" | "recruiter" | "document" | "verification" | "report";
  label: string;
  status: string;
  meta?: Record<string, unknown>;
}

export interface TrustLink {
  id: string;
  source: string;
  target: string;
  relation: string;
  verified: boolean;
}

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (!authResult.ok) return authResult.response;

    const { db } = authResult.ctx;

    const nodes: TrustNode[] = [];
    const links: TrustLink[] = [];

    const orgByName = new Map<string, string>();
    const orgNodeIdByOrgId = new Map<string, string>();

    for (const org of db.organizations) {
      const nodeId = `org:${org.id}`;
      orgNodeIdByOrgId.set(org.id, nodeId);
      orgByName.set(org.name.toLowerCase(), nodeId);

      nodes.push({
        id: nodeId,
        entityId: org.id,
        type: "company",
        label: org.name,
        status: org.verificationStatus,
        meta: {
          domain: org.officialDomains[0] ?? null,
          officialDomains: org.officialDomains,
          industry: org.industry,
        },
      });
    }

    const recruiterNodeByEmail = new Map<string, string>();
    for (const rec of db.recruiters) {
      const nodeId = `rec:${rec.id}`;
      recruiterNodeByEmail.set(rec.email.toLowerCase(), nodeId);

      nodes.push({
        id: nodeId,
        entityId: rec.id,
        type: "recruiter",
        label: rec.name,
        status: rec.isAuthorized ? "authorized" : "unverified",
        meta: {
          title: rec.title,
          emailDomain: rec.email.split("@")[1] ?? null,
        },
      });

      if (rec.organizationId) {
        const targetOrgNode = orgNodeIdByOrgId.get(rec.organizationId);
        if (targetOrgNode) {
          links.push({
            id: `link-${nodeId}-${targetOrgNode}`,
            source: nodeId,
            target: targetOrgNode,
            relation: rec.isAuthorized
              ? "authorized_recruiter"
              : "unverified_recruiter",
            verified: rec.isAuthorized,
          });
        }
      }
    }

    const reportByDocId = new Map(
      db.verificationReports.map((r) => [r.documentId, r])
    );
    const analysisByDocId = new Map(
      db.documentAnalysis.map((a) => [a.documentId, a])
    );

    for (const doc of db.documents) {
      const report = reportByDocId.get(doc.id);
      const analysis = analysisByDocId.get(doc.id);
      const docNodeId = `doc:${doc.id}`;

      nodes.push({
        id: docNodeId,
        entityId: doc.id,
        type: "document",
        label: doc.jobTitle || doc.fileName,
        status: report?.status ?? doc.status,
        meta: {
          fileName: doc.fileName,
          companyName:
            analysis?.extractedCompanyName ?? doc.companyName ?? null,
          riskLevel: analysis?.riskLevel ?? null,
        },
      });

      const matchedOrgId = analysis?.domainAnalysis?.matchedOrganizationId;
      const orgNodeByMatch = matchedOrgId
        ? orgNodeIdByOrgId.get(matchedOrgId)
        : undefined;
      const orgNodeByName = doc.companyName
        ? orgByName.get(doc.companyName.toLowerCase())
        : undefined;

      const targetOrgNode = orgNodeByMatch ?? orgNodeByName;
      if (targetOrgNode) {
        links.push({
          id: `link-${docNodeId}-${targetOrgNode}`,
          source: docNodeId,
          target: targetOrgNode,
          relation: "offer_issued_by",
          verified: report?.status === "verified",
        });
      }

      const recEmail = (
        analysis?.extractedRecruiterEmail ?? doc.recruiterEmail
      )?.toLowerCase();
      if (recEmail && recruiterNodeByEmail.has(recEmail)) {
        const recNodeId = recruiterNodeByEmail.get(recEmail)!;
        links.push({
          id: `link-${recNodeId}-${docNodeId}`,
          source: recNodeId,
          target: docNodeId,
          relation: "recruiter_sent_offer",
          verified: Boolean(report?.recruiterVerified),
        });
      }

      if (report) {
        const verifNodeId = `verif:${report.id}`;
        nodes.push({
          id: verifNodeId,
          entityId: report.id,
          type: "verification",
          label: report.reportCode,
          status: report.status,
          meta: {
            summary: report.summary,
            companyVerified: report.companyVerified,
            recruiterVerified: report.recruiterVerified,
            domainVerified: report.domainVerified,
          },
        });
        links.push({
          id: `link-${docNodeId}-${verifNodeId}`,
          source: docNodeId,
          target: verifNodeId,
          relation: "verified_by_report",
          verified: report.status === "verified",
        });
      }
    }

    // Confirmed / non-accusing fraud signal nodes (reporter identity never exposed)
    const confirmedReports = db.fraudReports.filter(
      (fr) => fr.status === "evidence_confirmed" || fr.status === "resolved"
    );

    for (const fr of confirmedReports) {
      const nodeId = `report:${fr.id}`;
      const typeLabel = fr.reportType.replace(/_/g, " ");
      nodes.push({
        id: nodeId,
        entityId: fr.id,
        type: "report",
        label: fr.emailDomain
          ? `${typeLabel}: ${fr.emailDomain}`
          : `Confirmed ${typeLabel}`,
        status: fr.status,
        meta: {
          reportType: fr.reportType,
          emailDomain: fr.emailDomain,
        },
      });

      if (fr.companyName) {
        const targetOrgNode = orgByName.get(fr.companyName.toLowerCase());
        if (targetOrgNode) {
          links.push({
            id: `link-${nodeId}-${targetOrgNode}`,
            source: nodeId,
            target: targetOrgNode,
            relation: "confirmed_threat_target",
            verified: false,
          });
        }
      }
    }

    return apiSuccess({
      nodes,
      links,
      summary: {
        organizations: db.organizations.length,
        recruiters: db.recruiters.length,
        documents: db.documents.length,
        verifications: db.verificationReports.length,
        confirmedThreats: confirmedReports.length,
        totalNodes: nodes.length,
        totalLinks: links.length,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
