import "server-only";

import { notFound } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { loadMeasurementWorkspace } from "@/lib/measurement/manual-import-service";
import { loadProductConfirmationExperience } from "@/lib/product-brain/confirmation-service";
import type {
  ProductConfirmationExperience,
  ProductConfirmationRecord,
} from "@/lib/product-brain/confirmation-queue";
import type { EvidenceReference } from "./contracts";
import { loadOperatorBusiness } from "./overview-service";
import { businessSection, type SavedBusinessRecord } from "./business-sections";

export interface BusinessBriefView {
  readonly business: Awaited<ReturnType<typeof loadOperatorBusiness>>["business"];
  readonly role: Awaited<ReturnType<typeof loadOperatorBusiness>>["membership"]["role"];
  readonly product: ProductConfirmationExperience | null;
  readonly evidence: readonly EvidenceReference[];
  readonly cabinetRecords: readonly SavedBusinessRecord[];
  readonly unavailableReason?: string;
}

export interface ReviewInboxView {
  readonly business: Awaited<ReturnType<typeof loadOperatorBusiness>>["business"];
  readonly role: Awaited<ReturnType<typeof loadOperatorBusiness>>["membership"]["role"];
  readonly candidates: readonly ProductConfirmationRecord[];
  readonly draftDefinitions: readonly {
    readonly id: string;
    readonly title: string;
    readonly kind: "EVENT" | "METRIC";
    readonly detail: string;
  }[];
  readonly unavailableReason?: string;
}

export function plainValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") {
    const statement = (value as Record<string, unknown>).statement;
    if (typeof statement === "string") return statement;
    const values = Object.entries(value as Record<string, unknown>)
      .filter(
        ([, item]) =>
          typeof item === "string" || typeof item === "number" || typeof item === "boolean",
      )
      .slice(0, 3)
      .map(([key, item]) => `${key.replaceAll("_", " ")}: ${String(item)}`);
    return values.length ? values.join(". ") : "Structured record available in the source details.";
  }
  return "No statement was returned for this record.";
}

export function displayRecordTitle(
  record: Pick<ProductConfirmationRecord, "title" | "value">,
): string {
  const key = record.title.match(/^([A-Z][A-Z0-9_]+):/)?.[1];
  if (!key) return record.title;
  const readable = key.toLowerCase().replaceAll("_", " ");
  if (key === "PRODUCT_PRICE" && record.value && typeof record.value === "object") {
    const value = record.value as Record<string, unknown>;
    const amount = typeof value.amount_minor === "number" ? value.amount_minor / 100 : null;
    const currency = typeof value.currency === "string" ? value.currency : "";
    return amount === null
      ? "Product price needs review"
      : `Product price: ${currency} ${amount.toFixed(2)}`.trim();
  }
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

function recordedLimitation(value: unknown): string | undefined {
  if (
    value &&
    typeof value === "object" &&
    "limitation" in value &&
    typeof value.limitation === "string"
  )
    return value.limitation;
}
function publicSourceUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return;
  }
}
function recordKind(record: ProductConfirmationRecord): EvidenceReference["kind"] {
  if (record.kind === "FACT") return "Confirmed fact";
  if (record.kind === "UNKNOWN") return "Unknown";
  return "Assumption";
}

export function productEvidence(
  records: readonly ProductConfirmationRecord[],
): EvidenceReference[] {
  return records.map((record) => ({
    id: record.id,
    title: displayRecordTitle(record),
    kind: recordKind(record),
    excerpt: plainValue(record.value),
    source:
      record.source?.source_title && typeof record.source.source_title === "string"
        ? record.source.source_title
        : "Governed business evidence",
    sourceUrl: publicSourceUrl(record.source?.sourceUrl),
    recordedAt: record.reviewedAt ?? undefined,
    limitation: record.conflict
      ? "A related source conflicts with this record. Resolve the conflict before using it as a decision premise."
      : (recordedLimitation(record.value) ??
        (record.freshness
          ? `Freshness: ${record.freshness}.`
          : "Review the source context before relying on this record.")),
    technical: record.source,
  }));
}

export async function loadBusinessBrief(businessId: string): Promise<BusinessBriefView> {
  if (!z.string().uuid().safeParse(businessId).success) notFound();
  const { business, membership } = await loadOperatorBusiness(businessId);
  try {
    let product = await loadProductConfirmationExperience(businessId);
    const client = await createSupabaseServerClient();
    const [facts, hypotheses, unknowns, directives] = await Promise.all([
      client
        .from("business_facts")
        .select(
          "id, category, primary_evidence_id, source_versions(locator, version_label, retrieved_at, provenance, sources(title))",
        )
        .eq("business_id", businessId)
        .is("archived_at", null),
      client
        .from("business_hypotheses")
        .select(
          "id, hypothesis_type, rationale, verification_plan, source_versions(locator, version_label, retrieved_at, provenance, sources(title))",
        )
        .eq("business_id", businessId)
        .is("archived_at", null),
      client
        .from("business_unknowns")
        .select("id, category, why_it_matters, evidence_needed, updated_at")
        .eq("business_id", businessId)
        .is("archived_at", null),
      client
        .from("business_directives")
        .select("id, directive_type, statement, reviewed_at")
        .eq("business_id", businessId)
        .eq("active", true)
        .is("archived_at", null),
    ]);
    if (facts.error || hypotheses.error || unknowns.error || directives.error)
      throw new Error("Business sources could not load.");
    const promoted = new Set(facts.data.map((fact) => fact.primary_evidence_id));
    product = {
      ...product,
      factConfirmationQueue: product.factConfirmationQueue.filter(
        (candidate) => !promoted.has(candidate.promotionEvidenceId ?? null),
      ),
    };
    const lineage = new Map(
      [...facts.data, ...hypotheses.data].map((row) => [row.id, row.source_versions]),
    );
    const records = product.records ?? [
      ...product.whatIKnow,
      ...product.whatIInferred,
      ...product.whatIStillNeed,
      ...product.factConfirmationQueue,
    ];
    const evidence = productEvidence(records).map((record) => {
      const source = lineage.get(record.id);
      const provenance = source?.provenance;
      const originalLocator =
        provenance && typeof provenance === "object" && !Array.isArray(provenance)
          ? provenance.originalLocator
          : undefined;
      return source
        ? {
            ...record,
            source: source.sources?.title ?? record.source,
            sourceUrl: publicSourceUrl(originalLocator ?? source.locator),
            recordedAt: source.retrieved_at ?? record.recordedAt,
            technical: {
              ...record.technical,
              locator: source.locator,
              provenance: source.provenance,
              version: source.version_label,
            },
          }
        : record;
    });
    const cabinetRecords: SavedBusinessRecord[] = records
      .filter((record) => record.kind !== "EXTRACTION_CANDIDATE")
      .map((record) => {
        const fact = facts.data.find((row) => row.id === record.id);
        const hypothesis = hypotheses.data.find((row) => row.id === record.id);
        const unknown = unknowns.data.find((row) => row.id === record.id);
        return {
          id: record.id,
          title: displayRecordTitle(record),
          section: businessSection(
            fact?.category ?? hypothesis?.hypothesis_type ?? unknown?.category ?? "summary",
          ),
          kind:
            record.kind === "FACT" ? "fact" : record.kind === "UNKNOWN" ? "unknown" : "hypothesis",
          statement:
            record.kind === "UNKNOWN"
              ? (unknown?.why_it_matters ?? "Evidence is needed to resolve this question.")
              : plainValue(record.value),
          detail: recordedLimitation(record.value) ?? hypothesis?.rationale ?? undefined,
          nextEvidence: unknown?.evidence_needed ?? hypothesis?.verification_plan ?? undefined,
        };
      });
    for (const directive of directives.data) {
      cabinetRecords.push({
        id: directive.id,
        section: directive.directive_type === "PREFERENCE" ? "brand" : "goals",
        title: directive.directive_type
          .toLowerCase()
          .replaceAll("_", " ")
          .replace(/^./, (letter) => letter.toUpperCase()),
        statement: directive.statement,
        kind: "directive",
      });
      evidence.push({
        id: directive.id,
        title: "Saved business instruction",
        kind: "Source",
        excerpt: directive.statement,
        source: "Owner's saved business instructions",
        recordedAt: directive.reviewed_at,
        limitation:
          "An instruction sets a boundary or preference. It is not a measured business result.",
      });
    }
    return { business, role: membership.role, product, evidence, cabinetRecords };
  } catch {
    return {
      business,
      role: membership.role,
      product: null,
      evidence: [],
      cabinetRecords: [],
      unavailableReason:
        "Business evidence is unavailable. Refresh before reviewing or promoting a record.",
    };
  }
}

export async function loadReviewInbox(businessId: string): Promise<ReviewInboxView> {
  if (!z.string().uuid().safeParse(businessId).success) notFound();
  const { business, membership } = await loadOperatorBusiness(businessId);
  const [productResult, measurementResult] = await Promise.allSettled([
    loadProductConfirmationExperience(businessId),
    loadMeasurementWorkspace(businessId),
  ]);
  const product = productResult.status === "fulfilled" ? productResult.value : null;
  const measurement = measurementResult.status === "fulfilled" ? measurementResult.value : null;
  const draftDefinitions = measurement
    ? [
        ...measurement.eventDefinitions
          .filter((item) => item.status !== "APPROVED")
          .map((item) => ({
            id: item.id,
            title: item.key.replaceAll("_", " "),
            kind: "EVENT" as const,
            detail: `Version ${item.version} · ${item.status.toLowerCase().replaceAll("_", " ")}`,
          })),
        ...measurement.metricDefinitions
          .filter((item) => item.status !== "APPROVED")
          .map((item) => ({
            id: item.id,
            title: item.key.replaceAll("_", " "),
            kind: "METRIC" as const,
            detail: `Version ${item.version} · ${item.status.toLowerCase().replaceAll("_", " ")}`,
          })),
      ]
    : [];
  return {
    business,
    role: membership.role,
    candidates: product?.reviewQueue ?? [],
    draftDefinitions,
    ...(product || measurement
      ? {}
      : { unavailableReason: "Review sources are unavailable. Refresh before taking action." }),
  };
}

export async function currentReviewCandidate(businessId: string, candidateId: string) {
  const view = await loadBusinessBrief(businessId);
  if (!view.product) throw new Error("Business evidence is unavailable. Refresh and try again.");
  return (
    (view.product.records ?? view.product.whatIInferred).find(
      (candidate) => candidate.id === candidateId && candidate.reviewStatus === "PENDING_REVIEW",
    ) ?? null
  );
}
