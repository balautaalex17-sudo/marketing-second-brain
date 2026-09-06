import "server-only";

import { notFound } from "next/navigation";
import { z } from "zod";

import { loadMeasurementWorkspace } from "@/lib/measurement/manual-import-service";
import { loadProductConfirmationExperience } from "@/lib/product-brain/confirmation-service";
import type {
  ProductConfirmationExperience,
  ProductConfirmationRecord,
} from "@/lib/product-brain/confirmation-queue";
import type { EvidenceReference } from "./contracts";
import { loadOperatorBusiness } from "./overview-service";

export interface BusinessBriefView {
  readonly business: Awaited<ReturnType<typeof loadOperatorBusiness>>["business"];
  readonly role: Awaited<ReturnType<typeof loadOperatorBusiness>>["membership"]["role"];
  readonly product: ProductConfirmationExperience | null;
  readonly evidence: readonly EvidenceReference[];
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

function plainValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") {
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
    recordedAt: record.reviewedAt ?? undefined,
    limitation: record.conflict
      ? "A related source conflicts with this record. Resolve the conflict before using it as a decision premise."
      : record.freshness
        ? `Freshness: ${record.freshness}.`
        : "Review the source context before relying on this record.",
    technical: record.source,
  }));
}

export async function loadBusinessBrief(businessId: string): Promise<BusinessBriefView> {
  if (!z.string().uuid().safeParse(businessId).success) notFound();
  const { business, membership } = await loadOperatorBusiness(businessId);
  try {
    const product = await loadProductConfirmationExperience(businessId);
    const records = [
      ...product.whatIKnow,
      ...product.whatIInferred,
      ...product.whatIStillNeed,
      ...product.factConfirmationQueue,
    ];
    return { business, role: membership.role, product, evidence: productEvidence(records) };
  } catch {
    return {
      business,
      role: membership.role,
      product: null,
      evidence: [],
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
  return view.product.reviewQueue.find((candidate) => candidate.id === candidateId) ?? null;
}
