import Link from "next/link";
import { notFound } from "next/navigation";

import { ContextBuilderForm } from "@/components/memory/context-builder-form";
import { EmptyKnowledgeState } from "@/components/memory/empty-knowledge-state";
import { MemoryList } from "@/components/memory/memory-list";
import { canCreateKnowledgeDraft, canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { buildMarketingContext } from "@/lib/memory/context-builder";
import { MemoryDomainError } from "@/lib/memory/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  addBusinessFactAction,
  archiveMemoryRecordAction,
  createBusinessHypothesisAction,
  createLessonDraftAction,
  reviewBusinessHypothesisAction,
  supersedeBusinessFactAction,
  transitionMemoryStateAction,
} from "../../../actions";

interface BusinessMemoryPageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ task?: string; query?: string; includeContradictions?: string }>;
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
    .select("id, name")
    .eq("id", businessId)
    .eq("tenant_id", tenant.tenantId)
    .maybeSingle();
  if (!business) notFound();

  const [{ data: facts }, { data: hypotheses }, { data: lessons }, { data: transitions }] =
    await Promise.all([
      client
        .from("business_facts")
        .select(
          "id, category, fact_key, label, statement, value, verification_method, confirmed_by, source_version_id, supersedes_id, superseded_by, memory_state, review_status, confidence, archived_at",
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
    ]);

  let contextResult: Awaited<ReturnType<typeof buildMarketingContext>> | null = null;
  let contextError: string | null = null;
  if (search.task && search.query) {
    try {
      contextResult = await buildMarketingContext({
        tenantId: tenant.tenantId,
        businessId,
        task: search.task,
        query: search.query,
        includeContradictions: search.includeContradictions === "true",
      });
    } catch (error) {
      contextError =
        error instanceof MemoryDomainError ? error.message : "Stored context could not be built.";
    }
  }

  const manager = canManageKnowledge(tenant.role);
  const canDraft = canCreateKnowledgeDraft(tenant.role);
  return (
    <section className="stack">
      <div className="row spread">
        <div>
          <h1>{business.name} memory</h1>
          <p className="muted">Facts and hypotheses remain separate by design.</p>
        </div>
        <Link className="button secondary-button" href={`/app/businesses/${businessId}`}>
          Business overview
        </Link>
      </div>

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
          {manager && hypotheses?.some((hypothesis) => hypothesis.review_status !== "APPROVED") ? (
            <div className="stack compact-stack">
              {hypotheses
                .filter((hypothesis) => hypothesis.review_status !== "APPROVED")
                .map((hypothesis) => (
                  <form action={reviewBusinessHypothesisAction} className="row" key={hypothesis.id}>
                    <input name="hypothesisId" type="hidden" value={hypothesis.id} />
                    <input name="businessId" type="hidden" value={businessId} />
                    <button
                      className="button secondary-button"
                      name="reviewStatus"
                      type="submit"
                      value="APPROVED"
                    >
                      Approve {hypothesis.label}
                    </button>
                    <button
                      className="button danger-button"
                      name="reviewStatus"
                      type="submit"
                      value="REJECTED"
                    >
                      Reject
                    </button>
                  </form>
                ))}
            </div>
          ) : null}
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
            {manager ? (
              <details>
                <summary>Supersede this fact without erasing history</summary>
                <form action={supersedeBusinessFactAction} className="stack compact-stack">
                  <input name="businessId" type="hidden" value={businessId} />
                  <input name="previousFactId" type="hidden" value={fact.id} />
                  <label className="field">
                    Category <input defaultValue={fact.category} name="category" required />
                  </label>
                  <label className="field">
                    Fact key <input defaultValue={fact.fact_key} name="factKey" required />
                  </label>
                  <label className="field">
                    Label <input defaultValue={fact.label} name="label" required />
                  </label>
                  <label className="field">
                    Replacement statement{" "}
                    <textarea defaultValue={fact.statement} name="statement" required />
                  </label>
                  <label className="field">
                    Confidence{" "}
                    <input
                      defaultValue={fact.confidence}
                      max="1"
                      min="0"
                      name="confidence"
                      step="0.01"
                      type="number"
                    />
                  </label>
                  <label className="field">
                    Evidence basis <textarea name="confidenceBasis" required />
                  </label>
                  <label className="field">
                    Verification method <input name="verificationMethod" required />
                  </label>
                  <label className="field">
                    Reason <textarea name="reason" />
                  </label>
                  <button className="text-button" type="submit">
                    Supersede fact
                  </button>
                </form>
              </details>
            ) : null}
          </section>
        ))}

      {manager ? (
        <form action={addBusinessFactAction} className="card stack">
          <h2>Add confirmed business fact</h2>
          <input name="businessId" type="hidden" value={businessId} />
          <label className="field">
            Label
            <input name="label" required />
          </label>
          <label className="field">
            Category <input defaultValue="GENERAL" name="category" required />
          </label>
          <label className="field">
            Fact key <input name="factKey" required />
          </label>
          <label className="field">
            Statement
            <textarea name="statement" required />
          </label>
          <label className="field">
            Confidence (0 to 1)
            <input
              defaultValue="0.8"
              max="1"
              min="0"
              name="confidence"
              step="0.01"
              type="number"
              required
            />
          </label>
          <label className="field">
            Evidence basis
            <textarea name="confidenceBasis" required />
          </label>
          <label className="field">
            Verification method <input name="verificationMethod" required />
          </label>
          <label className="field">
            Origin <input defaultValue="MANUAL_ENTRY" name="origin" required />
          </label>
          <label className="field">
            Source version UUID (optional)
            <input name="sourceVersionId" />
          </label>
          <button className="button" type="submit">
            Save confirmed fact
          </button>
        </form>
      ) : null}

      {canDraft ? (
        <form action={createBusinessHypothesisAction} className="card stack">
          <h2>Create business hypothesis draft</h2>
          <input name="businessId" type="hidden" value={businessId} />
          <label className="field">
            Label
            <input name="label" required />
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
          <h2>Stored context result</h2>
          <p className="muted">
            {contextResult.citations.length} resolved citations.{" "}
            {contextResult.contradictions.length} contradictions.
          </p>
          <p className="muted">
            Retrieval: {JSON.stringify(contextResult.retrievalMetadata)}. Excluded:{" "}
            {JSON.stringify(contextResult.excludedCounts)}
          </p>
          {[
            ...contextResult.businessFacts,
            ...contextResult.businessHypotheses,
            ...contextResult.claims,
            ...contextResult.playbooks,
            ...contextResult.lessons,
            ...contextResult.decisionHistory,
          ].length === 0 ? (
            <EmptyKnowledgeState />
          ) : (
            <ul className="memory-list">
              {[
                ...contextResult.businessFacts,
                ...contextResult.businessHypotheses,
                ...contextResult.claims,
                ...contextResult.playbooks,
                ...contextResult.lessons,
                ...contextResult.decisionHistory,
              ].map((item) => (
                <li key={`${item.entityTable}-${item.id}`}>
                  <strong>{item.title}</strong>
                  <p>{item.body}</p>
                  <p className="muted">
                    {item.scope} · {item.state} · {item.confidence}
                  </p>
                  <p className="muted">
                    Review: {item.reviewStatus}; source refs:{" "}
                    {item.sourceRefs
                      .map((reference) => reference.sourceVersionId ?? reference.sourceId)
                      .join(", ") || "none"}
                    ; updated: {item.updatedAt}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <h3>Resolved citations</h3>
          <ul>
            {contextResult.citations.map((citation) => (
              <li key={citation.sourceVersionId ?? citation.sourceId}>
                {citation.title} · {citation.rightsStatus} ·{" "}
                {citation.versionLabel ?? "source metadata"}
              </li>
            ))}
          </ul>
          <h3>Stored contradictions</h3>
          <ul>
            {contextResult.contradictions.map((contradiction) => (
              <li key={`${contradiction.claimId}-${contradiction.relatedClaimId}`}>
                {contradiction.claimId} contradicts {contradiction.relatedClaimId}
              </li>
            ))}
          </ul>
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
