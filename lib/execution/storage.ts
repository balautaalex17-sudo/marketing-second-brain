"use client";
import { useSyncExternalStore, useMemo } from "react";
import { currentVersion, type Command, type ExecutionRecord } from "./contracts";
import { demoActor, demoRecords, pricingId, interviewId } from "./demo";
import { applyCommand } from "./workflow";
import { parseExecutionRecord } from "./validation";

export const executionStorageKey = "operator-desk:fieldwork:execution:v1";
const eventName = "operator-execution-changed";
const initial = JSON.stringify(demoRecords());
function snapshot() {
  try {
    return window.localStorage.getItem(executionStorageKey) ?? initial;
  } catch {
    return initial;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(eventName, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(eventName, notify);
  };
}
function decode(raw: string): ExecutionRecord[] {
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values)) throw new Error("Invalid saved execution data.");
  return values.map((value) => {
    const record = parseExecutionRecord(value);
    if (record.mode !== "demo" || record.tenantId !== "demo" || record.businessId !== "fieldwork")
      throw new Error("Invalid local execution scope.");
    return record;
  });
}
export function useDemoExecution() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => initial);
  return useMemo(() => {
    try {
      return { records: decode(raw), error: null };
    } catch {
      return {
        records: [] as ExecutionRecord[],
        error:
          "Saved execution data is invalid. It has been preserved; recover it before making changes.",
      };
    }
  }, [raw]);
}
export async function saveDemoCommand(
  id: string,
  revision: number,
  command: Command,
): Promise<ExecutionRecord> {
  // Browser locks prevent read-modify-write races across tabs in this local simulation.
  if (!navigator.locks)
    throw new Error(
      "This browser cannot safely coordinate local writes. Use a browser with Web Locks support.",
    );
  return navigator.locks.request(executionStorageKey, () => {
    const records = decode(snapshot());
    const previous = records.find((r) => r.id === id) ?? null;
    if ((previous?.revision ?? 0) !== revision)
      throw new Error("This record changed in another tab. Reload it before saving.");
    const next = applyCommand(
      previous,
      command,
      demoActor,
      id,
      crypto.randomUUID(),
      new Date().toISOString(),
    );
    const output = [...records.filter((r) => r.id !== id), next];
    try {
      window.localStorage.setItem(executionStorageKey, JSON.stringify(output));
    } catch {
      throw new Error("Browser storage is unavailable. Your change was not saved.");
    }
    window.dispatchEvent(new Event(eventName));
    return next;
  });
}
export async function importLegacyDrafts(): Promise<number> {
  const raw = window.localStorage.getItem("operator-desk:fieldwork:synthetic-drafts:v1");
  if (!raw) return 0;
  const drafts: unknown = JSON.parse(raw);
  if (!Array.isArray(drafts))
    throw new Error("Earlier drafts are not readable; their original data is preserved.");
  let count = 0;
  for (const draft of drafts) {
    if (
      !draft ||
      typeof draft.note !== "string" ||
      !["pricing-clarity", "customer-interviews"].includes(draft.id)
    )
      continue;
    const id = draft.id === "pricing-clarity" ? pricingId : interviewId;
    const record = decode(snapshot()).find((r) => r.id === id);
    if (
      !record ||
      record.versions.some((v) => v.plan.hypothesis === draft.note) ||
      record.attempts.length
    )
      continue;
    await saveDemoCommand(id, record.revision, {
      type: "edit",
      plan: {
        ...currentVersion(record).plan,
        hypothesis: draft.note,
        unknowns: "Imported prior browser draft; requires a new review.",
      },
    });
    count += 1;
  }
  return count;
}
