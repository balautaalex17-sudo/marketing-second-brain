import "server-only";

import { readFileSync } from "node:fs";

import type { ProfessionalRoute } from "@/lib/marketing-core/v0.3.1/hardened-control.mjs";

const routingCandidateUrl = new URL(
  "../../data/marketing-core-v0.3.1-candidate/decision_router.jsonl",
  import.meta.url,
);

let cachedRoutes: readonly ProfessionalRoute[] | undefined;

function isProfessionalRoute(value: unknown): value is ProfessionalRoute {
  if (!value || typeof value !== "object") return false;
  const row = value as Readonly<Record<string, unknown>>;
  return (
    typeof row.router_id === "string" &&
    typeof row.problem === "string" &&
    row.control_version === "0.3.1-candidate.1" &&
    Array.isArray(row.primary) &&
    Array.isArray(row.guardrail) &&
    Array.isArray(row.supporting)
  );
}

/** Loads the frozen executable routing policy, never Product or Professional memory. */
export function loadProfessionalRoutes(): readonly ProfessionalRoute[] {
  if (cachedRoutes) return cachedRoutes;
  const rows = readFileSync(routingCandidateUrl, "utf8")
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as unknown);
  if (!rows.every(isProfessionalRoute)) {
    throw new Error("The frozen Professional Brain routing candidate is invalid.");
  }
  cachedRoutes = Object.freeze(rows);
  return cachedRoutes;
}
