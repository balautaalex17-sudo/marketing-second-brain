import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import {
  classifyProblemTypes,
  resolveRoutePlan,
  type ProfessionalRoutePlan,
} from "@/lib/marketing-core/v0.3.1/hardened-control.mjs";
import {
  createTrustedProductContextBuilder,
  type CanonicalProductContextStore,
  type ProductContextEnvelope,
} from "@/lib/product-brain/v0.1.1/context-builder.mjs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { loadProfessionalRoutes } from "./professional-routing";

const recordSchema = z.record(z.string(), z.unknown());
const recordArraySchema = z.array(recordSchema);
const canonicalPacketSchema = z
  .object({
    tenant_id: z.string().uuid(),
    business_id: z.string().uuid(),
    facts: recordArraySchema,
    hypotheses: recordArraySchema,
    directives: recordArraySchema,
    unknowns: recordArraySchema,
    decisions: recordArraySchema,
    conflicts: recordArraySchema,
    optional: recordArraySchema,
    evidenceItems: recordArraySchema,
    retrieval: recordSchema,
    professional: z
      .object({
        release: recordSchema.nullable(),
        rights: recordArraySchema,
        records: recordArraySchema,
      })
      .strict(),
  })
  .strict();

type CanonicalPacket = z.infer<typeof canonicalPacketSchema>;

interface ProductBrainRpcError {
  readonly message: string;
  readonly code?: string;
}

interface ProductBrainRpcClient {
  rpc(
    functionName: "load_product_brain_context",
    args: {
      p_business_id: string;
      p_task: string;
      p_query: string;
      p_problem_type: string | null;
      p_record_limit: number;
    },
  ): PromiseLike<{ readonly data: unknown; readonly error: ProductBrainRpcError | null }>;
}

export interface BuildProductContextInput {
  readonly businessId: string;
  readonly task: string;
  readonly query: string;
  readonly problemType?: string;
  readonly tokenBudget?: number;
}

export interface DecisionContextEnvelope extends ProductContextEnvelope {
  readonly decision_context_version: "PRODUCT_PROFESSIONAL_BRIDGE_V0_1_1";
  readonly problem_routing: ProfessionalRoutePlan;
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
    tokenBudget: z.number().int().positive().max(6000).optional(),
  })
  .strict();

function routeProfessionalPacket(
  packet: CanonicalPacket,
  routing: ProfessionalRoutePlan,
): CanonicalPacket {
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
  return {
    ...packet,
    professional: {
      ...packet.professional,
      records,
      rights: packet.professional.rights.filter((right) => recordIds.has(right.record_id)),
    },
  };
}

async function loadCanonicalPacket(
  input: BuildProductContextInput,
  routing: ProfessionalRoutePlan,
): Promise<CanonicalPacket> {
  const client = (await createSupabaseServerClient()) as unknown as ProductBrainRpcClient;
  const { data, error } = await client.rpc("load_product_brain_context", {
    p_business_id: input.businessId,
    p_task: input.task,
    p_query: input.query,
    p_problem_type: input.problemType ?? null,
    p_record_limit: 100,
  });
  if (error) throw new Error(`Product context could not be loaded: ${error.message}`);
  return routeProfessionalPacket(canonicalPacketSchema.parse(data), routing);
}

function createCanonicalStore(
  packetPromise: Promise<CanonicalPacket>,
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
  };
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
  const routes = loadProfessionalRoutes();
  const knownProblems = new Set(routes.map((route) => route.problem));
  const requestedProblem = input.problemType?.toUpperCase();
  if (requestedProblem && !knownProblems.has(requestedProblem)) {
    throw new Error("The requested Product Brain problem type is not in the frozen router.");
  }
  const classifiedProblem =
    requestedProblem ??
    classifyProblemTypes({ query: `${input.task}\n${input.query}` }).find((problem) =>
      knownProblems.has(problem),
    ) ??
    "UNKNOWN";
  const canonicalInput = { ...input, problemType: classifiedProblem };
  const problemRouting = resolveRoutePlan({
    query: `${input.task}\n${input.query}`,
    decisionContext: { problem_types: [classifiedProblem] },
    routes,
  });
  const packetPromise = loadCanonicalPacket(canonicalInput, problemRouting);
  const builder = createTrustedProductContextBuilder({
    canonicalStore: createCanonicalStore(packetPromise),
    resolveAuthenticatedActor: () => ({ id: user.id, authenticated: true }),
  });
  return builder.buildProductContext(canonicalInput);
}

export async function buildDecisionContext(
  rawInput: BuildProductContextInput,
): Promise<DecisionContextEnvelope> {
  const input = requestSchema.parse(rawInput);
  const problemRouting = resolveRoutePlan({
    query: input.query,
    decisionContext: {},
    routes: loadProfessionalRoutes(),
  });
  const context = await buildProductContext({
    ...input,
    problemType: problemRouting.primary_problem_type,
  });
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
