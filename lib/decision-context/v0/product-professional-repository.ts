import "server-only";

import {
  createTrustedProductContextBuilder,
  type CanonicalProductContextStore,
} from "@/lib/product-brain/v0.1.1/context-builder.mjs";
import {
  buildCanonicalRoutePlan,
  type CanonicalRoutePlan,
} from "@/lib/product-brain/professional-routing";

import { canonicalJson } from "./canonical";
import {
  DecisionEvidenceAuthorityError,
  type EvidenceRecord,
  type ProductDecisionContext,
  type RequestedUse,
} from "./contract";

interface ReadError {
  readonly message: string;
  readonly code?: string;
}

interface ReadResult {
  readonly data: unknown;
  readonly error: ReadError | null;
}

export interface DecisionContextReadQuery extends PromiseLike<ReadResult> {
  eq(column: string, value: unknown): DecisionContextReadQuery;
  in(column: string, values: readonly unknown[]): DecisionContextReadQuery;
  order(column: string, options?: Readonly<{ ascending?: boolean }>): DecisionContextReadQuery;
  range(from: number, to: number): DecisionContextReadQuery;
  maybeSingle(): PromiseLike<ReadResult>;
}

interface DecisionContextReadBuilder {
  select(columns: string): DecisionContextReadQuery;
}

type DecisionContextReadTable =
  | "businesses"
  | "business_memberships"
  | "tenant_memberships"
  | "business_facts"
  | "business_hypotheses"
  | "business_directives"
  | "business_unknowns"
  | "decision_records"
  | "business_evidence"
  | "business_fact_evidence"
  | "professional_brain_releases"
  | "claims"
  | "claim_evidence"
  | "claim_relationships"
  | "memory_records"
  | "source_versions"
  | "sources";

export interface DecisionContextReadClient {
  from(table: DecisionContextReadTable): DecisionContextReadBuilder;
}

export interface ProductProfessionalRepositoryInput {
  readonly actorId: string;
  readonly businessId: string;
  readonly task: string;
  readonly query: string;
  readonly requestedUses: readonly RequestedUse[];
  readonly structuredSignals: Readonly<Record<string, unknown>>;
}

const PAGE_SIZE = 1_000;
const MAX_ROWS_PER_TABLE = 10_000;
const ID_CHUNK_SIZE = 200;
const SHA256 = /^[a-f0-9]{64}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const usableEvidenceQualities = new Set([
  "SOURCE_SUPPORTED",
  "EXPERT_REVIEWED",
  "OBSERVATIONAL",
  "EXPERIMENT_SUPPORTED",
  "REPLICATED",
]);

type Row = Readonly<Record<string, unknown>>;

function readError(code: string, message: string, error?: ReadError | null): never {
  throw new DecisionEvidenceAuthorityError(code, `${message}${error ? `: ${error.message}` : ""}`);
}

function rows(value: unknown, label: string): readonly Row[] {
  if (
    !Array.isArray(value) ||
    value.some((row) => row === null || typeof row !== "object" || Array.isArray(row))
  ) {
    readError("PRODUCT_PROFESSIONAL_ROW_INVALID", `${label} did not return database rows.`);
  }
  return value as readonly Row[];
}

function objectValue(value: unknown): Row {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Row) : {};
}

function stringArray(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function idOf(row: Row): string {
  return String(row.id ?? row.record_id ?? row.evidence_item_id ?? "");
}

function currentAt(value: unknown, nowMs: number): boolean {
  return typeof value !== "string" || !value || Date.parse(value) > nowMs;
}

function activeRow(row: Row, nowMs: number): boolean {
  return (
    row.archived_at === null &&
    currentAt(row.expires_at, nowMs) &&
    currentAt(row.valid_until, nowMs)
  );
}

function reviewed(row: Row): boolean {
  return String(row.review_status ?? "").toUpperCase() === "APPROVED";
}

function evidenceQualityUsable(value: unknown): boolean {
  return usableEvidenceQualities.has(String(value ?? "").toUpperCase());
}

function rightsUsable(value: unknown): boolean {
  const status = String(value ?? "").toUpperCase();
  return status.length > 0 && !["UNKNOWN", "RESTRICTED"].includes(status);
}

async function readAll(
  client: DecisionContextReadClient,
  table: DecisionContextReadTable,
  filters: (query: DecisionContextReadQuery) => DecisionContextReadQuery = (query) => query,
  orderColumns: readonly string[] = ["id"],
): Promise<readonly Row[]> {
  const result: Row[] = [];
  for (let offset = 0; offset <= MAX_ROWS_PER_TABLE; offset += PAGE_SIZE) {
    let query = filters(client.from(table).select("*"));
    if (orderColumns.length === 1 && orderColumns[0] === "id") {
      query = query.order("id", { ascending: true });
    } else {
      for (const column of orderColumns) query = query.order(column, { ascending: true });
    }
    query = query.range(offset, offset + PAGE_SIZE - 1);
    const pageResult = await query;
    if (pageResult.error) {
      readError(
        "PRODUCT_PROFESSIONAL_READ_FAILED",
        `Read-only ${table} retrieval failed`,
        pageResult.error,
      );
    }
    const page = rows(pageResult.data, table);
    if (result.length + page.length > MAX_ROWS_PER_TABLE) {
      readError(
        "PRODUCT_PROFESSIONAL_READ_LIMIT_EXCEEDED",
        `${table} exceeded the fail-closed read ceiling.`,
      );
    }
    result.push(...page);
    if (page.length < PAGE_SIZE) return result;
  }
  readError(
    "PRODUCT_PROFESSIONAL_READ_LIMIT_EXCEEDED",
    `${table} exceeded the fail-closed read ceiling.`,
  );
}

async function readByIds(
  client: DecisionContextReadClient,
  table: DecisionContextReadTable,
  column: string,
  ids: readonly string[],
): Promise<readonly Row[]> {
  const uniqueIds = [...new Set(ids.filter(Boolean))].sort();
  const result: Row[] = [];
  for (let index = 0; index < uniqueIds.length; index += ID_CHUNK_SIZE) {
    const chunk = uniqueIds.slice(index, index + ID_CHUNK_SIZE);
    result.push(...(await readAll(client, table, (query) => query.in(column, chunk))));
  }
  return result;
}

async function readSingle(
  client: DecisionContextReadClient,
  table: DecisionContextReadTable,
  filters: (query: DecisionContextReadQuery) => DecisionContextReadQuery,
): Promise<Row | null> {
  const result = await filters(client.from(table).select("*")).maybeSingle();
  if (result.error) {
    readError(
      "PRODUCT_PROFESSIONAL_READ_FAILED",
      `Read-only ${table} retrieval failed`,
      result.error,
    );
  }
  if (result.data === null) return null;
  if (typeof result.data !== "object" || Array.isArray(result.data)) {
    readError("PRODUCT_PROFESSIONAL_ROW_INVALID", `${table} did not return one database row.`);
  }
  return result.data as Row;
}

function factRecord(row: Row, evidenceIds: readonly string[], nowMs: number): EvidenceRecord {
  const stale = !currentAt(row.expires_at, nowMs) || !currentAt(row.valid_until, nowMs);
  const verification = String(row.verification_method ?? "").toUpperCase();
  return {
    record_id: idOf(row),
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    key: row.fact_key,
    state: row.memory_state,
    value: row.value,
    text: row.statement,
    authority:
      verification === "VERIFIED"
        ? "VERIFIED_FIRST_PARTY"
        : verification === "USER_CONFIRMED"
          ? "VERIFIED_LOCAL"
          : "UNQUALIFIED",
    review_status: "CONFIRMED",
    importance: row.importance,
    freshness: stale ? "STALE" : "CURRENT",
    subject_entity_id: row.subject_entity_id,
    evidence_item_ids: evidenceIds,
  };
}

function hypothesisRecord(row: Row): EvidenceRecord {
  return {
    record_id: idOf(row),
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    key: row.label,
    state: "HYPOTHESIS",
    value: { statement: row.statement, rationale: row.rationale },
    text: row.statement,
    authority: "LOCAL_OBSERVATION",
    review_status: row.review_status,
    importance: row.importance,
    subject_entity_id: row.subject_entity_id,
    expires_at: row.expires_at,
  };
}

function directiveRecord(row: Row): EvidenceRecord {
  const type = String(row.directive_type ?? "");
  const priority = Number(row.priority ?? 1);
  return {
    record_id: idOf(row),
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    key: type,
    state: "DIRECTIVE",
    directive_type: type,
    value: { statement: row.statement, value: row.value },
    importance: priority >= 4 ? "CRITICAL" : priority === 3 ? "HIGH" : "MEDIUM",
    blocking: ["CONSTRAINT", "PROHIBITION", "BUDGET_POLICY", "APPROVAL_POLICY"].includes(type),
  };
}

function unknownRecord(row: Row): EvidenceRecord {
  const importance = Number(row.importance ?? 1);
  return {
    record_id: idOf(row),
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    key: row.category,
    state: "UNKNOWN",
    value: row.question,
    question: row.question,
    status: row.status,
    importance: importance >= 4 ? "CRITICAL" : importance === 3 ? "HIGH" : "MEDIUM",
    blocking: row.blocks_decisions === true || importance >= 3,
    blocks_decisions: row.blocks_decisions,
    archived_at: row.archived_at,
    resolved: row.resolved_by_fact_id !== null,
  };
}

function decisionRecord(row: Row): EvidenceRecord {
  return {
    record_id: idOf(row),
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    key: row.title,
    state: "DECISION",
    value: {
      summary: row.summary,
      question: row.question,
      rationale: row.rationale,
      selected_action: row.selected_action,
    },
    text: `${String(row.title ?? "")} ${String(row.summary ?? "")} ${String(row.rationale ?? "")}`,
    review_status: row.review_status,
    expires_at: row.expires_at,
  };
}

function businessEvidenceRecord(row: Row, nowMs: number): EvidenceRecord {
  const stale = !currentAt(row.expires_at, nowMs);
  return {
    evidence_item_id: idOf(row),
    tenant_id: row.tenant_id,
    business_id: row.business_id,
    evidence_kind: row.evidence_kind,
    evidence_status: "QUALIFIED",
    qualified: !stale,
    rights_allowed: true,
    claim_authority: row.evidence_kind === "USER_CORRECTION" ? "USER_CONFIRMED" : "VERIFIED",
    stale,
    source_version_id: row.source_version_id,
    reviewer_id: row.reviewer_id,
    reviewed_at: row.reviewed_at,
  };
}

function routeValues(row: Row, field: string): readonly string[] {
  const applicability = objectValue(row.applicability);
  return stringArray(applicability[field]);
}

function routeCompatible(row: Row, routePlan: CanonicalRoutePlan): boolean {
  const problems = new Set(routeValues(row, "problem_types").map((value) => value.toUpperCase()));
  const routes = new Set(routeValues(row, "route_ids"));
  const lanes = routeValues(row, "lane_ids");
  const allowedLanes = new Set(Object.values(routePlan.roles).flat());
  return (
    lanes.length > 0 &&
    lanes.every((laneId) => allowedLanes.has(laneId)) &&
    routePlan.problem_types.some((problem) => problems.has(problem.toUpperCase())) &&
    routePlan.route_ids.some((routeId) => routes.has(routeId))
  );
}

function approvedMemory(row: Row | undefined, nowMs: number): boolean {
  return (
    row !== undefined &&
    reviewed(row) &&
    !["REJECTED", "STALE"].includes(String(row.memory_state ?? "").toUpperCase()) &&
    activeRow(row, nowMs)
  );
}

function sourceUsable(source: Row, nowMs: number): boolean {
  return (
    source.scope === "GLOBAL" &&
    reviewed(source) &&
    source.archived_at === null &&
    rightsUsable(source.rights_status) &&
    currentAt(source.rights_expires_at, nowMs)
  );
}

function sourceVersionUsable(version: Row | undefined, nowMs: number): boolean {
  return (
    version === undefined ||
    (version.archived_at === null &&
      (typeof version.effective_from !== "string" || Date.parse(version.effective_from) <= nowMs) &&
      currentAt(version.effective_until, nowMs))
  );
}

function professionalEvidenceRecord(
  row: Row,
  source: Row,
  sourceVersion: Row | undefined,
): EvidenceRecord {
  return {
    evidence_item_id: idOf(row),
    tenant_id: null,
    business_id: null,
    scope: "GLOBAL",
    evidence_status: "QUALIFIED",
    qualified: true,
    rights_allowed: true,
    stale: false,
    source_id: source.id,
    source_version_id: sourceVersion?.id ?? row.source_version_id ?? null,
    rights_status: source.rights_status,
    evidence_quality: row.evidence_quality,
  };
}

function professionalClaim(
  row: Row,
  memory: Row | undefined,
  title: string,
  evidenceIds: readonly string[],
  routePlan: CanonicalRoutePlan,
  nowMs: number,
): EvidenceRecord {
  const applicability = objectValue(row.applicability);
  const reviewEligible =
    reviewed(row) &&
    evidenceQualityUsable(row.evidence_quality) &&
    !["REJECTED", "STALE"].includes(String(row.memory_state ?? "").toUpperCase()) &&
    activeRow(row, nowMs) &&
    approvedMemory(memory, nowMs);
  const qualificationStatus = !reviewEligible
    ? "REVIEW_BLOCKED"
    : evidenceIds.length === 0
      ? "EVIDENCE_BLOCKED"
      : routeCompatible(row, routePlan)
        ? "QUALIFIED"
        : "ROUTE_BLOCKED";
  return {
    record_id: idOf(row),
    tenant_id: null,
    business_id: null,
    scope: "GLOBAL",
    key: title,
    state: row.memory_state,
    value: row.statement,
    text: row.statement,
    qualification_status: qualificationStatus,
    contradiction_status: "CLEAR",
    problem_types: routeValues(row, "problem_types"),
    lane_ids: routeValues(row, "lane_ids"),
    route_ids: routeValues(row, "route_ids"),
    applicability,
    evidence_item_ids: evidenceIds,
    expires_at: row.expires_at,
  };
}

function relationshipRecord(row: Row): EvidenceRecord {
  return {
    relationship_id: idOf(row),
    stored_source_record_id: row.claim_id,
    stored_target_record_id: row.related_claim_id,
    source_record_id: row.claim_id,
    target_record_id: row.related_claim_id,
    relationship: row.relationship,
    conditions: row.conditions ?? null,
    exceptions: row.exceptions ?? null,
  };
}

function stableRows<T extends Row>(items: readonly T[]): readonly T[] {
  return [...items].sort((left, right) => {
    const idDifference = idOf(left).localeCompare(idOf(right));
    return idDifference || canonicalJson(left).localeCompare(canonicalJson(right));
  });
}

/**
 * Concrete Candidate.6-compatible Product/Professional reader. Every query is
 * an authenticated `select`; RLS and explicit membership rows are both
 * required before private or global evidence can enter the context.
 */
export function createProductProfessionalRepository(
  client: DecisionContextReadClient,
  options: Readonly<{ clock?: () => string }> = {},
): Readonly<{
  loadProductDecisionContext(
    input: ProductProfessionalRepositoryInput,
  ): Promise<ProductDecisionContext>;
}> {
  return Object.freeze({
    async loadProductDecisionContext(input): Promise<ProductDecisionContext> {
      const constructedAt = (options.clock ?? (() => new Date().toISOString()))();
      const nowMs = Date.parse(constructedAt);
      if (!Number.isFinite(nowMs)) {
        readError(
          "DECISION_CONTEXT_CLOCK_INVALID",
          "Decision Context clock is not an ISO timestamp.",
        );
      }

      const business = await readSingle(client, "businesses", (query) =>
        query.eq("id", input.businessId),
      );
      if (!business || business.archived_at !== null) {
        readError(
          "BUSINESS_ACCESS_DENIED",
          "The selected business is unavailable to the authenticated actor.",
        );
      }
      const tenantId = String(business.tenant_id ?? "");
      if (!UUID.test(input.actorId) || !UUID.test(input.businessId) || !UUID.test(tenantId)) {
        readError(
          "DECISION_CONTEXT_SCOPE_INVALID",
          "Actor, tenant, and business authority must be canonical UUIDs.",
        );
      }
      const [businessMembership, tenantMembership] = await Promise.all([
        readSingle(client, "business_memberships", (query) =>
          query
            .eq("business_id", input.businessId)
            .eq("tenant_id", tenantId)
            .eq("user_id", input.actorId),
        ),
        readSingle(client, "tenant_memberships", (query) =>
          query.eq("tenant_id", tenantId).eq("user_id", input.actorId),
        ),
      ]);
      if (!businessMembership || !tenantMembership) {
        readError(
          "BUSINESS_MEMBERSHIP_MISSING",
          "Active tenant and business membership are required for Decision Context.",
        );
      }

      const routePlan = buildCanonicalRoutePlan({
        task: input.task,
        query: input.query,
        structuredSignals: input.structuredSignals,
      });
      const scoped = (query: DecisionContextReadQuery) =>
        query.eq("tenant_id", tenantId).eq("business_id", input.businessId);
      const [
        factRows,
        hypothesisRows,
        directiveRows,
        unknownRows,
        decisionRows,
        evidenceRows,
        factEvidenceRows,
        releaseRows,
      ] = await Promise.all([
        readAll(client, "business_facts", scoped),
        readAll(client, "business_hypotheses", scoped),
        readAll(client, "business_directives", scoped),
        readAll(client, "business_unknowns", scoped),
        readAll(client, "decision_records", scoped),
        readAll(client, "business_evidence", scoped),
        // This link table has no `id`; its composite primary key is the stable page order.
        readAll(client, "business_fact_evidence", scoped, ["business_fact_id", "evidence_id"]),
        readAll(client, "professional_brain_releases"),
      ]);

      const activeReleases = releaseRows
        .filter(
          (row) =>
            reviewed(row) && rightsUsable(row.rights_status) && currentAt(row.expires_at, nowMs),
        )
        .sort((left, right) => {
          const releasedAtComparison = String(right.released_at ?? "").localeCompare(
            String(left.released_at ?? ""),
          );
          if (releasedAtComparison !== 0) return releasedAtComparison;
          const createdAtComparison = String(right.created_at ?? "").localeCompare(
            String(left.created_at ?? ""),
          );
          return createdAtComparison !== 0
            ? createdAtComparison
            : idOf(left).localeCompare(idOf(right));
        });
      const release = activeReleases[0];
      if (!release) {
        readError(
          "PROFESSIONAL_RELEASE_INACCESSIBLE",
          "No approved, current, rights-eligible Professional release is visible.",
        );
      }
      const professionalEvidenceHash = String(release.contract_hash ?? "");
      if (!SHA256.test(professionalEvidenceHash)) {
        readError(
          "PROFESSIONAL_EVIDENCE_HASH_INVALID",
          "The active Professional release does not expose an exact SHA-256 evidence hash.",
        );
      }

      const claimRows = await readAll(client, "claims", (query) =>
        query.eq("professional_release_id", idOf(release)),
      );
      const claimIds = claimRows.map(idOf).filter(Boolean);
      const [claimEvidenceRows, sourceRelationshipRows, targetRelationshipRows, memoryRows] =
        await Promise.all([
          readByIds(client, "claim_evidence", "claim_id", claimIds),
          readByIds(client, "claim_relationships", "claim_id", claimIds),
          readByIds(client, "claim_relationships", "related_claim_id", claimIds),
          readByIds(client, "memory_records", "entity_id", claimIds),
        ]);
      const relationshipRows = [
        ...new Map(
          [...sourceRelationshipRows, ...targetRelationshipRows].map((row) => [idOf(row), row]),
        ).values(),
      ];
      const sourceVersionIds = claimEvidenceRows
        .map((row) => String(row.source_version_id ?? ""))
        .filter(Boolean);
      const sourceVersions = await readByIds(client, "source_versions", "id", sourceVersionIds);
      const sourceVersionById = new Map(sourceVersions.map((row) => [idOf(row), row]));
      const sourceIds = claimEvidenceRows
        .map((row) => {
          const version = sourceVersionById.get(String(row.source_version_id ?? ""));
          return String(row.source_id ?? version?.source_id ?? "");
        })
        .filter(Boolean);
      const sourceRows = await readByIds(client, "sources", "id", sourceIds);
      const sourceById = new Map(sourceRows.map((row) => [idOf(row), row]));

      for (const evidence of claimEvidenceRows) {
        const versionId = String(evidence.source_version_id ?? "");
        const version = versionId ? sourceVersionById.get(versionId) : undefined;
        const sourceId = String(evidence.source_id ?? version?.source_id ?? "");
        if (!sourceId || !sourceById.has(sourceId) || (versionId && !version)) {
          readError(
            "PROFESSIONAL_EVIDENCE_INACCESSIBLE",
            `Professional evidence ${idOf(evidence)} has an inaccessible source or source version.`,
          );
        }
      }

      const professionalEvidence: EvidenceRecord[] = [];
      const qualifyingEvidenceByClaim = new Map<string, string[]>();
      for (const evidence of stableRows(claimEvidenceRows)) {
        const version = sourceVersionById.get(String(evidence.source_version_id ?? ""));
        const source = sourceById.get(String(evidence.source_id ?? version?.source_id ?? ""));
        if (
          !source ||
          evidence.relationship !== "SUPPORTS" ||
          !evidenceQualityUsable(evidence.evidence_quality) ||
          !sourceUsable(source, nowMs) ||
          !sourceVersionUsable(version, nowMs)
        ) {
          continue;
        }
        professionalEvidence.push(professionalEvidenceRecord(evidence, source, version));
        const claimId = String(evidence.claim_id);
        qualifyingEvidenceByClaim.set(claimId, [
          ...(qualifyingEvidenceByClaim.get(claimId) ?? []),
          idOf(evidence),
        ]);
      }

      const memoryByEntity = new Map(
        memoryRows
          .filter((row) => row.entity_table === "claims")
          .map((row) => [String(row.entity_id), row]),
      );
      const professionalRecordCandidates = stableRows(
        claimRows
          .filter((row) => row.scope === "GLOBAL")
          .map((row) =>
            professionalClaim(
              row,
              memoryByEntity.get(idOf(row)),
              String(memoryByEntity.get(idOf(row))?.title ?? idOf(row)),
              qualifyingEvidenceByClaim.get(idOf(row)) ?? [],
              routePlan,
              nowMs,
            ),
          ),
      );
      const eligibleProfessionalIds = new Set(
        professionalRecordCandidates
          .filter((row) => row.qualification_status === "QUALIFIED")
          .map((row) => String(row.record_id)),
      );
      const contradictionIds = new Set(
        relationshipRows
          .filter(
            (row) =>
              row.relationship === "CONTRADICTS" &&
              eligibleProfessionalIds.has(String(row.claim_id)) &&
              eligibleProfessionalIds.has(String(row.related_claim_id)),
          )
          .flatMap((row) => [String(row.claim_id), String(row.related_claim_id)]),
      );
      const professionalRecords = professionalRecordCandidates.map<EvidenceRecord>((row) => ({
        ...row,
        contradiction_status: contradictionIds.has(String(row.record_id))
          ? "CONTRADICTED"
          : "CLEAR",
      }));
      const professionalRights = professionalRecords
        .filter(
          (row) =>
            row.qualification_status === "QUALIFIED" &&
            (row.evidence_item_ids as readonly string[]).length > 0,
        )
        .map((row) => ({
          record_id: row.record_id,
          runtime_use: true,
          status: "APPROVED_RUNTIME_USE",
        }));
      const relationships = stableRows(relationshipRows).map(relationshipRecord);

      const evidenceIdsByFact = new Map<string, string[]>();
      for (const link of factEvidenceRows) {
        if (link.relationship !== "SUPPORTS") continue;
        const factId = String(link.business_fact_id ?? "");
        evidenceIdsByFact.set(factId, [
          ...(evidenceIdsByFact.get(factId) ?? []),
          String(link.evidence_id ?? ""),
        ]);
      }
      for (const fact of factRows) {
        const primary = String(fact.primary_evidence_id ?? "");
        if (primary) {
          evidenceIdsByFact.set(idOf(fact), [
            ...(evidenceIdsByFact.get(idOf(fact)) ?? []),
            primary,
          ]);
        }
      }
      const uniqueEvidenceIdsByFact = new Map(
        [...evidenceIdsByFact].map(([factId, ids]) => [
          factId,
          [...new Set(ids.filter(Boolean))].sort(),
        ]),
      );
      const referencedBusinessEvidenceIds = new Set(
        [...uniqueEvidenceIdsByFact.values()].flatMap((ids) => ids),
      );

      const canonicalStore: CanonicalProductContextStore = {
        getBusiness: () => ({ business_id: input.businessId, tenant_id: tenantId }),
        getBusinessAccess: () => ({ allowed: true }),
        getBusinessFacts: () =>
          stableRows(factRows)
            .filter((row) => reviewed(row) && row.archived_at === null)
            .map((row) => factRecord(row, uniqueEvidenceIdsByFact.get(idOf(row)) ?? [], nowMs)),
        getBusinessHypotheses: () =>
          stableRows(hypothesisRows)
            .filter((row) => row.archived_at === null)
            .map(hypothesisRecord),
        getEvidenceItems: () => [
          ...stableRows(evidenceRows)
            .filter((row) => referencedBusinessEvidenceIds.has(idOf(row)))
            .map((row) => businessEvidenceRecord(row, nowMs)),
          ...professionalEvidence,
        ],
        getBusinessDirectives: () =>
          stableRows(directiveRows)
            .filter((row) => row.active === true && row.archived_at === null)
            .map(directiveRecord),
        getBusinessUnknowns: () =>
          stableRows(unknownRows)
            .filter((row) => row.archived_at === null)
            .map(unknownRecord),
        getBusinessDecisions: () =>
          stableRows(decisionRows)
            .filter((row) => reviewed(row) && row.archived_at === null)
            .map(decisionRecord),
        getBusinessConflicts: () => [],
        getOptionalProductRecords: () => [],
        getProfessionalRelease: () => ({
          release_id: idOf(release),
          status: "APPROVED",
          rights_allowed: true,
          contract_version: release.contract_version,
          contract_hash: professionalEvidenceHash,
          released_at: release.released_at,
          expires_at: release.expires_at,
        }),
        getProfessionalRights: () => professionalRights,
        getProfessionalRecords: () => professionalRecords,
        getProfessionalQualifications: () =>
          relationships.filter((row) =>
            ["QUALIFIES", "SUPERSEDES"].includes(String(row.relationship)),
          ),
        getProfessionalConflicts: () =>
          relationships.filter((row) => row.relationship === "CONTRADICTS"),
        getProfessionalUnresolvedRelationships: () => [],
      };
      const trustedBuilder = createTrustedProductContextBuilder({
        canonicalStore,
        resolveAuthenticatedActor: () => ({ id: input.actorId, authenticated: true }),
        clock: () => constructedAt,
        routePlan,
      });
      const context = await trustedBuilder.buildProductContext({
        businessId: input.businessId,
        task: input.task,
        query: input.query,
        problemType: routePlan.primary_problem_type,
      });
      return Object.freeze({
        ...context,
        professional_evidence_hash: professionalEvidenceHash,
      }) as ProductDecisionContext;
    },
  });
}
