"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  addPlaybookStep,
  addSourceVersion,
  approveClaim,
  approvePlaybook,
  approveSource,
  archiveMemoryRecord,
  archiveSource,
  attachClaimEvidence,
  createBusiness,
  createBusinessHypothesis,
  createClaim,
  createLessonDraft,
  createPlaybook,
  createSource,
  relateClaims,
  submitClaimForReview,
  submitPlaybookForReview,
  submitSourceForReview,
  transitionMemoryState,
  updateClaim,
  updatePlaybook,
  updateSource,
} from "@/lib/memory/services";
import { evidenceQualityValues, memoryStateValues } from "@/lib/memory/types";
import {
  addBusinessMember,
  changeBusinessMemberRole,
  removeBusinessMember,
} from "@/lib/product-brain/business-membership-service";
import {
  confirmProductFactFromEvidence,
  reviewProductCandidate,
} from "@/lib/product-brain/confirmation-service";
import {
  cancelBusinessWebsiteIngestion,
  ingestBusinessWebsite,
} from "@/lib/product-brain/website-service";
import {
  optionalUtcDateTimeLocal,
  updateUtcDateTimeLocal,
  uuidSchema,
} from "@/lib/memory/validation";

const entityTableSchema = z.enum([
  "claims",
  "playbooks",
  "business_facts",
  "business_hypotheses",
  "decision_records",
  "lessons",
]);
const businessRoleSchema = z.enum(["owner", "admin", "editor", "viewer"]);
const archiveTableSchema = z.enum([
  "sources",
  "claims",
  "playbooks",
  "business_facts",
  "business_hypotheses",
  "decision_records",
  "lessons",
]);
const scopeSchema = z.enum(["TENANT", "BUSINESS"]);
const relationSchema = z.enum(["SUPPORTS", "CONTRADICTS", "QUALIFIES", "DUPLICATES", "SUPERSEDES"]);

function text(data: FormData, name: string): string | undefined {
  const value = data.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
function numberValue(data: FormData, name: string, fallback: number): number {
  const value = text(data, name);
  return value === undefined ? fallback : z.coerce.number().finite().parse(value);
}
function list(data: FormData, name: string): string[] {
  return (text(data, name) ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}
function evidenceReferences(data: FormData): { sourceVersionId: string }[] {
  return list(data, "evidenceRefs").map((sourceVersionId) => ({
    sourceVersionId: uuidSchema.parse(sourceVersionId),
  }));
}
function path(data: FormData, fallback: string): string {
  const value = text(data, "returnPath");
  return value?.startsWith("/app") ? value : fallback;
}
function checked(data: FormData, key: string): boolean {
  return data.get(key) === "true";
}
function sourcePermissions(data: FormData) {
  return {
    storeMetadata: true,
    storeOriginalSummary: true,
    storeShortExcerpt: checked(data, "storeShortExcerpt"),
    storeFullText: checked(data, "storeFullText"),
    createEmbeddings: checked(data, "createEmbeddings"),
    fineTune: checked(data, "fineTune"),
    redistribute: checked(data, "redistribute"),
    commercialInternalUse: checked(data, "commercialInternalUse"),
  };
}

export async function createBusinessAction(data: FormData) {
  const business = await createBusiness({
    name: text(data, "name") ?? "",
    slug: text(data, "slug") ?? "",
    description: text(data, "description"),
    industry: text(data, "industry"),
    websiteUrl: text(data, "websiteUrl"),
  });
  redirect(`/app/businesses/${business.id}`);
}
export async function createSourceAction(data: FormData) {
  await createSource({
    scope: scopeSchema.parse(text(data, "scope") ?? "TENANT"),
    businessId: text(data, "businessId"),
    sourceType: text(data, "sourceType") ?? "OTHER",
    rightsStatus: text(data, "rightsStatus") ?? "UNKNOWN",
    title: text(data, "title") ?? "",
    authorName: text(data, "authorName"),
    publisher: text(data, "publisher"),
    canonicalUrl: text(data, "canonicalUrl"),
    externalReference: text(data, "externalReference"),
    attribution: text(data, "attribution"),
    permittedUse: text(data, "permittedUse"),
    rightsNotes: text(data, "rightsNotes"),
    rightsExpiresAt: optionalUtcDateTimeLocal(text(data, "rightsExpiresAt")),
    sourcePermissions: sourcePermissions(data),
    summary: text(data, "summary"),
  });
  revalidatePath("/app/knowledge/sources");
}
export async function updateSourceAction(data: FormData) {
  await updateSource({
    sourceId: uuidSchema.parse(text(data, "sourceId")),
    title: text(data, "title"),
    publisher: text(data, "publisher"),
    canonicalUrl: text(data, "canonicalUrl"),
    externalReference: text(data, "externalReference"),
    attribution: text(data, "attribution"),
    permittedUse: text(data, "permittedUse"),
    rightsNotes: text(data, "rightsNotes"),
    rightsStatus: text(data, "rightsStatus"),
    rightsExpiresAt: updateUtcDateTimeLocal(
      text(data, "rightsExpiresAt"),
      text(data, "originalRightsExpiresAt"),
    ),
    sourcePermissions: sourcePermissions(data),
    summary: text(data, "summary"),
  });
  revalidatePath("/app/knowledge/sources");
}
export async function addSourceVersionAction(data: FormData) {
  await addSourceVersion({
    sourceId: uuidSchema.parse(text(data, "sourceId")),
    versionLabel: text(data, "versionLabel") ?? "",
    locator: text(data, "locator"),
    notes: text(data, "notes"),
  });
  revalidatePath("/app/knowledge/sources");
}
export async function submitSourceAction(data: FormData) {
  await submitSourceForReview(uuidSchema.parse(text(data, "sourceId")));
  revalidatePath("/app/knowledge/sources");
}
export async function approveSourceAction(data: FormData) {
  await approveSource(uuidSchema.parse(text(data, "sourceId")));
  revalidatePath("/app/knowledge/sources");
}

export async function createClaimAction(data: FormData) {
  await createClaim({
    scope: scopeSchema.parse(text(data, "scope") ?? "TENANT"),
    businessId: text(data, "businessId"),
    statement: text(data, "statement") ?? "",
    confidence: numberValue(data, "confidence", 0.5),
    confidenceBasis: text(data, "confidenceBasis"),
    conditions: list(data, "conditions"),
    exceptions: list(data, "exceptions"),
  });
  revalidatePath("/app/knowledge/claims");
}
export async function updateClaimAction(data: FormData) {
  await updateClaim({
    claimId: uuidSchema.parse(text(data, "claimId")),
    statement: text(data, "statement"),
    confidence: numberValue(data, "confidence", 0.5),
    confidenceBasis: text(data, "confidenceBasis"),
    conditions: list(data, "conditions"),
    exceptions: list(data, "exceptions"),
  });
  revalidatePath("/app/knowledge/claims");
}
export async function attachClaimEvidenceAction(data: FormData) {
  await attachClaimEvidence({
    claimId: uuidSchema.parse(text(data, "claimId")),
    sourceId: text(data, "sourceId"),
    sourceVersionId: text(data, "sourceVersionId"),
    relationship: relationSchema.parse(text(data, "relationship") ?? "SUPPORTS"),
    evidenceQuality: z
      .enum(evidenceQualityValues)
      .parse(text(data, "evidenceQuality") ?? "SOURCE_SUPPORTED"),
    confidence: numberValue(data, "evidenceConfidence", 0.5),
    locationNote: text(data, "locationNote"),
    notes: text(data, "notes"),
  });
  revalidatePath("/app/knowledge/claims");
}
export async function relateClaimsAction(data: FormData) {
  await relateClaims({
    claimId: uuidSchema.parse(text(data, "claimId")),
    relatedClaimId: uuidSchema.parse(text(data, "relatedClaimId")),
    relationship: relationSchema.parse(text(data, "relationship") ?? "CONTRADICTS"),
    notes: text(data, "notes"),
  });
  revalidatePath("/app/knowledge/claims");
}
export async function submitClaimAction(data: FormData) {
  await submitClaimForReview(uuidSchema.parse(text(data, "claimId")));
  revalidatePath("/app/knowledge/claims");
}
export async function approveClaimAction(data: FormData) {
  await approveClaim(uuidSchema.parse(text(data, "claimId")));
  revalidatePath("/app/knowledge/claims");
}

const playbookFields = (data: FormData) => ({
  version: text(data, "version") ?? "1.0.0",
  businessTypes: list(data, "businessTypes"),
  channels: list(data, "channels"),
  prerequisites: list(data, "prerequisites"),
  requiredInformation: list(data, "requiredInformation"),
  recommendedActions: list(data, "recommendedActions"),
  prohibitedActions: list(data, "prohibitedActions"),
  successMetrics: list(data, "successMetrics"),
  scaleConditions: list(data, "scaleConditions"),
  stopConditions: list(data, "stopConditions"),
  exceptions: list(data, "exceptions"),
});
export async function createPlaybookAction(data: FormData) {
  await createPlaybook({
    scope: scopeSchema.parse(text(data, "scope") ?? "TENANT"),
    businessId: text(data, "businessId"),
    title: text(data, "title") ?? "",
    description: text(data, "description"),
    confidence: numberValue(data, "confidence", 0.5),
    ...playbookFields(data),
  });
  revalidatePath("/app/knowledge/playbooks");
}
export async function updatePlaybookAction(data: FormData) {
  await updatePlaybook({
    playbookId: uuidSchema.parse(text(data, "playbookId")),
    title: text(data, "title"),
    description: text(data, "description"),
    ...playbookFields(data),
  });
  revalidatePath("/app/knowledge/playbooks");
}
export async function addPlaybookStepAction(data: FormData) {
  await addPlaybookStep({
    playbookId: uuidSchema.parse(text(data, "playbookId")),
    stepOrder: z.coerce.number().int().positive().parse(text(data, "stepOrder")),
    title: text(data, "title"),
    instruction: text(data, "instruction") ?? "",
    guardrails: text(data, "guardrails"),
    conditions: list(data, "conditions"),
    requiredInputs: list(data, "requiredInputs"),
    expectedOutputs: list(data, "expectedOutputs"),
    failureConditions: list(data, "failureConditions"),
  });
  revalidatePath("/app/knowledge/playbooks");
}
export async function submitPlaybookAction(data: FormData) {
  await submitPlaybookForReview(uuidSchema.parse(text(data, "playbookId")));
  revalidatePath("/app/knowledge/playbooks");
}
export async function approvePlaybookAction(data: FormData) {
  await approvePlaybook(uuidSchema.parse(text(data, "playbookId")));
  revalidatePath("/app/knowledge/playbooks");
}

export async function createBusinessHypothesisAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  await createBusinessHypothesis({
    businessId,
    label: text(data, "label") ?? "",
    statement: text(data, "statement") ?? "",
    hypothesisType: text(data, "hypothesisType") ?? "GENERAL",
    rationale: text(data, "rationale") ?? "",
    verificationPlan: text(data, "verificationPlan") ?? "",
    confidence: numberValue(data, "confidence", 0.5),
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}
export async function createLessonDraftAction(data: FormData) {
  const businessId = text(data, "businessId");
  await createLessonDraft({
    scope: scopeSchema.parse(text(data, "scope") ?? (businessId ? "BUSINESS" : "TENANT")),
    businessId,
    title: text(data, "title") ?? "",
    statement: text(data, "statement") ?? "",
    context: {},
    evidenceRefs: evidenceReferences(data),
    replicationCount: numberValue(data, "replicationCount", 0),
    replicationMetadata: {
      reviewedReplication: text(data, "reviewedReplication") === "true",
    },
  });
  revalidatePath(path(data, businessId ? `/app/businesses/${businessId}/memory` : "/app"));
}
export async function transitionMemoryStateAction(data: FormData) {
  await transitionMemoryState({
    entityTable: entityTableSchema.parse(text(data, "entityTable") ?? "claims"),
    entityId: uuidSchema.parse(text(data, "entityId")),
    targetState: z.enum(memoryStateValues).parse(text(data, "targetState") ?? "STALE"),
    reason: text(data, "reason") ?? "Manual review.",
    explicitConfirmation: text(data, "explicitConfirmation") === "true",
    evidenceRefs: evidenceReferences(data),
    requirementsCheck: {
      reviewedReplication: text(data, "reviewedReplication") === "true",
    },
    replicationCount: numberValue(data, "replicationCount", 0),
  });
  revalidatePath(path(data, "/app"));
}
export async function archiveMemoryRecordAction(data: FormData) {
  const entityTable = archiveTableSchema.parse(text(data, "entityTable"));
  const entityId = uuidSchema.parse(text(data, "entityId"));
  if (entityTable === "sources") await archiveSource(entityId);
  else await archiveMemoryRecord({ entityTable, entityId });
  revalidatePath(path(data, "/app"));
}

export async function reviewProductCandidateAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  const disposition = z
    .enum(["CONFIRM", "CORRECT", "REJECT", "LEAVE_UNKNOWN"])
    .parse(text(data, "disposition"));
  const correctedText = text(data, "correctedValue");
  let correctedValue: Readonly<Record<string, unknown>> | undefined;
  if (correctedText) {
    const parsed: unknown = JSON.parse(correctedText);
    correctedValue = z.record(z.string(), z.unknown()).parse(parsed);
  }
  await reviewProductCandidate({
    candidateId: uuidSchema.parse(text(data, "candidateId")),
    disposition,
    correctedValue,
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}

export async function confirmProductFactAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  await confirmProductFactFromEvidence({
    evidenceId: uuidSchema.parse(text(data, "evidenceId")),
    factKey: z.string().trim().min(1).max(200).parse(text(data, "factKey")),
    label: z.string().trim().min(1).max(300).parse(text(data, "label")),
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}

export async function addBusinessMemberAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  await addBusinessMember({
    businessId,
    userId: uuidSchema.parse(text(data, "userId")),
    role: businessRoleSchema.parse(text(data, "role")),
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}

export async function changeBusinessMemberRoleAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  await changeBusinessMemberRole({
    businessId,
    userId: uuidSchema.parse(text(data, "userId")),
    role: businessRoleSchema.parse(text(data, "role")),
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}

export async function removeBusinessMemberAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  await removeBusinessMember({
    businessId,
    userId: uuidSchema.parse(text(data, "userId")),
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}

export async function ingestBusinessWebsiteAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  if (!checked(data, "termsAcknowledged") || !checked(data, "robotsAllowed")) {
    throw new Error("Website terms and robots.txt permission must be acknowledged.");
  }
  await ingestBusinessWebsite({
    businessId,
    canonicalUrl: z.url().parse(text(data, "canonicalUrl")),
    idempotencyKey: uuidSchema.parse(text(data, "idempotencyKey")),
    maxPages: z.coerce
      .number()
      .int()
      .min(1)
      .max(25)
      .parse(text(data, "maxPages") ?? "15"),
    termsAcknowledged: true,
    robotsAllowed: true,
  });
  revalidatePath(`/app/businesses/${businessId}/memory`);
}

export async function cancelBusinessWebsiteIngestionAction(data: FormData) {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  await cancelBusinessWebsiteIngestion(uuidSchema.parse(text(data, "runId")));
  revalidatePath(`/app/businesses/${businessId}/memory`);
}
