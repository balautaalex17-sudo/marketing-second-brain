import "server-only";

import type { Database } from "@/lib/supabase/database.types";

import {
  measurementVerifiedRecordHashSchema,
  type MeasurementVerifiedRecordHash,
} from "./contract";
import type { MeasurementExactRecordHashReader } from "./measurement-repository";

interface RpcError {
  readonly message: string;
  readonly code?: string;
}

const exactHashRpcName =
  "load_measurement_snapshot_record_hashes" satisfies keyof Database["public"]["Functions"];

type ExactHashRpcDefinition = Database["public"]["Functions"][typeof exactHashRpcName];
type GeneratedDecisionContextHashRpcRow = ExactHashRpcDefinition["Returns"][number];

// Supabase's generator marks RETURNS TABLE output columns as non-null, while
// this RPC intentionally returns NULL amount_minor for every non-financial row.
export type DecisionContextHashRpcRows = Array<
  Omit<GeneratedDecisionContextHashRpcRow, "amount_minor"> & { amount_minor: string | null }
>;
type ExactHashRpcRecordKind = DecisionContextHashRpcRows[number]["record_kind"];
export type DecisionContextHashRpcArgs = Omit<ExactHashRpcDefinition["Args"], "p_records"> & {
  p_records: Array<{ record_kind: ExactHashRpcRecordKind; record_id: string }>;
};

interface RpcResult {
  readonly data: DecisionContextHashRpcRows | null;
  readonly error: RpcError | null;
}

export interface DecisionContextHashRpcClient {
  rpc(
    functionName: typeof exactHashRpcName,
    args: DecisionContextHashRpcArgs,
  ): PromiseLike<RpcResult>;
}

const RPC_CHUNK_SIZE = 200;

/**
 * Concrete read-only adapter for the required PostgreSQL hash boundary. The
 * RPC must derive `auth.uid()`, verify membership, and compute
 * `sha256(to_jsonb(row)::text)` without accepting caller-provided hashes.
 */
export function createSupabaseMeasurementExactRecordHashReader(
  client: DecisionContextHashRpcClient,
): MeasurementExactRecordHashReader {
  return Object.freeze({
    async loadExactRecordHashes(
      input: Parameters<MeasurementExactRecordHashReader["loadExactRecordHashes"]>[0],
    ): Promise<readonly MeasurementVerifiedRecordHash[]> {
      const records = [...input.records]
        .map((record) => ({
          record_kind: record.recordKind,
          record_id: record.recordId,
        }))
        .sort((left, right) => {
          const kindDifference = left.record_kind.localeCompare(right.record_kind);
          return kindDifference || left.record_id.localeCompare(right.record_id);
        });
      const hashes: MeasurementVerifiedRecordHash[] = [];
      for (let index = 0; index < records.length; index += RPC_CHUNK_SIZE) {
        const result = await client.rpc(exactHashRpcName, {
          p_tenant_id: input.tenantId,
          p_business_id: input.businessId,
          p_records: records.slice(index, index + RPC_CHUNK_SIZE),
        });
        if (result.error) {
          throw new Error(`PostgreSQL exact-record hash RPC failed: ${result.error.message}`);
        }
        if (!Array.isArray(result.data)) {
          throw new Error("PostgreSQL exact-record hash RPC returned an invalid result.");
        }
        hashes.push(...result.data.map((row) => measurementVerifiedRecordHashSchema.parse(row)));
      }
      return hashes;
    },
  });
}
