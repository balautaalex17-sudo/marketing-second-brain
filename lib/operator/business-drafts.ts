"use client";
import { useMemo, useSyncExternalStore } from "react";
import { businessRecords, businessSections, type BusinessRecord } from "./business-catalog";
export type RecordDraft = { values: Record<string, string>; note: string; updatedAt: string };
type BusinessDrafts = { version: 1; records: BusinessRecord[]; edits: Record<string, RecordDraft> };
const key = "operator-desk:fieldwork:business-drafts:v1";
const event = "operator-business-drafts";
const empty: BusinessDrafts = { version: 1, records: [], edits: {} };
function snapshot() {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "unavailable";
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(event, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(event, callback);
  };
}
function parse(raw: string): { data: BusinessDrafts; error: string | null } {
  if (!raw) return { data: empty, error: null };
  if (raw === "unavailable")
    return { data: empty, error: "Browser storage is unavailable. Local drafts cannot be saved." };
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") throw Error();
    const v = value as BusinessDrafts;
    if (
      v.version !== 1 ||
      !Array.isArray(v.records) ||
      v.records.length > 100 ||
      !v.edits ||
      typeof v.edits !== "object" ||
      Array.isArray(v.edits)
    )
      throw Error();
    const ids = new Set(businessRecords.map((r) => r.id));
    for (const r of v.records) {
      if (
        !r ||
        typeof r.id !== "string" ||
        !r.id.startsWith("local-") ||
        ids.has(r.id) ||
        !r.local ||
        !businessSections.some((s) => s.id === r.section) ||
        typeof r.title !== "string" ||
        r.title.length > 120 ||
        typeof r.description !== "string" ||
        r.description.length > 500 ||
        !Array.isArray(r.fields) ||
        r.fields.length > 30 ||
        !Array.isArray(r.related) ||
        r.related.some((id) => typeof id !== "string")
      )
        throw Error();
      ids.add(r.id);
      const fieldIds = new Set<string>();
      for (const f of r.fields) {
        if (
          !f ||
          typeof f.id !== "string" ||
          !/^[-a-zA-Z0-9]+$/.test(f.id) ||
          fieldIds.has(f.id) ||
          typeof f.label !== "string" ||
          f.label.length > 120 ||
          f.value !== undefined ||
          f.source !== undefined
        )
          throw Error();
        fieldIds.add(f.id);
      }
    }
    for (const [id, draft] of Object.entries(v.edits)) {
      const record = [...businessRecords, ...v.records].find((r) => r.id === id);
      if (
        !record ||
        !draft ||
        typeof draft.note !== "string" ||
        draft.note.length > 2000 ||
        typeof draft.updatedAt !== "string" ||
        Number.isNaN(Date.parse(draft.updatedAt)) ||
        !draft.values ||
        typeof draft.values !== "object" ||
        Array.isArray(draft.values)
      )
        throw Error();
      for (const [field, value] of Object.entries(draft.values))
        if (
          !record.fields.some((f) => f.id === field) ||
          typeof value !== "string" ||
          value.length > 2000
        )
          throw Error();
    }
    return { data: v, error: null };
  } catch {
    return {
      data: empty,
      error: "Saved business drafts could not be read. Clear the unreadable drafts to start again.",
    };
  }
}
export function useBusinessDrafts() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  return useMemo(() => parse(raw), [raw]);
}
export function saveBusinessDraft(record: BusinessRecord, draft: RecordDraft) {
  const current = parse(snapshot());
  if (current.error) throw Error(current.error);
  const records = record.local
    ? current.data.records.some((r) => r.id === record.id)
      ? current.data.records.map((r) => (r.id === record.id ? record : r))
      : [...current.data.records, record]
    : current.data.records;
  const data: BusinessDrafts = {
    version: 1,
    records,
    edits: { ...current.data.edits, [record.id]: draft },
  };
  const raw = JSON.stringify(data);
  if (parse(raw).error) throw Error("This draft is not valid. Check the fields and try again.");
  try {
    localStorage.setItem(key, raw);
    window.dispatchEvent(new Event(event));
  } catch {
    throw Error("Your browser could not save the draft. Your changes are still in this form.");
  }
}
export function clearBusinessDrafts() {
  localStorage.removeItem(key);
  window.dispatchEvent(new Event(event));
}
