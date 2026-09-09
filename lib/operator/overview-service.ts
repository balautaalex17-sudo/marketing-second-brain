import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireTenantContext } from "@/lib/auth/require-user";
import { loadBusinessMembershipContext } from "@/lib/product-brain/business-membership-service";
import { loadProductConfirmationExperience } from "@/lib/product-brain/confirmation-service";
import { loadMeasurementWorkspace } from "@/lib/measurement/manual-import-service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BusinessOverviewVM, EvidenceReference } from "./contracts";
import { formatDate, humanize } from "./contracts";

export async function loadOperatorBusiness(businessId: string) {
  if (!z.string().uuid().safeParse(businessId).success) notFound();
  const tenant = await requireTenantContext();
  const client = await createSupabaseServerClient();
  const { data: business, error } = await client
    .from("businesses")
    .select("id, name, description, industry, website_url, archived_at")
    .eq("id", businessId)
    .eq("tenant_id", tenant.tenantId)
    .maybeSingle();
  if (error) throw new Error("Business details could not load. Refresh to try again.");
  if (!business) notFound();
  const membership = await loadBusinessMembershipContext(businessId);
  return { business, membership, tenant };
}

export async function loadBusinessOverview(businessId: string): Promise<BusinessOverviewVM> {
  const { business, membership } = await loadOperatorBusiness(businessId);
  const base = `/app/businesses/${businessId}`;
  const [productResult, dataResult] = await Promise.allSettled([
    loadProductConfirmationExperience(businessId),
    loadMeasurementWorkspace(businessId),
  ]);
  const product = productResult.status === "fulfilled" ? productResult.value : null;
  const data = dataResult.status === "fulfilled" ? dataResult.value : null;
  const limitations = [
    "Live campaign execution and spending are disabled.",
    "Metrics are shown only when their definition and period are available.",
  ];
  if (!product)
    limitations.push(
      "Business evidence could not load. Refresh the Business view before reviewing a decision.",
    );
  if (!data)
    limitations.push("Measurement could not load. Data quality and freshness are unknown.");
  const evidence: EvidenceReference[] = (product?.whatIKnow ?? []).map((record) => ({
    id: record.id,
    title: record.title,
    kind: "Confirmed fact",
    excerpt:
      typeof record.value === "string" ? record.value : JSON.stringify(record.value, null, 2),
    source: "Governed business evidence",
    recordedAt: record.reviewedAt ?? undefined,
    limitation: "A confirmed business fact does not establish marketing effectiveness.",
    technical: record.source,
  }));
  const reviewItems: BusinessOverviewVM["reviewItems"] = (product?.reviewQueue ?? []).map(
    (record) => ({
      id: record.id,
      title: record.title.includes(": {")
        ? `Review ${humanize(record.title.split(":")[0] ?? "business detail").toLowerCase()}`
        : record.title,
      detail: record.conflict
        ? "Sources disagree. Review the current statement and its source together."
        : record.blocking
          ? "This unknown blocks a decision. Review what evidence is needed."
          : "Review the source before accepting this candidate.",
      href: `${base}/brief?candidate=${record.id}`,
      tone: record.conflict ? "warning" : "info",
      status: record.conflict ? "Conflicting evidence" : "Business review",
    }),
  );
  const quality = data?.qualityAssessments[0];
  if (!data?.snapshots.length)
    reviewItems.push({
      id: "measurement",
      title: "Establish a reliable measurement baseline",
      detail: "Import records, review validation, and create a dated snapshot.",
      href: `${base}/measurement`,
      tone: "warning",
      status: "Data needed",
    });
  const next = reviewItems[0];
  return {
    business,
    role: membership.role,
    generatedAt: new Date().toISOString(),
    integration: "INTEGRATED",
    synthetic: false,
    brief:
      business.description ??
      "This business needs a brief. Record the product, audience, offer and constraints before evaluating growth.",
    nextAction: next
      ? {
          label: next.id === "measurement" ? "Inspect data" : "Review business",
          href: next.href,
          reason: next.title,
        }
      : {
          label: "Inspect diagnosis",
          href: `${base}/diagnosis`,
          reason: "Review what the current evidence can support",
        },
    facts: product?.whatIKnow.length ?? null,
    assumptions: product?.whatIInferred.length ?? null,
    unknowns: product?.whatIStillNeed.length ?? null,
    reviewItems,
    evidence,
    metrics: [
      {
        label: "Revenue after refunds",
        value: null,
        detail: "No validated metric aggregate available.",
      },
      {
        label: "Contribution profit",
        value: null,
        detail: "Revenue and complete costs are required.",
      },
      {
        label: "Measurement period",
        value: data?.snapshots[0] ? formatDate(data.snapshots[0].windowTo) : null,
        detail: data?.snapshots[0]
          ? `Snapshot ${data.snapshots[0].revision} · through ${formatDate(data.snapshots[0].windowTo)}`
          : "Create a snapshot to establish the period.",
      },
    ],
    dataStatus: quality ? humanize(quality.status) : data ? "Not assessed" : "Unavailable",
    dataDetail: quality
      ? `${quality.blockers.length} reported blockers. Assessment ${formatDate(quality.evaluatedAt)}; review affected analyses in Data.`
      : "A connection or import alone does not establish healthy data.",
    changes: (data?.recentImports ?? []).slice(0, 4).map((run) => ({
      id: run.id,
      title: `${run.format} import · ${humanize(run.status)}`,
      detail: `${formatDate(run.createdAt)} · ${run.acceptedCount} accepted, ${run.rejectedCount} rejected`,
      href: `${base}/measurement?import=${run.id}`,
    })),
    limitations,
  };
}
