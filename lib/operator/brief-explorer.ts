import type { BusinessBriefView } from "./business-service";
import type { ProductConfirmationRecord } from "../product-brain/confirmation-queue";

export const briefViews = [
  ["all", "All records"],
  ["confirmed", "Confirmed facts"],
  ["assumptions", "Assumptions"],
  ["unknowns", "Unknowns"],
  ["review", "Needs review"],
  ["conflicts", "Conflicts"],
  ["ready", "Ready to confirm"],
] as const;
export type BriefView = (typeof briefViews)[number][0];
export function briefView(value: string | null): BriefView {
  return briefViews.find(([key]) => key === value)?.[0] ?? "all";
}
export function readableLabel(value: string): string {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export function recordTitle(record: Pick<ProductConfirmationRecord, "title" | "value">) {
  const key = record.title.match(/^([A-Z][A-Z0-9_]+):/)?.[1];
  return key ? readableLabel(key) : record.title;
}
export function valueText(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(valueText).join(" · ");
  if (typeof value === "object")
    return Object.entries(value)
      .map(([key, item]) => `${readableLabel(key)}: ${valueText(item)}`)
      .join(" · ");
  return String(value);
}
export interface BriefRecord {
  id: string;
  title: string;
  value: unknown;
  kind: ProductConfirmationRecord["kind"] | "DIRECTIVE";
  state: string;
  conflict: boolean;
  needsReview: boolean;
  ready: boolean;
  product?: ProductConfirmationRecord;
  detail?: string;
  nextEvidence?: string;
}
export function buildBriefRecords(model: BusinessBriefView): BriefRecord[] {
  if (!model.product) return [];
  const product = model.product;
  const all = product.records ?? [
    ...product.whatIKnow,
    ...product.whatIInferred,
    ...product.whatIStillNeed,
    ...product.reviewQueue,
    ...product.factConfirmationQueue,
  ];
  const readyIds = new Set(
    product.factConfirmationQueue
      .filter((record) => record.promotionAllowed !== false)
      .map((record) => record.id),
  );
  const records = new Map<string, BriefRecord>();
  for (const record of all) {
    const saved = model.cabinetRecords.find((item) => item.id === record.id);
    const ready = readyIds.has(record.id);
    const needsReview = record.reviewStatus === "PENDING_REVIEW";
    records.set(record.id, {
      id: record.id,
      title: recordTitle(record),
      value: record.value ?? saved?.statement,
      kind: record.kind,
      conflict: Boolean(record.conflict || records.get(record.id)?.conflict),
      needsReview,
      ready,
      product: record,
      detail: saved?.detail,
      nextEvidence: saved?.nextEvidence,
      state:
        record.kind === "FACT"
          ? "Confirmed fact"
          : record.kind === "UNKNOWN"
            ? "Unknown"
            : record.kind === "HYPOTHESIS"
              ? "Assumption"
              : ready
                ? "Ready to confirm"
                : needsReview
                  ? "Needs review"
                  : "Reviewed candidate",
    });
  }
  for (const record of model.cabinetRecords.filter((item) => item.kind === "directive")) {
    records.set(record.id, {
      id: record.id,
      title: record.title,
      value: record.statement,
      kind: "DIRECTIVE",
      state: "Instruction",
      conflict: false,
      needsReview: false,
      ready: false,
    });
  }
  return [...records.values()];
}
export function inBriefView(record: BriefRecord, view: BriefView) {
  switch (view) {
    case "confirmed":
      return record.kind === "FACT";
    case "assumptions":
      return record.kind === "HYPOTHESIS" || record.kind === "EXTRACTION_CANDIDATE";
    case "unknowns":
      return record.kind === "UNKNOWN";
    case "review":
      return record.needsReview;
    case "conflicts":
      return record.conflict;
    case "ready":
      return record.ready;
    default:
      return true;
  }
}
export function filterBriefRecords(
  records: readonly BriefRecord[],
  view: BriefView,
  search: string,
  filter: string,
  sort: string,
) {
  const needle = search.trim().toLocaleLowerCase();
  return records
    .filter(
      (record) =>
        inBriefView(record, view) &&
        (filter !== "conflicts" || record.conflict) &&
        (filter !== "ready" || record.ready) &&
        (!needle ||
          `${record.title} ${valueText(record.value)} ${record.detail ?? ""} ${record.nextEvidence ?? ""}`
            .toLocaleLowerCase()
            .includes(needle)),
    )
    .sort(
      (a, b) =>
        (sort === "state" ? a.state.localeCompare(b.state) : 0) ||
        (sort === "za" ? b.title.localeCompare(a.title) : a.title.localeCompare(b.title)) ||
        a.id.localeCompare(b.id),
    );
}
