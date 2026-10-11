import { randomUUID } from "node:crypto";
import { StoredLearningCandidates } from "@/components/operator/execution/server-views";

import Link from "next/link";
import { notFound } from "next/navigation";

import { ContextBuilderForm } from "@/components/memory/context-builder-form";
import { EmptyKnowledgeState } from "@/components/memory/empty-knowledge-state";
import { MemoryList } from "@/components/memory/memory-list";
import { canCreateKnowledgeDraft, canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { loadBusinessMembershipContext } from "@/lib/product-brain/business-membership-service";
import { loadProductConfirmationExperience } from "@/lib/product-brain/confirmation-service";
import { buildDecisionContext } from "@/lib/product-brain/server-context-builder";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  archiveMemoryRecordAction,
  addBusinessMemberAction,
  cancelBusinessWebsiteIngestionAction,
  changeBusinessMemberRoleAction,
  confirmProductFactAction,
  createBusinessHypothesisAction,
  createLessonDraftAction,
  ingestBusinessWebsiteAction,
  removeBusinessMemberAction,
  reviewProductCandidateAction,
  transitionMemoryStateAction,
} from "../../../actions";

interface BusinessMemoryPageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ task?: string; query?: string; draftLabel?: string }>;
}

function jsonArrayLength(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

export default async function BusinessMemoryPage({
  params,
  searchParams,
}: BusinessMemoryPageProps) {
  const { businessId } = await params;
  const search = await searchParams;
  const tenant = await requireTenantContext();
  const client = await createSupabaseServerClient();
  const { data: business } = await client
    .from("businesses")
    .select("id, name, website_url")
    .eq("id", businessId)
    .eq("tenant_id", tenant.tenantId)
    .maybeSingle();
  if (!business) notFound();
  const websiteIdempotencyKey = randomUUID();

  const businessMembership = await loadBusinessMembershipContext(businessId);

  const [
    { data: facts },
    { data: hypotheses },
    { data: lessons },
    { data: transitions },
    { data: ingestionRuns },
  ] = await Promise.all([
    client
      .from("business_facts")
      .select(
        "id, category, fact_key, label, statement, value, verification_method, confirmed_by, source_version_id, primary_evidence_id, supersedes_id, superseded_by, memory_state, review_status, confidence, archived_at",
      )
      .eq("business_id", businessId)
      .order("updated_at", { ascending: false }),
    client
      .from("business_hypotheses")
      .select(
        "id, label, statement, hypothesis_type, rationale, evidence_refs, verification_plan, memory_state, review_status, confidence, source_version_id, archived_at",
      )
      .eq("business_id", businessId)
      .order("updated_at", { ascending: false }),
    client
      .from("lessons")
      .select(
        "id, title, statement, context, evidence_refs, replication_count, memory_state, review_status, confidence, archived_at",
      )
      .eq("business_id", businessId)
      .order("updated_at", { ascending: false }),
    client
      .from("memory_state_transitions")
      .select(
        "id, entity_table, entity_id, from_state, to_state, reason, evidence_refs, created_at",
      )
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(12),
    client
      .from("ingestion_runs")
      .select("id, status, requested_at, completed_at, error_code, metadata")
      .eq("business_id", businessId)
      .eq("source_kind", "WEBSITE_USER_ATTESTED")
      .order("requested_at", { ascending: false })
      .limit(5),
  ]);

  let contextResult: Awaited<ReturnType<typeof buildDecisionContext>> | null = null;
  let contextError: string | null = null;
  if (search.task && search.query) {
    try {
      contextResult = await buildDecisionContext({
        businessId,
        task: search.task,
        query: search.query,
      });
    } catch (error) {
      contextError = error instanceof Error ? error.message : "Stored context could not be built.";
    }
  }

  let productReview: Awaited<ReturnType<typeof loadProductConfirmationExperience>> | null = null;
  let productReviewError: string | null = null;
  try {
    productReview = await loadProductConfirmationExperience(businessId);
    if (!facts) throw new Error("Saved facts could not load.");
    const promoted = new Set(
      facts.filter((fact) => !fact.archived_at).map((fact) => fact.primary_evidence_id),
    );
    productReview = {
      ...productReview,
      factConfirmationQueue: productReview.factConfirmationQueue.filter(
        (candidate) => !promoted.has(candidate.promotionEvidenceId ?? null),
      ),
    };
  } catch {
    productReview = null;
    productReviewError = "Business evidence could not load. Refresh before reviewing a record.";
  }

  const manager = canManageKnowledge(businessMembership.role);
  const canDraft = canCreateKnowledgeDraft(businessMembership.role);
  return (
    <section className="stack">
      <StoredLearningCandidates businessId={businessId} />
      <div className="row spread">
        <div>
          <h1>{business.name} memory</h1>
          <p className="muted">Facts and hypotheses remain separate by design.</p>
        </div>
        <Link className="button secondary-button" href={`/app/businesses/${businessId}`}>
          Business overview
        </Link>
      </div>

      <section className="card stack">
        <div>
          <h2>Private Product Brain review</h2>
          <p className="muted">
            Review only the most consequential candidates. Reviewed website text still remains
            staging until canonical evidence separately qualifies it.
          </p>
        </div>
        {productReviewError ? <p className="error">{productReviewError}</p> : null}
        {productReview ? (
          <>
            <div className="three-column">
              <MemoryList
                title="What I know"
                items={productReview.whatIKnow.slice(0, 7).map((record) => ({
                  id: record.id,
                  title: record.title,
                  detail: "Verified or user-confirmed business fact",
                  state: "FACT",
                  review: record.reviewStatus,
                }))}
              />
              <MemoryList
                title="What I inferred"
                items={productReview.whatIInferred.slice(0, 7).map((record) => ({
                  id: record.id,
                  title: record.title,
                  detail: "Review-gated hypothesis or extraction candidate",
                  state: "HYPOTHESIS",
                  review: record.reviewStatus,
                }))}
              />
              <MemoryList
                title="What I still need"
                items={productReview.whatIStillNeed.slice(0, 7).map((record) => ({
                  id: record.id,
                  title: record.title,
                  detail: record.blocking ? "Blocks a decision" : "Open business unknown",
                  state: "UNKNOWN",
                  review: record.reviewStatus,
                }))}
              />
            </div>
            {canDraft
              ? productReview.reviewQueue
                  .filter((record) => record.kind === "EXTRACTION_CANDIDATE")
                  .map((record) => (
                    <form
                      action={reviewProductCandidateAction}
                      className="card stack"
                      key={record.id}
                    >
                      <input name="businessId" type="hidden" value={businessId} />
                      <input name="candidateId" type="hidden" value={record.id} />
                      <div>
                        <strong>{record.title}</strong>
                        <p className="muted">
                          Priority {Math.round(record.priorityScore)}. Staging only.
                        </p>
                      </div>
                      <label className="field">
                        Corrected value as a JSON object, required only for Correct
                        <textarea
                          name="correctedValue"
                          placeholder={'{"value":"corrected text"}'}
                        />
                      </label>
                      <div className="row">
                        <button name="disposition" type="submit" value="CONFIRM">
                          Confirm candidate
                        </button>
                        <button name="disposition" type="submit" value="CORRECT">
                          Correct
                        </button>
                        <button name="disposition" type="submit" value="REJECT">
                          Reject
                        </button>
                        <button name="disposition" type="submit" value="LEAVE_UNKNOWN">
                          Leave unknown
                        </button>
                      </div>
                    </form>
                  ))
              : null}
            {productReview.factConfirmationQueue.length ? (
              <section className="stack">
                <div>
                  <h3>Reviewed evidence awaiting fact confirmation</h3>
                  <p className="muted">
                    Candidate review records evidence. Creating a fact is a separate owner/admin
                    decision.
                  </p>
                </div>
                {productReview.factConfirmationQueue.map((record) => (
                  <section className="card stack" key={`fact-${record.id}`}>
                    <div>
                      <strong>{record.title}</strong>
                      <p className="muted">
                        {record.authorityCeiling ?? "UNTRUSTED"} · {record.freshness ?? "UNKNOWN"}
                        {record.reviewerId ? ` · reviewer ${record.reviewerId}` : ""}
                      </p>
                    </div>
                    {manager && record.promotionAllowed && record.promotionEvidenceId ? (
                      <form action={confirmProductFactAction} className="stack">
                        <input name="businessId" type="hidden" value={businessId} />
                        <input name="evidenceId" type="hidden" value={record.promotionEvidenceId} />
                        <label className="field">
                          Fact key
                          <input name="factKey" placeholder="published-list-price" required />
                        </label>
                        <label className="field">
                          Fact label
                          <input name="label" placeholder="Published list price" required />
                        </label>
                        <button type="submit">Confirm as a separate business fact</button>
                      </form>
                    ) : (
                      <p className="muted">
                        Fact promotion unavailable:{" "}
                        {record.promotionReason ?? "owner or admin required"}.
                      </p>
                    )}
                  </section>
                ))}
              </section>
            ) : null}
          </>
        ) : null}
      </section>

      {manager ? (
        <section className="card stack">
          <div>
            <h2>Business members</h2>
            <p className="muted">
              Tenant membership permits existence. This business role controls Product Brain access
              and controls.
            </p>
          </div>
          {businessMembership.members.map((member) => {
            const canManageTarget = businessMembership.role === "owner" || member.role !== "owner";
            return (
              <div className="row spread" key={member.userId}>
                <div>
                  <strong>{member.userId}</strong>
                  <p className="muted">Business role: {member.role}</p>
                </div>
                {canManageTarget ? (
                  <div className="row">
                    <form action={changeBusinessMemberRoleAction} className="row">
                      <input name="businessId" type="hidden" value={businessId} />
                      <input name="userId" type="hidden" value={member.userId} />
                      <select defaultValue={member.role} name="role">
                        {businessMembership.role === "owner" ? (
                          <option value="owner">owner</option>
                        ) : null}
                        <option value="admin">admin</option>
                        <option value="editor">editor</option>
                        <option value="viewer">viewer</option>
                      </select>
                      <button type="submit">Change role</button>
                    </form>
                    <form action={removeBusinessMemberAction}>
                      <input name="businessId" type="hidden" value={businessId} />
                      <input name="userId" type="hidden" value={member.userId} />
                      <button className="text-button" type="submit">
                        Remove
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            );
          })}
          <form action={addBusinessMemberAction} className="row">
            <input name="businessId" type="hidden" value={businessId} />
            <label className="field">
              Existing tenant member UUID
              <input name="userId" required />
            </label>
            <label className="field">
              Business role
              <select defaultValue="viewer" name="role">
                {businessMembership.role === "owner" ? <option value="owner">owner</option> : null}
                <option value="admin">admin</option>
                <option value="editor">editor</option>
                <option value="viewer">viewer</option>
              </select>
            </label>
            <button type="submit">Add business member</button>
          </form>
        </section>
      ) : null}

      {canDraft ? (
        <form action={ingestBusinessWebsiteAction} className="card stack">
          <h2>Refresh from an authorized website</h2>
          <p className="muted">
            Fetches at most 25 high-information pages. It retains hashes and metadata, never raw
            HTML, and creates only review-gated candidates.
          </p>
          <input name="businessId" type="hidden" value={businessId} />
          <input name="idempotencyKey" type="hidden" value={websiteIdempotencyKey} />
          <label className="field">
            HTTPS website
            <input defaultValue={business.website_url ?? ""} name="canonicalUrl" required />
          </label>
          <label className="field">
            Maximum pages
            <input defaultValue="15" max="25" min="1" name="maxPages" type="number" />
          </label>
          <label className="field checkbox-field">
            <input name="robotsAllowed" type="checkbox" value="true" required /> I checked that
            robots.txt permits this bounded fetch.
          </label>
          <label className="field checkbox-field">
            <input name="termsAcknowledged" type="checkbox" value="true" required /> I am authorized
            to analyze this business website.
          </label>
          <button className="button" type="submit">
            Stage website candidates
          </button>
        </form>
      ) : null}

      {ingestionRuns?.length ? (
        <section className="card stack">
          <h2>Website ingestion status</h2>
          {ingestionRuns.map((run) => {
            const metadata =
              run.metadata && typeof run.metadata === "object" && !Array.isArray(run.metadata)
                ? run.metadata
                : {};
            return (
              <div className="row spread" key={run.id}>
                <div>
                  <strong>{run.status}</strong>
                  <p className="muted">
                    Requested {run.requested_at} · batch limit{" "}
                    {typeof metadata.batch_max_pages === "number"
                      ? metadata.batch_max_pages
                      : "unknown"}
                    {run.error_code ? ` · ${run.error_code}` : ""}
                  </p>
                </div>
                {canDraft && (run.status === "QUEUED" || run.status === "RUNNING") ? (
                  <form action={cancelBusinessWebsiteIngestionAction}>
                    <input name="businessId" type="hidden" value={businessId} />
                    <input name="runId" type="hidden" value={run.id} />
                    <button className="text-button" type="submit">
                      Cancel
                    </button>
                  </form>
                ) : null}
              </div>
            );
          })}
        </section>
      ) : null}

      <div className="two-column">
        <MemoryList
          title="Business facts"
          items={(facts ?? []).map((fact) => ({
            title: fact.label,
            detail: fact.statement,
            id: fact.id,
            state: fact.memory_state,
            review: fact.review_status,
          }))}
        />
        <MemoryList
          title="Business hypotheses"
          items={(hypotheses ?? []).map((hypothesis) => ({
            title: hypothesis.label,
            detail: hypothesis.statement,
            id: hypothesis.id,
            state: hypothesis.memory_state,
            review: hypothesis.review_status,
          }))}
        >
          {manager
            ? (hypotheses ?? [])
                .filter((hypothesis) => !hypothesis.archived_at)
                .map((hypothesis) => (
                  <form action={archiveMemoryRecordAction} key={`archive-${hypothesis.id}`}>
                    <input name="entityTable" type="hidden" value="business_hypotheses" />
                    <input name="entityId" type="hidden" value={hypothesis.id} />
                    <input
                      name="returnPath"
                      type="hidden"
                      value={`/app/businesses/${businessId}/memory`}
                    />
                    <button className="text-button" type="submit">
                      Archive {hypothesis.label}
                    </button>
                  </form>
                ))
            : null}
        </MemoryList>
      </div>
      <MemoryList
        title="Business lessons"
        items={(lessons ?? [])
          .filter((lesson) => !lesson.archived_at)
          .map((lesson) => ({
            id: lesson.id,
            title: lesson.title,
            detail: `${lesson.statement} · replication count ${lesson.replication_count}; evidence ${jsonArrayLength(lesson.evidence_refs)}`,
            state: lesson.memory_state,
            review: lesson.review_status,
          }))}
      >
        {manager
          ? (lessons ?? [])
              .filter((lesson) => !lesson.archived_at)
              .map((lesson) => (
                <form action={archiveMemoryRecordAction} key={lesson.id}>
                  <input name="entityTable" type="hidden" value="lessons" />
                  <input name="entityId" type="hidden" value={lesson.id} />
                  <input
                    name="returnPath"
                    type="hidden"
                    value={`/app/businesses/${businessId}/memory`}
                  />
                  <button className="text-button" type="submit">
                    Archive {lesson.title}
                  </button>
                </form>
              ))
          : null}
      </MemoryList>

      {(facts ?? [])
        .filter((fact) => !fact.archived_at)
        .map((fact) => (
          <section className="card stack" key={fact.id}>
            <h2>{fact.label}</h2>
            <p>{fact.statement}</p>
            <p className="muted">
              {fact.category}/{fact.fact_key}; verification: {fact.verification_method}; confirmer:{" "}
              {fact.confirmed_by ?? "not recorded"}; provenance version:{" "}
              {fact.source_version_id ?? "none"}; origin: {fact.supersedes_id ?? "manual"}
            </p>
          </section>
        ))}

      {canDraft ? (
        <form
          action={createBusinessHypothesisAction}
          className="card stack"
          id="business-hypothesis"
        >
          <h2>Add an assumption to investigate</h2>
          <input name="businessId" type="hidden" value={businessId} />
          <label className="field">
            Label
            <input name="label" defaultValue={search.draftLabel ?? ""} required />
          </label>
          <label className="field">
            Statement
            <textarea name="statement" required />
          </label>
          <label className="field">
            Hypothesis type <input defaultValue="GENERAL" name="hypothesisType" required />
          </label>
          <label className="field">
            Rationale <textarea name="rationale" required />
          </label>
          <label className="field">
            Verification plan
            <textarea name="verificationPlan" required />
          </label>
          <label className="field">
            Confidence (0 to 1)
            <input
              defaultValue="0.5"
              max="1"
              min="0"
              name="confidence"
              step="0.01"
              type="number"
              required
            />
          </label>
          <button className="button" type="submit">
            Save hypothesis draft
          </button>
        </form>
      ) : null}

      {canDraft ? (
        <form action={createLessonDraftAction} className="card stack">
          <h2>Create lesson observation draft</h2>
          <input name="businessId" type="hidden" value={businessId} />
          <input name="scope" type="hidden" value="BUSINESS" />
          <input name="returnPath" type="hidden" value={`/app/businesses/${businessId}/memory`} />
          <label className="field">
            Title <input name="title" required />
          </label>
          <label className="field">
            Statement <textarea name="statement" required />
          </label>
          <label className="field">
            Evidence source-version UUIDs, comma-separated <input name="evidenceRefs" />
          </label>
          <label className="field">
            Replication count
            <input defaultValue="0" min="0" name="replicationCount" type="number" />
          </label>
          <label className="field checkbox-field">
            <input name="reviewedReplication" type="checkbox" value="true" /> Replication metadata
            reviewed
          </label>
          <button className="button" type="submit">
            Save observation draft
          </button>
        </form>
      ) : null}

      <ContextBuilderForm businessId={businessId} />
      {contextError ? <p className="error">{contextError}</p> : null}
      {contextResult ? (
        <section className="card stack">
          <h2>Private + Professional decision context</h2>
          <p className="muted">
            Routed as {contextResult.problem_routing.problem_types.join(", ")}. Included{" "}
            {contextResult.included_record_ids.length} records in about{" "}
            {contextResult.estimated_tokens} tokens. Omitted{" "}
            {contextResult.omitted_record_ids.length}
            lower-priority records.
          </p>
          <p className="muted">
            Verified private evidence has precedence. Global Professional evidence may qualify or
            contradict, but cannot overwrite a business fact. Consequential actions remain disabled.
          </p>
          {contextResult.included_record_ids.length === 0 ? (
            <EmptyKnowledgeState />
          ) : (
            Object.entries(contextResult.partitions).map(([partition, records]) =>
              records.length ? (
                <section className="stack compact-stack" key={partition}>
                  <h3>{partition.replaceAll("_", " ")}</h3>
                  <ul className="memory-list">
                    {records.map((record, index) => (
                      <li
                        key={
                          typeof record.record_id === "string"
                            ? record.record_id
                            : `${partition}-${index}`
                        }
                      >
                        <strong>{typeof record.key === "string" ? record.key : partition}</strong>
                        <p>
                          {typeof record.value === "string"
                            ? record.value
                            : JSON.stringify(record.value)}
                        </p>
                        <p className="muted">
                          {typeof record.kind === "string"
                            ? record.kind
                            : typeof record.state === "string"
                              ? record.state
                              : "typed context"}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null,
            )
          )}
        </section>
      ) : null}

      <MemoryList
        title="Transition history"
        items={(transitions ?? []).map((transition) => ({
          id: transition.id,
          title: `${transition.entity_table}: ${transition.from_state} → ${transition.to_state}`,
          detail: `${transition.reason}; evidence ${jsonArrayLength(transition.evidence_refs)}; ${transition.created_at}`,
        }))}
      />
      {manager ? (
        <section className="card stack">
          <h2>Legal state transition</h2>
          <p className="muted">
            Transitions record a reason and structurally valid source references in immutable
            history. LOCAL_LESSON and REPLICATED_LESSON apply only to lesson rows and use the
            lesson&apos;s saved replication metadata.
          </p>
          <form action={transitionMemoryStateAction} className="row">
            <input name="returnPath" type="hidden" value={`/app/businesses/${businessId}/memory`} />
            <label className="field">
              Entity table{" "}
              <select name="entityTable">
                <option value="business_hypotheses">Business hypothesis</option>
                <option value="lessons">Lesson</option>
                <option value="business_facts">Business fact</option>
              </select>
            </label>
            <label className="field">
              Entity UUID <input name="entityId" required />
            </label>
            <label className="field">
              Target state{" "}
              <select name="targetState">
                <optgroup label="Available for active memory">
                  <option value="STALE">STALE</option>
                  <option value="REJECTED">REJECTED</option>
                </optgroup>
                <optgroup label="Lesson rows only">
                  <option value="LOCAL_LESSON">LOCAL_LESSON</option>
                  <option value="REPLICATED_LESSON">REPLICATED_LESSON</option>
                </optgroup>
              </select>
            </label>
            <label className="field">
              Reason <input name="reason" required />
            </label>
            <label className="field">
              Evidence source-version UUIDs, comma-separated <input name="evidenceRefs" />
            </label>
            <label className="field">
              Requested replication count (the saved lesson value is authoritative){" "}
              <input defaultValue="0" min="0" name="replicationCount" type="number" />
            </label>
            <label className="field checkbox-field">
              <input name="reviewedReplication" type="checkbox" value="true" /> Replication metadata
              reviewed
            </label>
            <button className="button" type="submit">
              Record transition
            </button>
          </form>
        </section>
      ) : null}
    </section>
  );
}
