import "server-only";

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  classifyProblemTypes,
  resolveRoutePlan,
  type ProfessionalRoute,
  type ProfessionalRoutePlan,
} from "@/lib/marketing-core/v0.3.1/hardened-control.mjs";

const routingCandidateUrl = new URL(
  "../../data/marketing-core-v0.3.1-candidate/decision_router.jsonl",
  import.meta.url,
);

let cachedRoutes: readonly ProfessionalRoute[] | undefined;

/** Version of the server-owned Product/Professional routing envelope. */
export const PRODUCT_BRAIN_ROUTE_PLAN_VERSION = "PRODUCT_BRAIN_ROUTE_PLAN_V1" as const;

export interface CanonicalRoutePlan extends ProfessionalRoutePlan {
  readonly route_plan_id: string;
  readonly route_plan_version: typeof PRODUCT_BRAIN_ROUTE_PLAN_VERSION;
  readonly route_plan_hash: string;
}

export interface CanonicalRoutePlanInput {
  readonly task?: string;
  readonly query: string;
  /** Structured measurements/outcomes are hints for classification, not authority. */
  readonly structuredSignals?: Readonly<Record<string, unknown>>;
  readonly decisionContext?: Readonly<Record<string, unknown>>;
  readonly routes?: readonly ProfessionalRoute[];
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function routePlanHashPayload(plan: ProfessionalRoutePlan) {
  return {
    control_version: plan.control_version,
    problem_types: plan.problem_types,
    primary_problem_type: plan.primary_problem_type,
    route_ids: plan.route_ids,
    roles: plan.roles,
    fallbacks: plan.fallbacks,
    classification_errors: plan.classification_errors,
    route_plan_version: PRODUCT_BRAIN_ROUTE_PLAN_VERSION,
  };
}

/** Hashes only canonical route metadata, so the database can independently verify it. */
export function hashCanonicalRoutePlan(plan: ProfessionalRoutePlan): string {
  return sha256(stableJson(routePlanHashPayload(plan)));
}

/**
 * Builds the one route plan used by both Product context retrieval and the
 * server response. Task and query are intentionally classified together so a
 * signal in either field cannot disappear at a second routing call.
 */
export function buildCanonicalRoutePlan({
  task = "",
  query,
  structuredSignals = {},
  decisionContext = {},
  routes = loadProfessionalRoutes(),
}: CanonicalRoutePlanInput): CanonicalRoutePlan {
  const combinedQuery = `${String(task)}\n${String(query)}`;
  const signals = { ...decisionContext, ...structuredSignals };
  const classified = classifyProblemTypes({ query: combinedQuery, decisionContext: signals });
  const declared = Array.isArray(signals.problem_types) ? signals.problem_types : [];
  const known = new Set(routes.map((route) => route.problem));
  const invalidDeclared = declared.filter((problem) => !known.has(String(problem)));
  const base = resolveRoutePlan({
    query: combinedQuery,
    decisionContext: { ...signals, problem_types: [...classified, ...invalidDeclared] },
    routes,
  });
  const route_plan_hash = hashCanonicalRoutePlan(base);
  return Object.freeze({
    ...base,
    route_plan_id: `PB-ROUTE-${route_plan_hash.slice(0, 16)}`,
    route_plan_version: PRODUCT_BRAIN_ROUTE_PLAN_VERSION,
    route_plan_hash,
  });
}

/** Alias used by callers that already call their router a resolver. */
export const resolveCanonicalRoutePlan = buildCanonicalRoutePlan;
export const createCanonicalRoutePlan = buildCanonicalRoutePlan;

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
