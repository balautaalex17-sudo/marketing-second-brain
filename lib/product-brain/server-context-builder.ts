import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import {
  createTrustedProductContextBuilder,
  type CanonicalProductContextStore,
  type ProductContextEnvelope,
} from "@/lib/product-brain/v0.1.1/context-builder.mjs";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  parseCanonicalProductContextPacket,
  type CanonicalProductContextPacket,
} from "./canonical-context-packet";
import {
  buildCanonicalRoutePlan,
  type CanonicalRoutePlan,
  loadProfessionalRoutes,
} from "./professional-routing";

interface ProductBrainRpcError {
  readonly message: string;
  readonly code?: string;
}

interface ProductBrainRpcClient {
  rpc(
    functionName: "load_product_brain_context_v2",
    args: {
      p_business_id: string;
      p_task: string;
      p_query: string;
      p_route_plan_id: string;
      p_record_limit: number;
    },
  ): PromiseLike<{ readonly data: unknown; readonly error: ProductBrainRpcError | null }>;
}

interface ProductBrainRouteAuthorityClient {
  rpc(
    functionName: "register_product_brain_route_plan",
    args: {
      p_actor_user_id: string;
      p_business_id: string;
      p_task: string;
      p_query: string;
      p_problem_types: readonly string[];
      p_route_ids: readonly string[];
      p_route_plan_hash: string;
    },
  ): PromiseLike<{ readonly data: unknown; readonly error: ProductBrainRpcError | null }>;
}

export interface BuildProductContextInput {
  readonly businessId: string;
  readonly task: string;
  readonly query: string;
  readonly problemType?: string;
  readonly structuredSignals?: Readonly<Record<string, unknown>>;
  readonly tokenBudget?: number;
}

export interface DecisionContextEnvelope extends ProductContextEnvelope {
  readonly decision_context_version: "PRODUCT_PROFESSIONAL_BRIDGE_V0_1_1";
  readonly problem_routing: CanonicalRoutePlan;
  readonly context_types: readonly [
    "VERIFIED BUSINESS FACT",
    "USER CONFIRMED FACT",
    "BUSINESS HYPOTHESIS",
    "BUSINESS UNKNOWN",
    "PROFESSIONAL PRIOR",
    "PROFESSIONAL CONTRADICTION",
    "DIRECTIVE",
    "CONFLICT",
  ];
}

const requestSchema = z
  .object({
    businessId: z.string().uuid(),
    task: z.string().trim().min(1).max(500),
    query: z.string().trim().min(1).max(4000),
    problemType: z.string().trim().min(1).max(120).optional(),
    structuredSignals: z.record(z.string(), z.unknown()).optional(),
    tokenBudget: z.number().int().positive().max(6000).optional(),
  })
  .strict();

function routeProfessionalPacket(
  packet: CanonicalProductContextPacket,
  routing: CanonicalRoutePlan,
): CanonicalProductContextPacket {
  const allowedLaneIds = new Set(Object.values(routing.roles).flat());
  const allowedRouteIds = new Set(routing.route_ids);
  const records = packet.professional.records.filter((record) => {
    const laneIds = z.array(z.string()).safeParse(record.lane_ids);
    const routeIds = z.array(z.string()).safeParse(record.route_ids);
    return (
      laneIds.success &&
      routeIds.success &&
      laneIds.data.some((laneId) => allowedLaneIds.has(laneId)) &&
      routeIds.data.some((routeId) => allowedRouteIds.has(routeId))
    );
  });
  const recordIds = new Set(records.map((record) => record.record_id));
  const filterRelations = (relations: readonly Record<string, unknown>[] | undefined) =>
    (relations ?? []).filter((relation) => {
      const endpoints = [
        relation.selected_record_id,
        relation.source_record_id,
        relation.target_record_id,
        relation.related_record_id,
        relation.record_id,
        relation.claim_id,
      ].filter((value) => value !== undefined && value !== null);
      return endpoints.length === 0 || endpoints.some((value) => recordIds.has(String(value)));
    });
  const qualifications = filterRelations(packet.professional.qualifications);
  const conflicts = filterRelations(packet.professional.conflicts);
  const relatedRecordIds = new Set(
    [...qualifications, ...conflicts]
      .map((relation) => relation.related_record_id)
      .filter((value): value is string => typeof value === "string"),
  );
  return {
    ...packet,
    professional_qualifications: filterRelations(packet.professional_qualifications),
    professional_conflicts: filterRelations(packet.professional_conflicts),
    professional_unresolved_relationships: filterRelations(
      packet.professional_unresolved_relationships,
    ),
    professional: {
      ...packet.professional,
      records,
      rights: packet.professional.rights.filter(
        (right) =>
          typeof right.record_id === "string" &&
          (recordIds.has(right.record_id) || relatedRecordIds.has(right.record_id)),
      ),
      qualifications,
      conflicts,
      unresolved_relationships: filterRelations(packet.professional.unresolved_relationships),
    },
  };
}

async function loadCanonicalPacket(
  input: BuildProductContextInput,
  routing: CanonicalRoutePlan,
  actorUserId: string,
): Promise<CanonicalProductContextPacket> {
  // Candidate.4 used rpc("load_product_brain_context" after resolveRoutePlan.
  // Candidate.5 first registers the server-owned plan through one narrow
  // metadata-only authority RPC. Authenticated retrieval receives only the
  // short-lived actor/business/task-bound ticket, never caller route arrays.
  const routeAuthority = createSupabaseAdminClient() as unknown as ProductBrainRouteAuthorityClient;
  const registered = await routeAuthority.rpc("register_product_brain_route_plan", {
    p_actor_user_id: actorUserId,
    p_business_id: input.businessId,
    p_task: input.task,
    p_query: input.query,
    p_problem_types: [...routing.problem_types],
    p_route_ids: [...routing.route_ids],
    p_route_plan_hash: routing.route_plan_hash,
  });
  if (registered.error) {
    throw new Error(`Product route plan could not be registered: ${registered.error.message}`);
  }
  const routePlanId = z.string().uuid().parse(registered.data);

  const client = (await createSupabaseServerClient()) as unknown as ProductBrainRpcClient;
  const { data, error } = await client.rpc("load_product_brain_context_v2", {
    p_business_id: input.businessId,
    p_task: input.task,
    p_query: input.query,
    p_route_plan_id: routePlanId,
    p_record_limit: 100,
  });
  if (error) throw new Error(`Product context could not be loaded: ${error.message}`);
  const packet = parseCanonicalProductContextPacket(data);
  assertRoutePlanMetadata(packet, routing);
  return routeProfessionalPacket(packet, routing);
}

/** Fails closed when an RPC response is not the exact route plan we sent. */
export function assertRoutePlanMetadata(
  packet: Pick<CanonicalProductContextPacket, "problem_types" | "route_ids" | "route_plan_hash">,
  routing: Pick<CanonicalRoutePlan, "problem_types" | "route_ids" | "route_plan_hash">,
): void {
  if (
    JSON.stringify(packet.problem_types ?? null) !== JSON.stringify(routing.problem_types) ||
    JSON.stringify(packet.route_ids ?? null) !== JSON.stringify(routing.route_ids) ||
    packet.route_plan_hash !== routing.route_plan_hash
  )
    throw new Error("Product context route metadata mismatch; refusing mixed-route context.");
}

function createCanonicalStore(
  packetPromise: Promise<CanonicalProductContextPacket>,
): CanonicalProductContextStore {
  return {
    getBusiness: async () => {
      const packet = await packetPromise;
      return { business_id: packet.business_id, tenant_id: packet.tenant_id };
    },
    getBusinessAccess: async () => {
      await packetPromise;
      return { allowed: true };
    },
    getBusinessFacts: async () => (await packetPromise).facts,
    getBusinessHypotheses: async () => (await packetPromise).hypotheses,
    getEvidenceItems: async () => (await packetPromise).evidenceItems,
    getBusinessDirectives: async () => (await packetPromise).directives,
    getBusinessUnknowns: async () => (await packetPromise).unknowns,
    getBusinessDecisions: async () => (await packetPromise).decisions,
    getBusinessConflicts: async () => (await packetPromise).conflicts,
    getOptionalProductRecords: async () => (await packetPromise).optional,
    getProfessionalRelease: async () => (await packetPromise).professional.release,
    getProfessionalRights: async () => (await packetPromise).professional.rights,
    getProfessionalRecords: async () => (await packetPromise).professional.records,
    getProfessionalQualifications: async () => {
      const packet = await packetPromise;
      return packet.professional_qualifications ?? packet.professional.qualifications ?? [];
    },
    getProfessionalConflicts: async () => {
      const packet = await packetPromise;
      return packet.professional_conflicts ?? packet.professional.conflicts ?? [];
    },
    getProfessionalUnresolvedRelationships: async () => {
      const packet = await packetPromise;
      return (
        packet.professional_unresolved_relationships ??
        packet.professional.unresolved_relationships ??
        []
      );
    },
  };
}

function routePlanForInput(input: BuildProductContextInput): CanonicalRoutePlan {
  const routes = loadProfessionalRoutes();
  const requestedProblem = input.problemType?.toUpperCase();
  if (requestedProblem && !routes.some((route) => route.problem === requestedProblem))
    throw new Error("The requested Product Brain problem type is not in the frozen router.");
  return buildCanonicalRoutePlan({
    task: input.task,
    query: input.query,
    structuredSignals: {
      ...(input.structuredSignals ?? {}),
      ...(input.problemType ? { problem_types: [input.problemType.toUpperCase()] } : {}),
    },
    routes,
  });
}

async function buildProductContextWithRoutePlan(
  input: BuildProductContextInput,
  userId: string,
  problemRouting: CanonicalRoutePlan,
): Promise<ProductContextEnvelope> {
  const packetPromise = loadCanonicalPacket(input, problemRouting, userId);
  const builder = createTrustedProductContextBuilder({
    canonicalStore: createCanonicalStore(packetPromise),
    resolveAuthenticatedActor: () => ({ id: userId, authenticated: true }),
    routePlan: problemRouting,
  });
  return builder.buildProductContext({
    ...input,
    problemType: problemRouting.primary_problem_type,
  });
}

/**
 * The public runtime boundary. Actor, business membership, records, release,
 * rights, review state, and evidence all come from the signed-in database path.
 */
export async function buildProductContext(
  rawInput: BuildProductContextInput,
): Promise<ProductContextEnvelope> {
  const input = requestSchema.parse(rawInput);
  const user = await requireUser();
  return buildProductContextWithRoutePlan(input, user.id, routePlanForInput(input));
}

export async function buildDecisionContext(
  rawInput: BuildProductContextInput,
): Promise<DecisionContextEnvelope> {
  const input = requestSchema.parse(rawInput);
  const user = await requireUser();
  const decisionInput = {
    ...input,
    task: input.task,
  };
  const problemRouting = routePlanForInput(decisionInput);
  const context = await buildProductContextWithRoutePlan(decisionInput, user.id, problemRouting);
  return Object.freeze({
    ...context,
    decision_context_version: "PRODUCT_PROFESSIONAL_BRIDGE_V0_1_1" as const,
    problem_routing: problemRouting,
    context_types: [
      "VERIFIED BUSINESS FACT",
      "USER CONFIRMED FACT",
      "BUSINESS HYPOTHESIS",
      "BUSINESS UNKNOWN",
      "PROFESSIONAL PRIOR",
      "PROFESSIONAL CONTRADICTION",
      "DIRECTIVE",
      "CONFLICT",
    ] as const,
  });
}
