export interface ProfessionalRoute {
  readonly router_id: string;
  readonly problem: string;
  readonly control_version: string;
  readonly primary: readonly string[];
  readonly guardrail: readonly string[];
  readonly supporting: readonly string[];
  readonly case_context: readonly string[];
  readonly frameworks: readonly string[];
  readonly mechanics: readonly string[];
  readonly discovery_only: readonly string[];
  readonly coverage_status?: string;
  readonly coverage_fallback?: string | null;
}

export interface ProfessionalRoutePlan {
  readonly control_version: string;
  readonly problem_types: readonly string[];
  readonly primary_problem_type: string;
  readonly route_ids: readonly string[];
  readonly roles: Readonly<Record<string, readonly string[]>>;
  readonly fallbacks: readonly Readonly<Record<string, string>>[];
  readonly classification_errors: readonly string[];
}

export function classifyProblemTypes(input?: {
  readonly query?: string;
  readonly decisionContext?: Readonly<Record<string, unknown>>;
}): readonly string[];

export function resolveRoutePlan(input?: {
  readonly query?: string;
  readonly decisionContext?: Readonly<Record<string, unknown>>;
  readonly routes?: readonly ProfessionalRoute[];
}): ProfessionalRoutePlan;

export const CONSEQUENTIAL_ACTION_AUTHORITY: "NOT_CONFIGURED";
