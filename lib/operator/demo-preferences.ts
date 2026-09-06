"use client";

import { useMemo, useSyncExternalStore } from "react";
import { defaultWatchedMetrics, monitorMetrics } from "./overview-catalog";

type Preferences = {
  pinned: string[];
  watched: string[];
  cpcTarget: number;
  conversionTarget: number | null;
};
const storageKey = "operator-desk:fieldwork:overview:v1";
const eventName = "operator-overview-preferences";
const defaults: Preferences = {
  pinned: [],
  watched: defaultWatchedMetrics,
  cpcTarget: 1500,
  conversionTarget: null,
};
const knownMetrics = new Set(monitorMetrics.map((metric) => metric.id));
function snapshot() {
  try {
    return localStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(eventName, callback);
  };
}
function parse(raw: string): Preferences {
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return defaults;
    return {
      pinned: Array.isArray(value.pinned)
        ? value.pinned.filter((id: unknown): id is string => typeof id === "string").slice(0, 100)
        : [],
      watched: Array.isArray(value.watched)
        ? [
            ...new Set<string>(
              value.watched.filter(
                (id: unknown): id is string => typeof id === "string" && knownMetrics.has(id),
              ),
            ),
          ]
        : defaultWatchedMetrics,
      cpcTarget:
        typeof value.cpcTarget === "number" &&
        Number.isFinite(value.cpcTarget) &&
        value.cpcTarget > 0
          ? value.cpcTarget
          : 1500,
      conversionTarget:
        typeof value.conversionTarget === "number" &&
        Number.isSafeInteger(value.conversionTarget) &&
        value.conversionTarget > 0
          ? value.conversionTarget
          : null,
    };
  } catch {
    return defaults;
  }
}
export function useDemoPreferences() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const preferences = useMemo(() => parse(raw), [raw]);
  function save(update: (current: Preferences) => Preferences) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(update(parse(snapshot()))));
      window.dispatchEvent(new Event(eventName));
      return true;
    } catch {
      return false;
    }
  }
  return { preferences, save };
}
