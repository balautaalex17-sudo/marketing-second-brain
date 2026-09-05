import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import { sha256Canonical, sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";
import {
  experimentDefinitionSchema,
  verifyExperimentRecord,
  type DeepReadonly,
  type ExperimentRecord,
} from "@/lib/experiment-ledger/v0";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import type { ClosedLoopAtomicDraftReceiptV1, ClosedLoopDraftPreconditionV1 } from "./server";

type AtomicLedgerRpcName =
  "register_closed_loop_decision_authority" | "create_authoritative_experiment_ledger_draft";

interface AtomicLedgerDatabaseResult {
  readonly data: unknown;
  readonly error: Readonly<{ code?: string; message: string }> | null;
}

export interface AtomicLedgerRpcClient {
  rpc(
    functionName: AtomicLedgerRpcName,
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<AtomicLedgerDatabaseResult>;
}

export class AtomicLedgerDraftError extends Error {
  readonly code:
    "STALE_DECISION_CONTEXT" | "ACCESS_DENIED" | "CONTRACT_INVALID" | "DATABASE_UNAVAILABLE";

  constructor(code: AtomicLedgerDraftError["code"], message: string) {
    super(message);
    this.name = "AtomicLedgerDraftError";
    this.code = code;
  }
}

export interface AtomicLedgerDraftAdapterDependencies {
  readonly authorityClient: AtomicLedgerRpcClient;
  readonly actorClient: AtomicLedgerRpcClient;
  readonly authenticatedActorId: string;
}

const authorityReceiptSchema = z.strictObject({
  authority_id: z.uuid(),
  expires_at: z.iso.datetime(),
});

const draftReceiptSchema = z.strictObject({
  experiment_id: z.uuid(),
  checked_precondition_hash: z.string().regex(/^[a-f0-9]{64}$/u),
  idempotent_replay: z.boolean(),
});

function databaseError(
  error: Readonly<{ code?: string; message: string }>,
): AtomicLedgerDraftError {
  if (error.code === "40001") {
    return new AtomicLedgerDraftError(
      "STALE_DECISION_CONTEXT",
      "Authoritative evidence changed before the Ledger DRAFT transaction committed.",
    );
  }
  if (error.code === "42501") {
    return new AtomicLedgerDraftError(
      "ACCESS_DENIED",
      "The authenticated actor or server authority is not allowed to create this Ledger DRAFT.",
    );
  }
  if (error.code === "22023" || error.code === "23505") {
    return new AtomicLedgerDraftError(
      "CONTRACT_INVALID",
      "The immutable Ledger DRAFT or its authoritative pins are invalid.",
    );
  }
  return new AtomicLedgerDraftError(
    "DATABASE_UNAVAILABLE",
    "The atomic Ledger DRAFT transaction could not be completed.",
  );
}

async function callRpc(
  client: AtomicLedgerRpcClient,
  functionName: AtomicLedgerRpcName,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) throw databaseError(result.error);
  return result.data;
}

function ledgerDefinition(experiment: DeepReadonly<ExperimentRecord>) {
  return experimentDefinitionSchema.parse(
    Object.fromEntries(
      Object.entries(experiment).filter(
        ([key]) => !["state", "definition_hash", "state_history"].includes(key),
      ),
    ),
  );
}

function assertExactPrecondition(
  experiment: DeepReadonly<ExperimentRecord>,
  precondition: DeepReadonly<ClosedLoopDraftPreconditionV1>,
): void {
  const { precondition_hash: suppliedHash, ...body } = precondition;
  const expectedQualityIds = [...experiment.context_pins.quality_assessment_ids].sort();
  if (
    !verifyExperimentRecord(experiment) ||
    experiment.state !== "DRAFT" ||
    experiment.state_history.length !== 0 ||
    suppliedHash !== sha256PostgresJsonb(body) ||
    precondition.tenant_id !== experiment.tenant_id ||
    precondition.business_id !== experiment.business_id ||
    precondition.ledger_definition_hash !== experiment.definition_hash ||
    precondition.product_context_hash !== experiment.context_pins.product_context_hash ||
    precondition.product_memory_snapshot_hash !==
      experiment.context_pins.product_memory_snapshot_hash ||
    precondition.measurement_snapshot_hash !== experiment.context_pins.measurement_snapshot_hash ||
    precondition.measurement_snapshot_id !== experiment.measurement_snapshot.snapshot_id ||
    precondition.professional_release_hash !== experiment.context_pins.professional_release_hash ||
    precondition.route_plan_hash !== experiment.context_pins.route_plan_hash ||
    precondition.diagnosis_hash !== experiment.context_pins.diagnosis_hash ||
    sha256Canonical(precondition.metric_definition_versions) !==
      sha256Canonical(experiment.context_pins.metric_definition_versions) ||
    sha256Canonical([...precondition.quality_assessment_ids].sort()) !==
      sha256Canonical(expectedQualityIds)
  ) {
    throw new AtomicLedgerDraftError(
      "STALE_DECISION_CONTEXT",
      "The Ledger DRAFT does not match the complete authoritative precondition.",
    );
  }
}

export function createAtomicLedgerDraftAdapter(
  dependencies: AtomicLedgerDraftAdapterDependencies,
): (input: {
  readonly experiment: DeepReadonly<ExperimentRecord>;
  readonly precondition: DeepReadonly<ClosedLoopDraftPreconditionV1>;
}) => Promise<ClosedLoopAtomicDraftReceiptV1> {
  const actorId = z.uuid().parse(dependencies.authenticatedActorId);

  return async ({ experiment, precondition }) => {
    assertExactPrecondition(experiment, precondition);
    const definition = ledgerDefinition(experiment);
    const authority = authorityReceiptSchema.parse(
      await callRpc(dependencies.authorityClient, "register_closed_loop_decision_authority", {
        p_actor_user_id: actorId,
        p_precondition: precondition,
        p_precondition_hash: precondition.precondition_hash,
      }),
    );
    const receipt = draftReceiptSchema.parse(
      await callRpc(dependencies.actorClient, "create_authoritative_experiment_ledger_draft", {
        p_authority_id: authority.authority_id,
        p_definition: definition,
        p_definition_hash: experiment.definition_hash,
        p_precondition_hash: precondition.precondition_hash,
      }),
    );
    if (
      receipt.experiment_id !== experiment.experiment_id ||
      receipt.checked_precondition_hash !== precondition.precondition_hash
    ) {
      throw new AtomicLedgerDraftError(
        "STALE_DECISION_CONTEXT",
        "The database receipt does not identify the exact requested Ledger DRAFT.",
      );
    }
    return {
      experiment,
      atomic_precondition_applied: true,
      checked_precondition_hash: receipt.checked_precondition_hash,
    };
  };
}

export async function createProductionAtomicLedgerDraftAdapter() {
  const user = await requireUser();
  return createAtomicLedgerDraftAdapter({
    authenticatedActorId: user.id,
    authorityClient: createSupabaseAdminClient() as unknown as AtomicLedgerRpcClient,
    actorClient: (await createSupabaseServerClient()) as unknown as AtomicLedgerRpcClient,
  });
}
