import "server-only";

import { randomUUID } from "node:crypto";

import { z } from "zod";

import { canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { tryWriteAuditLog, type AuditAction } from "@/lib/audit/write-audit-log";
import type { Json } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { sourceMaySupportKnowledge } from "./validation";
import {
  claimInputSchema,
  confidenceSchema,
  evidenceQualitySchema,
  plainObjectSchema,
  playbookInputSchema,
  sourceInputSchema,
  sourceReferenceSchema,
  uuidSchema,
} from "./validation";
import {
  MemoryDomainError,
  type EntityTable,
  type EvidenceRelationship,
  type MemoryState,
  type ReviewStatus,
} from "./types";

type ServiceContext = Awaited<ReturnType<typeof requireTenantContext>> & {
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>;
};

type JsonObject = { [key: string]: Json | undefined };

function toJson(value: unknown): Json {
  return value as Json;
}

function toJsonObject(value: Record<string, unknown>): JsonObject {
  return value as JsonObject;
}

function databaseError(message = "The memory change could not be saved."): never {
  throw new MemoryDomainError(message, "DATABASE");
}

async function context(requireManager = false): Promise<ServiceContext> {
  const tenant = await requireTenantContext();
  if (requireManager && !canManageKnowledge(tenant.role)) {
    throw new MemoryDomainError(
      "Only a workspace owner or admin can perform this action.",
      "AUTHORIZATION",
    );
  }
  return { ...tenant, client: await createSupabaseServerClient() };
}

async function assertBusiness(contextValue: ServiceContext, businessId: string): Promise<void> {
  uuidSchema.parse(businessId);
  const { data, error } = await contextValue.client
    .from("businesses")
    .select("id")
    .eq("id", businessId)
    .eq("tenant_id", contextValue.tenantId)
    .maybeSingle();
  if (error) databaseError("Business ownership could not be checked.");
  if (!data)
    throw new MemoryDomainError("The requested business is not in this workspace.", "NOT_FOUND");
}

async function audit(
  contextValue: ServiceContext,
  action: AuditAction,
  entityType: string,
  entityId: string,
): Promise<void> {
  await tryWriteAuditLog({
    tenantId: contextValue.tenantId,
    actorUserId: contextValue.userId,
    action,
    entityType,
    entityId,
    metadata: { phase: "memory_foundation" },
  });
}

export async function createSource(input: unknown) {
  const values = sourceInputSchema.parse(input);
  const service = await context();
  if (values.scope === "GLOBAL") {
    throw new MemoryDomainError(
      "Global sources require a trusted internal workflow.",
      "AUTHORIZATION",
    );
  }
  if (values.scope === "BUSINESS") {
    if (!values.businessId)
      throw new MemoryDomainError("Business-scoped sources require a business.", "VALIDATION");
    await assertBusiness(service, values.businessId);
  }
  if (values.scope === "TENANT" && values.businessId) {
    throw new MemoryDomainError("Tenant-scoped sources cannot name a business.", "VALIDATION");
  }
  const { data, error } = await service.client
    .from("sources")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId ?? null,
      scope: values.scope,
      source_type: values.sourceType,
      rights_status: values.rightsStatus,
      title: values.title,
      author_name: values.authorName ?? null,
      publisher: values.publisher ?? null,
      canonical_url: values.canonicalUrl ?? null,
      external_reference: values.externalReference ?? null,
      attribution: values.attribution ?? null,
      permitted_use: values.permittedUse ?? null,
      rights_notes: values.rightsNotes ?? null,
      summary: values.summary ?? null,
      published_at: values.publishedAt ?? null,
      accessed_at: values.accessedAt ?? null,
      rights_expires_at: values.rightsExpiresAt ?? null,
      store_metadata: values.sourcePermissions.storeMetadata,
      store_original_summary: values.sourcePermissions.storeOriginalSummary,
      store_short_excerpt: values.sourcePermissions.storeShortExcerpt,
      store_full_text: values.sourcePermissions.storeFullText,
      create_embeddings: values.sourcePermissions.createEmbeddings,
      fine_tune: values.sourcePermissions.fineTune,
      redistribute: values.sourcePermissions.redistribute,
      commercial_internal_use: values.sourcePermissions.commercialInternalUse,
      metadata: toJson(values.metadata),
      review_status: "DRAFT",
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "source.created", "source", data.id);
  return data;
}

const sourceUpdateSchema = z.object({
  sourceId: uuidSchema,
  title: z.string().trim().min(1).max(500).optional(),
  authorName: z.string().trim().max(300).nullable().optional(),
  publisher: z.string().trim().max(300).nullable().optional(),
  canonicalUrl: z.url().max(2000).nullable().optional(),
  externalReference: z.string().trim().max(1000).nullable().optional(),
  attribution: z.string().trim().max(1000).nullable().optional(),
  permittedUse: z.string().trim().max(1000).nullable().optional(),
  rightsNotes: z.string().trim().max(2000).nullable().optional(),
  summary: z.string().trim().max(4000).nullable().optional(),
  publishedAt: z.iso.datetime().nullable().optional(),
  accessedAt: z.iso.datetime().nullable().optional(),
  rightsStatus: z
    .enum([
      "UNKNOWN",
      "REFERENCE_ONLY",
      "CREATIVE_COMMONS",
      "USER_OWNED",
      "PUBLIC_DOMAIN",
      "AUTHORIZED_INTERNAL",
      "LICENSED_COMMERCIAL",
      "RESTRICTED",
    ])
    .optional(),
  rightsExpiresAt: z.iso.datetime().nullable().optional(),
  sourcePermissions: z
    .object({
      storeMetadata: z.boolean(),
      storeOriginalSummary: z.boolean(),
      storeShortExcerpt: z.boolean(),
      storeFullText: z.boolean(),
      createEmbeddings: z.boolean(),
      fineTune: z.boolean(),
      redistribute: z.boolean(),
      commercialInternalUse: z.boolean(),
    })
    .optional(),
  metadata: plainObjectSchema.optional(),
});

export async function updateSource(input: unknown) {
  const values = sourceUpdateSchema.parse(input);
  const service = await context();
  const { data, error } = await service.client
    .from("sources")
    .update({
      ...(values.title !== undefined ? { title: values.title } : {}),
      ...(values.authorName !== undefined ? { author_name: values.authorName } : {}),
      ...(values.publisher !== undefined ? { publisher: values.publisher } : {}),
      ...(values.canonicalUrl !== undefined ? { canonical_url: values.canonicalUrl } : {}),
      ...(values.externalReference !== undefined
        ? { external_reference: values.externalReference }
        : {}),
      ...(values.attribution !== undefined ? { attribution: values.attribution } : {}),
      ...(values.permittedUse !== undefined ? { permitted_use: values.permittedUse } : {}),
      ...(values.rightsNotes !== undefined ? { rights_notes: values.rightsNotes } : {}),
      ...(values.summary !== undefined ? { summary: values.summary } : {}),
      ...(values.publishedAt !== undefined ? { published_at: values.publishedAt } : {}),
      ...(values.accessedAt !== undefined ? { accessed_at: values.accessedAt } : {}),
      ...(values.rightsStatus !== undefined ? { rights_status: values.rightsStatus } : {}),
      ...(values.rightsExpiresAt !== undefined
        ? { rights_expires_at: values.rightsExpiresAt }
        : {}),
      ...(values.sourcePermissions !== undefined
        ? {
            store_metadata: values.sourcePermissions.storeMetadata,
            store_original_summary: values.sourcePermissions.storeOriginalSummary,
            store_short_excerpt: values.sourcePermissions.storeShortExcerpt,
            store_full_text: values.sourcePermissions.storeFullText,
            create_embeddings: values.sourcePermissions.createEmbeddings,
            fine_tune: values.sourcePermissions.fineTune,
            redistribute: values.sourcePermissions.redistribute,
            commercial_internal_use: values.sourcePermissions.commercialInternalUse,
          }
        : {}),
      ...(values.metadata !== undefined ? { metadata: toJson(values.metadata) } : {}),
      updated_by: service.userId,
    })
    .eq("id", values.sourceId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The source is not available for editing.", "NOT_FOUND");
  await audit(service, "source.updated", "source", data.id);
  return data;
}

export async function archiveSource(sourceId: string) {
  uuidSchema.parse(sourceId);
  const service = await context(true);
  const { data, error } = await service.client
    .from("sources")
    .update({
      archived_at: new Date().toISOString(),
      review_status: "ARCHIVED",
      updated_by: service.userId,
    })
    .eq("id", sourceId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The source was not found.", "NOT_FOUND");
  await audit(service, "source.archived", "source", data.id);
  return data;
}

const sourceVersionInputSchema = z.object({
  sourceId: uuidSchema,
  versionLabel: z.string().trim().min(1).max(120),
  contentHash: z.string().trim().max(256).optional(),
  sourcePublishedAt: z.iso.datetime().optional(),
  retrievedAt: z.iso.datetime().optional(),
  effectiveFrom: z.iso.datetime().optional(),
  effectiveUntil: z.iso.datetime().optional(),
  locator: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(4000).optional(),
  provenance: plainObjectSchema.default({}),
});

/** Stores only version metadata and location, never a source body. */
export async function addSourceVersion(input: unknown) {
  const values = sourceVersionInputSchema.parse(input);
  const service = await context();
  const { data, error } = await service.client
    .from("source_versions")
    .insert({
      source_id: values.sourceId,
      version_label: values.versionLabel,
      content_hash: values.contentHash ?? null,
      source_published_at: values.sourcePublishedAt ?? null,
      retrieved_at: values.retrievedAt ?? null,
      effective_from: values.effectiveFrom ?? null,
      effective_until: values.effectiveUntil ?? null,
      locator: values.locator ?? null,
      notes: values.notes ?? null,
      provenance: toJson(values.provenance),
      created_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "source.version_added", "source", values.sourceId);
  return data;
}

async function updateSourceReview(
  sourceId: string,
  reviewStatus: ReviewStatus,
  managerOnly: boolean,
) {
  uuidSchema.parse(sourceId);
  const service = await context(managerOnly);
  const { data, error } = await service.client
    .from("sources")
    .update({ review_status: reviewStatus, updated_by: service.userId })
    .eq("id", sourceId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The source is not available for review.", "NOT_FOUND");
  await audit(
    service,
    reviewStatus === "APPROVED" ? "source.approved" : "source.submitted_for_review",
    "source",
    sourceId,
  );
  return data;
}

export async function submitSourceForReview(sourceId: string) {
  return updateSourceReview(sourceId, "IN_REVIEW", false);
}

export async function approveSource(sourceId: string) {
  return updateSourceReview(sourceId, "APPROVED", true);
}

export async function createClaim(input: unknown) {
  const values = claimInputSchema.parse(input);
  const service = await context();
  if (values.scope === "GLOBAL") {
    throw new MemoryDomainError(
      "Global claims require a trusted internal workflow.",
      "AUTHORIZATION",
    );
  }
  if (values.scope === "BUSINESS") {
    if (!values.businessId)
      throw new MemoryDomainError("Business-scoped claims require a business.", "VALIDATION");
    await assertBusiness(service, values.businessId);
  }
  if (values.scope === "TENANT" && values.businessId) {
    throw new MemoryDomainError("Tenant-scoped claims cannot name a business.", "VALIDATION");
  }
  const { data, error } = await service.client
    .from("claims")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId ?? null,
      scope: values.scope,
      statement: values.statement,
      // A claim is always born as a proposal. FACT requires explicit RPC confirmation.
      memory_state: values.memoryState === "OBSERVATION" ? "OBSERVATION" : "HYPOTHESIS",
      confidence: values.confidence,
      confidence_basis: values.confidenceBasis ?? null,
      applicability: toJson(values.applicability),
      conditions: toJson(values.conditions),
      exceptions: toJson(values.exceptions),
      valid_from: values.validFrom ?? null,
      valid_until: values.validUntil ?? null,
      review_due_at: values.reviewDueAt ?? null,
      expires_at: values.expiresAt ?? null,
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "claim.created", "claim", data.id);
  return data;
}

const claimUpdateSchema = z.object({
  claimId: uuidSchema,
  statement: z.string().trim().min(1).max(4000).optional(),
  confidence: confidenceSchema.optional(),
  confidenceBasis: z.string().trim().max(1000).nullable().optional(),
  applicability: plainObjectSchema.optional(),
  conditions: z.array(z.string().trim().min(1).max(1000)).optional(),
  exceptions: z.array(z.string().trim().min(1).max(1000)).optional(),
  validFrom: z.iso.datetime().nullable().optional(),
  validUntil: z.iso.datetime().nullable().optional(),
  reviewDueAt: z.iso.datetime().nullable().optional(),
  expiresAt: z.iso.datetime().nullable().optional(),
});

export async function updateClaim(input: unknown) {
  const values = claimUpdateSchema.parse(input);
  const service = await context();
  const { data, error } = await service.client
    .from("claims")
    .update({
      ...(values.statement !== undefined ? { statement: values.statement } : {}),
      ...(values.confidence !== undefined ? { confidence: values.confidence } : {}),
      ...(values.confidenceBasis !== undefined ? { confidence_basis: values.confidenceBasis } : {}),
      ...(values.applicability !== undefined
        ? { applicability: toJson(values.applicability) }
        : {}),
      ...(values.conditions !== undefined ? { conditions: toJson(values.conditions) } : {}),
      ...(values.exceptions !== undefined ? { exceptions: toJson(values.exceptions) } : {}),
      ...(values.validFrom !== undefined ? { valid_from: values.validFrom } : {}),
      ...(values.validUntil !== undefined ? { valid_until: values.validUntil } : {}),
      ...(values.reviewDueAt !== undefined ? { review_due_at: values.reviewDueAt } : {}),
      ...(values.expiresAt !== undefined ? { expires_at: values.expiresAt } : {}),
      updated_by: service.userId,
    })
    .eq("id", values.claimId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The claim is not available for editing.", "NOT_FOUND");
  await audit(service, "claim.updated", "claim", data.id);
  return data;
}

const claimEvidenceSchema = z
  .object({
    claimId: uuidSchema,
    sourceId: uuidSchema.optional(),
    sourceVersionId: uuidSchema.optional(),
    relationship: z.enum(["SUPPORTS", "CONTRADICTS", "QUALIFIES", "DUPLICATES", "SUPERSEDES"]),
    evidenceQuality: evidenceQualitySchema.default("SOURCE_SUPPORTED"),
    locationNote: z.string().trim().max(1000).optional(),
    notes: z.string().trim().max(4000).optional(),
    confidence: confidenceSchema.default(0.5),
  })
  .superRefine((value, issue) => {
    if (!value.sourceId && !value.sourceVersionId) {
      issue.addIssue({ code: "custom", message: "Evidence requires a source or source version." });
    }
  });

export async function attachClaimEvidence(input: unknown) {
  const values = claimEvidenceSchema.parse(input);
  const service = await context();
  const sourceQuery = values.sourceVersionId
    ? service.client
        .from("source_versions")
        .select("source:sources(rights_status)")
        .eq("id", values.sourceVersionId)
        .maybeSingle()
    : service.client
        .from("sources")
        .select("rights_status")
        .eq("id", values.sourceId ?? "")
        .maybeSingle();
  const { data: sourceRow, error: sourceError } = await sourceQuery;
  if (sourceError) databaseError();
  const source = values.sourceVersionId
    ? ((sourceRow as { source?: { rights_status?: string } | null } | null)?.source ?? null)
    : (sourceRow as { rights_status?: string } | null);
  if (!source?.rights_status || !sourceMaySupportKnowledge(source.rights_status as never)) {
    throw new MemoryDomainError(
      "This source's rights status does not permit it to support knowledge.",
      "VALIDATION",
    );
  }
  const { data, error } = await service.client
    .from("claim_evidence")
    .insert({
      claim_id: values.claimId,
      source_id: values.sourceId ?? null,
      source_version_id: values.sourceVersionId ?? null,
      relationship: values.relationship,
      evidence_quality: values.evidenceQuality,
      location_note: values.locationNote ?? null,
      notes: values.notes ?? null,
      confidence: values.confidence,
      created_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "claim.evidence_attached", "claim", values.claimId);
  return data;
}

export async function relateClaims(input: {
  claimId: string;
  relatedClaimId: string;
  relationship: EvidenceRelationship;
  notes?: string;
}) {
  uuidSchema.parse(input.claimId);
  uuidSchema.parse(input.relatedClaimId);
  const service = await context();
  const { data, error } = await service.client
    .from("claim_relationships")
    .insert({
      claim_id: input.claimId,
      related_claim_id: input.relatedClaimId,
      relationship: input.relationship,
      notes: input.notes?.trim() || null,
      created_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "claim.related", "claim", input.claimId);
  return data;
}

async function updateClaimReview(
  claimId: string,
  reviewStatus: ReviewStatus,
  managerOnly: boolean,
) {
  uuidSchema.parse(claimId);
  const service = await context(managerOnly);
  const { data, error } = await service.client
    .from("claims")
    .update({ review_status: reviewStatus, updated_by: service.userId })
    .eq("id", claimId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The claim is not available for review.", "NOT_FOUND");
  await audit(
    service,
    reviewStatus === "APPROVED" ? "claim.approved" : "claim.submitted_for_review",
    "claim",
    data.id,
  );
  return data;
}

export async function submitClaimForReview(claimId: string) {
  return updateClaimReview(claimId, "IN_REVIEW", false);
}

export async function approveClaim(claimId: string) {
  return updateClaimReview(claimId, "APPROVED", true);
}

export async function createPlaybook(input: unknown) {
  const values = playbookInputSchema.parse(input);
  const service = await context();
  if (values.scope === "GLOBAL")
    throw new MemoryDomainError("Global playbooks require trusted governance.", "AUTHORIZATION");
  if (values.scope === "BUSINESS") {
    if (!values.businessId)
      throw new MemoryDomainError("Business-scoped playbooks require a business.", "VALIDATION");
    await assertBusiness(service, values.businessId);
  }
  if (values.scope === "TENANT" && values.businessId)
    throw new MemoryDomainError("Tenant scope cannot name a business.", "VALIDATION");
  const { data, error } = await service.client
    .from("playbooks")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId ?? null,
      scope: values.scope,
      title: values.title,
      description: values.description ?? null,
      version: values.version,
      business_types: toJson(values.businessTypes),
      channels: toJson(values.channels),
      prerequisites: toJson(values.prerequisites),
      required_information: toJson(values.requiredInformation),
      recommended_actions: toJson(values.recommendedActions),
      prohibited_actions: toJson(values.prohibitedActions),
      success_metrics: toJson(values.successMetrics),
      scale_conditions: toJson(values.scaleConditions),
      stop_conditions: toJson(values.stopConditions),
      exceptions: toJson(values.exceptions),
      confidence: values.confidence,
      applicability: toJson(values.applicability),
      review_due_at: values.reviewDueAt ?? null,
      expires_at: values.expiresAt ?? null,
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "playbook.created", "playbook", data.id);
  return data;
}

const playbookUpdateSchema = z.object({
  playbookId: uuidSchema,
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  version: z.string().trim().min(1).max(120).optional(),
  businessTypes: z.array(z.string().trim().min(1).max(160)).optional(),
  channels: z.array(z.string().trim().min(1).max(160)).optional(),
  prerequisites: z.array(z.string().trim().min(1).max(1000)).optional(),
  requiredInformation: z.array(z.string().trim().min(1).max(1000)).optional(),
  recommendedActions: z.array(z.string().trim().min(1).max(1000)).optional(),
  prohibitedActions: z.array(z.string().trim().min(1).max(1000)).optional(),
  successMetrics: z.array(z.string().trim().min(1).max(1000)).optional(),
  scaleConditions: z.array(z.string().trim().min(1).max(1000)).optional(),
  stopConditions: z.array(z.string().trim().min(1).max(1000)).optional(),
  exceptions: z.array(z.string().trim().min(1).max(1000)).optional(),
  confidence: confidenceSchema.optional(),
  applicability: plainObjectSchema.optional(),
});

export async function updatePlaybook(input: unknown) {
  const values = playbookUpdateSchema.parse(input);
  const service = await context();
  const { data, error } = await service.client
    .from("playbooks")
    .update({
      ...(values.title !== undefined ? { title: values.title } : {}),
      ...(values.description !== undefined ? { description: values.description } : {}),
      ...(values.version !== undefined ? { version: values.version } : {}),
      ...(values.businessTypes !== undefined
        ? { business_types: toJson(values.businessTypes) }
        : {}),
      ...(values.channels !== undefined ? { channels: toJson(values.channels) } : {}),
      ...(values.prerequisites !== undefined
        ? { prerequisites: toJson(values.prerequisites) }
        : {}),
      ...(values.requiredInformation !== undefined
        ? { required_information: toJson(values.requiredInformation) }
        : {}),
      ...(values.recommendedActions !== undefined
        ? { recommended_actions: toJson(values.recommendedActions) }
        : {}),
      ...(values.prohibitedActions !== undefined
        ? { prohibited_actions: toJson(values.prohibitedActions) }
        : {}),
      ...(values.successMetrics !== undefined
        ? { success_metrics: toJson(values.successMetrics) }
        : {}),
      ...(values.scaleConditions !== undefined
        ? { scale_conditions: toJson(values.scaleConditions) }
        : {}),
      ...(values.stopConditions !== undefined
        ? { stop_conditions: toJson(values.stopConditions) }
        : {}),
      ...(values.exceptions !== undefined ? { exceptions: toJson(values.exceptions) } : {}),
      ...(values.confidence !== undefined ? { confidence: values.confidence } : {}),
      ...(values.applicability !== undefined
        ? { applicability: toJson(values.applicability) }
        : {}),
      updated_by: service.userId,
    })
    .eq("id", values.playbookId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The playbook is not available for editing.", "NOT_FOUND");
  await audit(service, "playbook.updated", "playbook", data.id);
  return data;
}

export async function addPlaybookStep(input: {
  playbookId: string;
  stepOrder: number;
  title?: string;
  instruction: string;
  guardrails?: string;
  conditions?: readonly string[];
  requiredInputs?: readonly string[];
  expectedOutputs?: readonly string[];
  failureConditions?: readonly string[];
}) {
  uuidSchema.parse(input.playbookId);
  if (!Number.isInteger(input.stepOrder) || input.stepOrder < 1 || !input.instruction.trim()) {
    throw new MemoryDomainError(
      "A positive step order and instruction are required.",
      "VALIDATION",
    );
  }
  const service = await context();
  const { data, error } = await service.client
    .from("playbook_steps")
    .insert({
      playbook_id: input.playbookId,
      step_order: input.stepOrder,
      title: input.title?.trim() || "Untitled step",
      instruction: input.instruction.trim(),
      guardrails: input.guardrails?.trim() || null,
      conditions: toJson(input.conditions ?? []),
      required_inputs: toJson(input.requiredInputs ?? []),
      expected_outputs: toJson(input.expectedOutputs ?? []),
      failure_conditions: toJson(input.failureConditions ?? []),
      created_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "playbook.step_added", "playbook", input.playbookId);
  return data;
}

async function updatePlaybookReview(
  playbookId: string,
  reviewStatus: ReviewStatus,
  managerOnly: boolean,
) {
  uuidSchema.parse(playbookId);
  const service = await context(managerOnly);
  const { data, error } = await service.client
    .from("playbooks")
    .update({ review_status: reviewStatus, updated_by: service.userId })
    .eq("id", playbookId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The playbook is not available for review.", "NOT_FOUND");
  await audit(
    service,
    reviewStatus === "APPROVED" ? "playbook.approved" : "playbook.submitted_for_review",
    "playbook",
    data.id,
  );
  return data;
}

export async function submitPlaybookForReview(playbookId: string) {
  return updatePlaybookReview(playbookId, "IN_REVIEW", false);
}

export async function approvePlaybook(playbookId: string) {
  return updatePlaybookReview(playbookId, "APPROVED", true);
}

export async function createBusiness(input: {
  name: string;
  slug: string;
  description?: string;
  industry?: string;
  websiteUrl?: string;
}) {
  const values = z
    .object({
      name: z.string().trim().min(1).max(160),
      slug: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .max(100),
      description: z.string().trim().max(4000).optional(),
      industry: z.string().trim().max(160).optional(),
      websiteUrl: z.url().max(2000).optional(),
    })
    .parse(input);
  const service = await context(true);
  const businessId = randomUUID();
  const { error: insertError } = await service.client.from("businesses").insert({
    id: businessId,
    tenant_id: service.tenantId,
    name: values.name,
    slug: values.slug,
    description: values.description ?? null,
    industry: values.industry ?? null,
    website_url: values.websiteUrl ?? null,
    created_by: service.userId,
    updated_by: service.userId,
  });
  if (insertError) databaseError();

  // The business-scoped SELECT policy becomes true only after the insert trigger
  // commits the creator's business membership, so read the row in a second request.
  const { data, error: selectError } = await service.client
    .from("businesses")
    .select()
    .eq("id", businessId)
    .eq("tenant_id", service.tenantId)
    .single();
  if (selectError || !data) databaseError();
  await audit(service, "business.created", "business", data.id);
  return data;
}

const businessFactSchema = z.object({
  businessId: uuidSchema,
  category: z.string().trim().min(1).max(120).default("GENERAL"),
  factKey: z.string().trim().min(1).max(160),
  label: z.string().trim().min(1).max(160),
  statement: z.string().trim().min(1).max(4000),
  confidence: confidenceSchema,
  confidenceBasis: z.string().trim().min(1).max(1000),
  value: plainObjectSchema.default({}),
  verificationMethod: z.string().trim().min(1).max(300),
  origin: z.string().trim().min(1).max(300).default("MANUAL_ENTRY"),
  sourceVersionId: uuidSchema.optional(),
  applicability: plainObjectSchema.default({}),
  reviewDueAt: z.iso.datetime().optional(),
  expiresAt: z.iso.datetime().optional(),
  validFrom: z.iso.datetime().optional(),
  validUntil: z.iso.datetime().optional(),
});

export async function addBusinessFact(input: unknown) {
  const values = businessFactSchema.parse(input);
  const service = await context(true);
  await assertBusiness(service, values.businessId);
  const { data, error } = await service.client
    .from("business_facts")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId,
      category: values.category,
      fact_key: values.factKey,
      label: values.label,
      statement: values.statement,
      value: toJson(values.value),
      confidence: values.confidence,
      confidence_basis: values.confidenceBasis,
      verification_method: values.verificationMethod,
      origin: values.origin,
      source_version_id: values.sourceVersionId ?? null,
      evidence_quality: values.sourceVersionId ? "SOURCE_SUPPORTED" : "OBSERVATIONAL",
      review_status: "APPROVED",
      applicability: toJson(values.applicability),
      review_due_at: values.reviewDueAt ?? null,
      expires_at: values.expiresAt ?? null,
      confirmed_at: new Date().toISOString(),
      confirmed_by: service.userId,
      valid_from: values.validFrom ?? null,
      valid_until: values.validUntil ?? null,
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "business_fact.created", "business_fact", data.id);
  return data;
}

export async function supersedeBusinessFact(input: {
  previousFactId: string;
  replacementCategory: string;
  replacementFactKey: string;
  replacementLabel: string;
  replacementStatement: string;
  replacementConfidence: number;
  replacementConfidenceBasis: string;
  replacementValue: Record<string, unknown>;
  replacementVerificationMethod: string;
  replacementSourceVersionId?: string;
  reason?: string;
}) {
  uuidSchema.parse(input.previousFactId);
  confidenceSchema.parse(input.replacementConfidence);
  const service = await context(true);
  const { data, error } = await service.client.rpc("supersede_business_fact", {
    previous_fact_id: input.previousFactId,
    replacement_category: input.replacementCategory.trim(),
    replacement_fact_key: input.replacementFactKey.trim(),
    replacement_label: input.replacementLabel.trim(),
    replacement_statement: input.replacementStatement.trim(),
    replacement_value: toJson(plainObjectSchema.parse(input.replacementValue)),
    replacement_confidence: input.replacementConfidence,
    replacement_confidence_basis: input.replacementConfidenceBasis.trim(),
    replacement_verification_method: input.replacementVerificationMethod.trim(),
    ...(input.replacementSourceVersionId
      ? { replacement_source_version_id: input.replacementSourceVersionId }
      : {}),
    supersession_reason: input.reason?.trim() || "Updated confirmed business fact.",
  });
  if (error || !data) databaseError();
  // The database RPC records the atomic safe audit row with no fact content.
  return data;
}

const businessHypothesisSchema = z.object({
  businessId: uuidSchema,
  label: z.string().trim().min(1).max(160),
  statement: z.string().trim().min(1).max(4000),
  verificationPlan: z.string().trim().min(1).max(4000),
  hypothesisType: z.string().trim().min(1).max(120).default("GENERAL"),
  rationale: z.string().trim().min(1).max(4000),
  evidenceRefs: z.array(sourceReferenceSchema).default([]),
  confidence: confidenceSchema.default(0.5),
  confidenceBasis: z.string().trim().max(1000).optional(),
  sourceVersionId: uuidSchema.optional(),
  applicability: plainObjectSchema.default({}),
  reviewDueAt: z.iso.datetime().optional(),
  expiresAt: z.iso.datetime().optional(),
});

export async function createBusinessHypothesis(input: unknown) {
  const values = businessHypothesisSchema.parse(input);
  const service = await context();
  await assertBusiness(service, values.businessId);
  const { data, error } = await service.client
    .from("business_hypotheses")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId,
      label: values.label,
      statement: values.statement,
      hypothesis_type: values.hypothesisType,
      rationale: values.rationale,
      evidence_refs: toJson(values.evidenceRefs),
      verification_plan: values.verificationPlan,
      confidence: values.confidence,
      confidence_basis: values.confidenceBasis ?? null,
      source_version_id: values.sourceVersionId ?? null,
      applicability: toJson(values.applicability),
      review_due_at: values.reviewDueAt ?? null,
      expires_at: values.expiresAt ?? null,
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "business_hypothesis.created", "business_hypothesis", data.id);
  return data;
}

export async function reviewBusinessHypothesis(input: {
  hypothesisId: string;
  reviewStatus: "APPROVED" | "REJECTED";
  reason?: string;
  evidenceRefs?: readonly unknown[];
}) {
  uuidSchema.parse(input.hypothesisId);
  const service = await context(true);
  if (input.reviewStatus === "REJECTED") {
    const { data, error } = await service.client.rpc("transition_memory_state", {
      target_entity_table: "business_hypotheses",
      target_entity_id: input.hypothesisId,
      target_state: "REJECTED",
      transition_reason: input.reason?.trim() || "Manager rejected this business hypothesis.",
      evidence_refs: toJson(input.evidenceRefs ?? []),
      requirements_check: toJson({ review: "manager_rejection" }),
      explicit_confirmation: false,
      replication_count: 0,
    });
    if (error || !data) databaseError("The hypothesis rejection was not accepted.");
    const { data: rejected, error: rejectedError } = await service.client
      .from("business_hypotheses")
      .select()
      .eq("id", input.hypothesisId)
      .maybeSingle();
    if (rejectedError) databaseError();
    if (!rejected)
      throw new MemoryDomainError("The business hypothesis was not found.", "NOT_FOUND");
    await audit(service, "business_hypothesis.reviewed", "business_hypothesis", rejected.id);
    return rejected;
  }
  const { data, error } = await service.client
    .from("business_hypotheses")
    .update({ review_status: input.reviewStatus, updated_by: service.userId })
    .eq("id", input.hypothesisId)
    .select()
    .maybeSingle();
  if (error) databaseError();
  if (!data) throw new MemoryDomainError("The business hypothesis was not found.", "NOT_FOUND");
  await audit(service, "business_hypothesis.reviewed", "business_hypothesis", data.id);
  return data;
}

const lessonDraftSchema = z.object({
  scope: z.enum(["TENANT", "BUSINESS"]).default("TENANT"),
  businessId: uuidSchema.optional(),
  title: z.string().trim().min(1).max(300),
  statement: z.string().trim().min(1).max(4000),
  confidence: confidenceSchema.default(0.5),
  applicability: plainObjectSchema.default({}),
  context: plainObjectSchema.default({}),
  evidenceRefs: z.array(sourceReferenceSchema).default([]),
  replicationCount: z.number().int().min(0).default(0),
  replicationMetadata: plainObjectSchema.default({}),
  reviewDueAt: z.iso.datetime().optional(),
  expiresAt: z.iso.datetime().optional(),
});

export async function createLessonDraft(input: unknown) {
  const values = lessonDraftSchema.parse(input);
  const service = await context();
  if (values.scope === "BUSINESS") {
    if (!values.businessId)
      throw new MemoryDomainError("Business lessons require a business.", "VALIDATION");
    await assertBusiness(service, values.businessId);
  }
  if (values.scope === "TENANT" && values.businessId)
    throw new MemoryDomainError("Tenant lessons cannot name a business.", "VALIDATION");
  const { data, error } = await service.client
    .from("lessons")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId ?? null,
      scope: values.scope,
      title: values.title,
      statement: values.statement,
      memory_state: "OBSERVATION",
      confidence: values.confidence,
      applicability: toJson(values.applicability),
      context: toJson(values.context),
      evidence_refs: toJson(values.evidenceRefs),
      replication_count: values.replicationCount,
      replication_metadata: toJson(values.replicationMetadata),
      review_due_at: values.reviewDueAt ?? null,
      expires_at: values.expiresAt ?? null,
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "lesson.created", "lesson", data.id);
  return data;
}

const decisionRecordSchema = z.object({
  businessId: uuidSchema.optional(),
  title: z.string().trim().min(1).max(300),
  summary: z.string().trim().min(1).max(4000),
  decisionType: z.string().trim().min(1).max(120),
  question: z.string().trim().min(1).max(4000),
  selectedAction: plainObjectSchema,
  alternatives: z.array(z.string().trim().min(1).max(1000)).default([]),
  rationale: z.string().trim().min(1).max(4000),
  evidenceRefs: z.array(sourceReferenceSchema).default([]),
  decisionStatus: z.string().trim().min(1).max(120).default("DRAFT"),
  promptVersionId: uuidSchema.optional(),
  modelVersionId: uuidSchema.optional(),
  confidence: confidenceSchema.default(0.5),
  applicability: plainObjectSchema.default({}),
});

export async function createDecisionRecord(input: unknown) {
  const values = decisionRecordSchema.parse(input);
  const service = await context(true);
  if (values.businessId) await assertBusiness(service, values.businessId);
  const { data, error } = await service.client
    .from("decision_records")
    .insert({
      tenant_id: service.tenantId,
      business_id: values.businessId ?? null,
      title: values.title,
      summary: values.summary,
      decision_type: values.decisionType,
      question: values.question,
      selected_action: toJsonObject(values.selectedAction),
      alternatives: toJson(values.alternatives),
      rationale: values.rationale,
      evidence_refs: toJson(values.evidenceRefs),
      decision_status: values.decisionStatus,
      review_status: "APPROVED",
      prompt_version_id: values.promptVersionId ?? null,
      model_version_id: values.modelVersionId ?? null,
      confidence: values.confidence,
      applicability: toJson(values.applicability),
      created_by: service.userId,
      updated_by: service.userId,
    })
    .select()
    .single();
  if (error || !data) databaseError();
  await audit(service, "decision.created", "decision_record", data.id);
  return data;
}

export async function transitionMemoryState(input: {
  entityTable: EntityTable;
  entityId: string;
  targetState: MemoryState;
  reason: string;
  evidenceRefs?: readonly unknown[];
  requirementsCheck?: Record<string, unknown>;
  explicitConfirmation?: boolean;
  replicationCount?: number;
}) {
  uuidSchema.parse(input.entityId);
  if (!input.reason.trim())
    throw new MemoryDomainError("A transition reason is required.", "VALIDATION");
  const evidenceRefs = z.array(sourceReferenceSchema).parse(input.evidenceRefs ?? []);
  const requirementsCheck = plainObjectSchema.parse(input.requirementsCheck ?? {});
  const replicationCount = z
    .number()
    .int()
    .min(0)
    .parse(input.replicationCount ?? 0);
  if (
    ["LOCAL_LESSON", "REPLICATED_LESSON", "INDUSTRY_CANDIDATE", "GLOBAL_LESSON"].includes(
      input.targetState,
    ) &&
    input.entityTable !== "lessons"
  ) {
    throw new MemoryDomainError(
      "Lesson promotion states apply only to lesson records.",
      "VALIDATION",
    );
  }
  const service = await context(true);
  const { data, error } = await service.client.rpc("transition_memory_state", {
    target_entity_table: input.entityTable,
    target_entity_id: input.entityId,
    target_state: input.targetState,
    transition_reason: input.reason.trim(),
    evidence_refs: toJson(evidenceRefs),
    requirements_check: toJson(requirementsCheck),
    explicit_confirmation: input.explicitConfirmation ?? false,
    replication_count: replicationCount,
  });
  if (error || !data) databaseError("The state transition was not accepted.");
  // The secure PostgreSQL RPC writes the transition history and audit event atomically.
  return data;
}

const archiveTables = [
  "sources",
  "claims",
  "playbooks",
  "business_facts",
  "business_hypotheses",
  "decision_records",
  "lessons",
] as const;

export async function archiveMemoryRecord(input: {
  entityTable: (typeof archiveTables)[number];
  entityId: string;
}) {
  uuidSchema.parse(input.entityId);
  const service = await context(true);
  if (!archiveTables.includes(input.entityTable)) {
    throw new MemoryDomainError("The memory record type cannot be archived here.", "VALIDATION");
  }
  const changes = {
    archived_at: new Date().toISOString(),
    review_status: "ARCHIVED" as const,
    updated_by: service.userId,
  };
  const table = input.entityTable;
  const result = await (async () => {
    switch (table) {
      case "sources":
        return service.client
          .from("sources")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
      case "claims":
        return service.client
          .from("claims")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
      case "playbooks":
        return service.client
          .from("playbooks")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
      case "business_facts":
        return service.client
          .from("business_facts")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
      case "business_hypotheses":
        return service.client
          .from("business_hypotheses")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
      case "decision_records":
        return service.client
          .from("decision_records")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
      case "lessons":
        return service.client
          .from("lessons")
          .update(changes)
          .eq("id", input.entityId)
          .select()
          .maybeSingle();
    }
  })();
  if (result.error) databaseError();
  if (!result.data) throw new MemoryDomainError("The memory record was not found.", "NOT_FOUND");
  await audit(service, "memory.archived", table, input.entityId);
  return result.data;
}
