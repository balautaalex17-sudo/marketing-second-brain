import { EmptyKnowledgeState } from "@/components/memory/empty-knowledge-state";
import { canCreateKnowledgeDraft, canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  approveClaimAction,
  attachClaimEvidenceAction,
  archiveMemoryRecordAction,
  createClaimAction,
  relateClaimsAction,
  submitClaimAction,
  transitionMemoryStateAction,
  updateClaimAction,
} from "../../actions";

interface ClaimsPageProps {
  searchParams: Promise<{ review?: string; state?: string }>;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export default async function ClaimsPage({ searchParams }: ClaimsPageProps) {
  const tenant = await requireTenantContext();
  const { review, state } = await searchParams;
  const client = await createSupabaseServerClient();
  let query = client
    .from("claims")
    .select(
      "id, statement, memory_state, review_status, confidence, evidence_quality, archived_at, conditions, exceptions",
    )
    .order("updated_at", { ascending: false });
  if (review) query = query.eq("review_status", review as never);
  if (state) query = query.eq("memory_state", state as never);
  const [{ data: claims }, { data: claimEvidence }, { data: claimRelationships }] =
    await Promise.all([
      query,
      client
        .from("claim_evidence")
        .select(
          "id, claim_id, source_id, source_version_id, relationship, evidence_quality, confidence, location_note, notes",
        ),
      client
        .from("claim_relationships")
        .select("id, claim_id, related_claim_id, relationship, notes"),
    ]);
  const visibleClaims = claims?.filter((claim) => !claim.archived_at) ?? [];
  const manager = canManageKnowledge(tenant.role);
  const canDraft = canCreateKnowledgeDraft(tenant.role);
  return (
    <section className="stack">
      <div>
        <h1>Claims</h1>
        <p className="muted">
          Atomic statements remain separate from their evidence and contradictions.
        </p>
      </div>
      <form className="row" method="get">
        <label className="field">
          Review
          <select defaultValue={review ?? ""} name="review">
            <option value="">All visible</option>
            <option value="DRAFT">Draft</option>
            <option value="IN_REVIEW">In review</option>
            <option value="APPROVED">Approved</option>
          </select>
        </label>
        <label className="field">
          State
          <select defaultValue={state ?? ""} name="state">
            <option value="">All states</option>
            <option value="FACT">Fact</option>
            <option value="HYPOTHESIS">Hypothesis</option>
            <option value="OBSERVATION">Observation</option>
            <option value="STALE">Stale</option>
          </select>
        </label>
        <button className="button secondary-button" type="submit">
          Filter
        </button>
      </form>
      <section className="card stack">
        {visibleClaims.length === 0 ? (
          <EmptyKnowledgeState />
        ) : (
          <ul className="memory-list">
            {visibleClaims.map((claim) => {
              const evidence = (claimEvidence ?? []).filter((item) => item.claim_id === claim.id);
              const relationships = (claimRelationships ?? []).filter(
                (item) => item.claim_id === claim.id,
              );
              return (
                <li key={claim.id}>
                  <strong>{claim.statement}</strong>
                  <p className="muted">
                    {claim.memory_state} · {claim.review_status} · confidence {claim.confidence} ·{" "}
                    {claim.evidence_quality}
                  </p>
                  <p className="muted">
                    Evidence: {evidence.length}; relationships: {relationships.length}
                  </p>
                  {evidence.map((item) => (
                    <p className="muted" key={item.id}>
                      Evidence {item.relationship}: source {item.source_id ?? ""} version{" "}
                      {item.source_version_id ?? ""}, confidence {item.confidence};{" "}
                      {item.location_note ?? item.notes ?? "no notes"}
                    </p>
                  ))}
                  {relationships.map((relationship) => (
                    <p className="muted" key={relationship.id}>
                      Relationship {relationship.relationship} with {relationship.related_claim_id}:{" "}
                      {relationship.notes ?? "no notes"}
                    </p>
                  ))}
                  {canDraft && claim.review_status === "DRAFT" ? (
                    <details>
                      <summary>Edit draft and link provenance</summary>
                      <form action={updateClaimAction} className="stack compact-stack">
                        <input name="claimId" type="hidden" value={claim.id} />
                        <label className="field">
                          Statement{" "}
                          <textarea defaultValue={claim.statement} name="statement" required />
                        </label>
                        <label className="field">
                          Confidence{" "}
                          <input
                            defaultValue={claim.confidence}
                            max="1"
                            min="0"
                            name="confidence"
                            step="0.01"
                            type="number"
                          />
                        </label>
                        <label className="field">
                          Conditions, comma-separated{" "}
                          <input
                            defaultValue={stringList(claim.conditions).join(", ")}
                            name="conditions"
                          />
                        </label>
                        <label className="field">
                          Exceptions, comma-separated{" "}
                          <input
                            defaultValue={stringList(claim.exceptions).join(", ")}
                            name="exceptions"
                          />
                        </label>
                        <button className="text-button" type="submit">
                          Save claim draft
                        </button>
                      </form>
                      <form action={attachClaimEvidenceAction} className="stack compact-stack">
                        <input name="claimId" type="hidden" value={claim.id} />
                        <label className="field">
                          Source UUID <input name="sourceId" />
                        </label>
                        <label className="field">
                          Source version UUID <input name="sourceVersionId" />
                        </label>
                        <label className="field">
                          Relationship{" "}
                          <select defaultValue="SUPPORTS" name="relationship">
                            <option>SUPPORTS</option>
                            <option>CONTRADICTS</option>
                            <option>QUALIFIES</option>
                          </select>
                        </label>
                        <label className="field">
                          Evidence quality{" "}
                          <select defaultValue="SOURCE_SUPPORTED" name="evidenceQuality">
                            <option>SOURCE_SUPPORTED</option>
                            <option>EXPERT_REVIEWED</option>
                            <option>OBSERVATIONAL</option>
                          </select>
                        </label>
                        <label className="field">
                          Evidence confidence{" "}
                          <input
                            defaultValue="0.5"
                            max="1"
                            min="0"
                            name="evidenceConfidence"
                            step="0.01"
                            type="number"
                          />
                        </label>
                        <label className="field">
                          Location / notes <textarea name="locationNote" />
                        </label>
                        <button className="text-button" type="submit">
                          Attach evidence
                        </button>
                      </form>
                      <form action={relateClaimsAction} className="stack compact-stack">
                        <input name="claimId" type="hidden" value={claim.id} />
                        <label className="field">
                          Related claim UUID <input name="relatedClaimId" required />
                        </label>
                        <label className="field">
                          Relationship{" "}
                          <select defaultValue="CONTRADICTS" name="relationship">
                            <option>CONTRADICTS</option>
                            <option>SUPPORTS</option>
                            <option>QUALIFIES</option>
                          </select>
                        </label>
                        <label className="field">
                          Notes <textarea name="notes" />
                        </label>
                        <button className="text-button" type="submit">
                          Relate claims
                        </button>
                      </form>
                    </details>
                  ) : null}
                  <div className="row">
                    {claim.review_status === "DRAFT" ? (
                      <form action={submitClaimAction}>
                        <input name="claimId" type="hidden" value={claim.id} />
                        <button className="text-button" type="submit">
                          Submit for review
                        </button>
                      </form>
                    ) : null}
                    {manager && claim.review_status === "IN_REVIEW" ? (
                      <form action={approveClaimAction}>
                        <input name="claimId" type="hidden" value={claim.id} />
                        <button className="text-button" type="submit">
                          Approve
                        </button>
                      </form>
                    ) : null}
                    {manager ? (
                      <form action={archiveMemoryRecordAction}>
                        <input name="entityTable" type="hidden" value="claims" />
                        <input name="entityId" type="hidden" value={claim.id} />
                        <input name="returnPath" type="hidden" value="/app/knowledge/claims" />
                        <button className="text-button" type="submit">
                          Archive
                        </button>
                      </form>
                    ) : null}
                    {manager ? (
                      <form action={transitionMemoryStateAction} className="row">
                        <input name="entityTable" type="hidden" value="claims" />
                        <input name="entityId" type="hidden" value={claim.id} />
                        <input name="returnPath" type="hidden" value="/app/knowledge/claims" />
                        {claim.memory_state === "HYPOTHESIS" ? (
                          <button
                            className="text-button"
                            name="targetState"
                            type="submit"
                            value="FACT"
                          >
                            Confirm FACT
                          </button>
                        ) : null}
                        <button
                          className="text-button"
                          name="targetState"
                          type="submit"
                          value="STALE"
                        >
                          Mark stale
                        </button>
                        <button
                          className="text-button"
                          name="targetState"
                          type="submit"
                          value="REJECTED"
                        >
                          Reject
                        </button>
                        <input name="explicitConfirmation" type="hidden" value="true" />
                        <input name="reason" type="hidden" value="Manager review." />
                      </form>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {canDraft ? (
        <form action={createClaimAction} className="card stack">
          <h2>Create claim draft</h2>
          <label className="field">
            Statement
            <textarea name="statement" required />
          </label>
          <label className="field">
            Conditions, comma-separated (optional)
            <input name="conditions" />
          </label>
          <label className="field">
            Exceptions, comma-separated (optional)
            <input name="exceptions" />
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
          <label className="field">
            Confidence basis (optional)
            <textarea name="confidenceBasis" />
          </label>
          <button className="button" type="submit">
            Save claim draft
          </button>
        </form>
      ) : null}
    </section>
  );
}
