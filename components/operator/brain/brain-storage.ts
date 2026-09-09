"use client";
import { useMemo, useSyncExternalStore } from "react";
const key = "operator-desk:fieldwork:brain-notes:v1";
function snapshot() {
  try {
    return JSON.stringify([
      localStorage.getItem(key),
      localStorage.getItem("operator-desk:fieldwork:synthetic-drafts:v1"),
    ]);
  } catch {
    return "unavailable";
  }
}
function subscribe(callback: () => void) {
  const names = ["storage", "operator-brain-notes", "operator-drafts"];
  for (const name of names) window.addEventListener(name, callback);
  return () => {
    for (const name of names) window.removeEventListener(name, callback);
  };
}
export type BrainNote = { note: string; reviewed: boolean; updatedAt: string };
export function useBrainStorage() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  return useMemo(() => {
    let notes: Record<string, BrainNote> = {};
    let studies: { id: string; note: string; savedAt: string }[] = [];
    if (raw === "unavailable")
      return {
        notes,
        studies,
        error: "Browser storage is unavailable. Review notes cannot be saved.",
      };
    try {
      const [noteRaw, studyRaw] = raw ? JSON.parse(raw) : [null, null];
      const parsed = JSON.parse(noteRaw || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error();
      notes = Object.fromEntries(
        Object.entries(parsed).filter((entry): entry is [string, BrainNote] => {
          const n = entry[1] as BrainNote;
          return (
            !!n &&
            typeof n.note === "string" &&
            n.note.length <= 4000 &&
            typeof n.reviewed === "boolean" &&
            typeof n.updatedAt === "string" &&
            Number.isFinite(Date.parse(n.updatedAt))
          );
        }),
      );
      const drafts: unknown = JSON.parse(studyRaw || "[]");
      if (Array.isArray(drafts))
        studies = drafts.filter(
          (s) =>
            s &&
            typeof s.id === "string" &&
            typeof s.note === "string" &&
            s.note.length <= 6000 &&
            s.reviewValid === true &&
            typeof s.savedAt === "string" &&
            Number.isFinite(Date.parse(s.savedAt)),
        );
      return { notes, studies, error: null };
    } catch {
      return {
        notes,
        studies,
        error: "Some local review notes or experiment drafts could not be read.",
      };
    }
  }, [raw]);
}
export function saveBrainNote(id: string, value: BrainNote) {
  const raw = localStorage.getItem(key);
  const existing = JSON.parse(raw || "{}");
  if (!existing || typeof existing !== "object" || Array.isArray(existing))
    throw Error("Invalid notes");
  localStorage.setItem(key, JSON.stringify({ ...existing, [id]: value }));
  window.dispatchEvent(new Event("operator-brain-notes"));
}
