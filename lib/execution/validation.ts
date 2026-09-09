import { z } from "zod";
import {
  planSchema,
  resultInputSchema,
  learningInputSchema,
  reviewTypes,
  states,
  workTypes,
  type ExecutionRecord,
} from "./contracts";
const text = z.string().max(4000);
const id = text.min(1);
const date = z.iso.datetime();
const num = z.number().int().nonnegative();
const state = z.enum(states);
export const executionRecordSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: z.uuid(),
  tenantId: id,
  businessId: id,
  mode: z.enum(["demo", "authenticated"]),
  workType: z.enum(workTypes),
  revision: num,
  state,
  createdAt: date,
  updatedAt: date,
  versions: z
    .array(
      z.strictObject({
        id,
        number: num,
        author: id,
        createdAt: date,
        changedFields: z.array(text),
        plan: planSchema,
      }),
    )
    .min(1)
    .max(200),
  reviews: z
    .array(
      z.strictObject({
        id,
        version: num,
        targetId: id,
        type: z.enum(reviewTypes),
        requestedBy: id,
        requestedAt: date,
        decision: z.enum(["pending", "approved", "changes_requested", "rejected"]),
        reviewer: text.nullable(),
        reviewedAt: date.nullable(),
        notes: text,
        conditions: text,
      }),
    )
    .max(1000),
  attempts: z
    .array(
      z.strictObject({
        id,
        version: num,
        requestedAt: date,
        confirmedAt: date.nullable(),
        confirmation: z.enum([
          "pending_dispatch",
          "provider_acknowledged",
          "confirmed_executed",
          "unknown",
          "operator_reported",
        ]),
        stop: z.enum([
          "not_requested",
          "pending_dispatch",
          "provider_acknowledged",
          "confirmed_paused",
          "unknown",
        ]),
        account: text,
        channel: text,
        reservationMinor: num,
        simulation: z.boolean(),
        note: text,
      }),
    )
    .max(1),
  results: z
    .array(
      resultInputSchema.extend({
        id,
        version: num,
        recordedAt: date,
        recordedBy: id,
        attemptId: id,
        confirmation: z.enum([
          "pending_dispatch",
          "provider_acknowledged",
          "confirmed_executed",
          "unknown",
          "operator_reported",
        ]),
        source: z.enum(["synthetic", "operator_reported"]),
      }),
    )
    .max(100),
  learnings: z
    .array(
      learningInputSchema.extend({
        id,
        resultId: id,
        recordId: z.uuid(),
        version: num,
        businessId: id,
        audience: text,
        channel: text,
        evidenceIds: z.array(id),
        decisionId: text,
        date,
        evidenceState: z.literal("observation_candidate"),
        promotionState: z.enum([
          "candidate",
          "reviewed_local_candidate",
          "changes_requested",
          "rejected",
        ]),
        reviewer: text.nullable(),
      }),
    )
    .max(100),
  events: z
    .array(
      z.strictObject({
        id,
        recordId: z.uuid(),
        version: num,
        at: date,
        actor: id,
        action: z.enum([
          "create",
          "edit",
          "request_review",
          "review",
          "schedule",
          "start",
          "provider_update",
          "finish",
          "fail",
          "stop",
          "cancel",
          "result",
          "learning",
        ]),
        from: state.nullable(),
        to: state,
        detail: text,
        reviewId: text.nullable(),
        attemptId: text.nullable(),
        resultId: text.nullable(),
        learningId: text.nullable(),
        evidenceIds: z.array(id),
        outcome: z.enum(["recorded", "unknown"]),
      }),
    )
    .max(1000),
});
export function parseExecutionRecord(value: unknown): ExecutionRecord {
  const record = executionRecordSchema.parse(value);
  if (
    record.revision !== record.events.length ||
    record.versions.some((v, i) => v.number !== i + 1) ||
    record.events.some((e) => e.recordId !== record.id || e.version > record.versions.length) ||
    record.learnings.some(
      (l) =>
        l.recordId !== record.id ||
        l.businessId !== record.businessId ||
        !record.results.some((r) => r.id === l.resultId),
    )
  )
    throw new Error("Invalid execution trace.");
  return record;
}
