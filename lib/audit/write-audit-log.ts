import "server-only";

import { logger, redactSafeMetadata, type SafeMetadata } from "@/lib/observability/logger";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

export const auditActions = [
  "tenant.created",
  "tenant.updated",
  "tenant.deleted",
  "membership.created",
  "membership.role_changed",
  "membership.removed",
  "auth.sign_in",
  "auth.sign_out",
] as const;

export type AuditAction = (typeof auditActions)[number];

export interface AuditLogInput {
  tenantId?: string | null;
  actorUserId?: string | null;
  action: AuditAction;
  entityType?: string | null;
  entityId?: string | null;
  requestId?: string | null;
  metadata?: SafeMetadata;
}

export class AuditWriteError extends Error {
  constructor() {
    super("The audit event could not be recorded.");
    this.name = "AuditWriteError";
  }
}

export async function writeAuditLog(input: AuditLogInput): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const metadata = (redactSafeMetadata(input.metadata ?? {}) ?? {}) as SafeMetadata;
  const { error } = await supabase.from("audit_logs").insert({
    tenant_id: input.tenantId ?? null,
    actor_user_id: input.actorUserId ?? null,
    action: input.action,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    request_id: input.requestId ?? null,
    metadata: metadata as Json,
  });

  if (error) {
    logger.error("audit.write_failed", {
      tenantId: input.tenantId ?? undefined,
      userId: input.actorUserId ?? undefined,
      action: input.action,
      errorCode: error.code,
    });
    throw new AuditWriteError();
  }
}

// Authentication must not fail just because optional server-side audit credentials are absent.
export async function tryWriteAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await writeAuditLog(input);
  } catch {
    logger.warn("audit.write_skipped", {
      tenantId: input.tenantId ?? undefined,
      userId: input.actorUserId ?? undefined,
      action: input.action,
    });
  }
}
