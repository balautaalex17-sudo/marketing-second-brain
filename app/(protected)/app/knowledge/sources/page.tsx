import { EmptyKnowledgeState } from "@/components/memory/empty-knowledge-state";
import { canCreateKnowledgeDraft, canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  addSourceVersionAction,
  approveSourceAction,
  archiveMemoryRecordAction,
  createSourceAction,
  submitSourceAction,
  updateSourceAction,
} from "../../actions";

interface SourcesPageProps {
  searchParams: Promise<{ review?: string }>;
}

export default async function SourcesPage({ searchParams }: SourcesPageProps) {
  const tenant = await requireTenantContext();
  const { review } = await searchParams;
  const client = await createSupabaseServerClient();
  let query = client
    .from("sources")
    .select(
      "id, title, source_type, rights_status, review_status, attribution, publisher, external_reference, permitted_use, rights_notes, summary, archived_at, created_at",
    )
    .order("created_at", { ascending: false });
  if (review) query = query.eq("review_status", review as never);
  const [{ data: sources }, { data: sourceVersions }] = await Promise.all([
    query,
    client.from("source_versions").select("id, source_id, version_label, locator, notes"),
  ]);
  const visibleSources = sources?.filter((source) => !source.archived_at) ?? [];
  const canDraft = canCreateKnowledgeDraft(tenant.role);
  const manager = canManageKnowledge(tenant.role);
  return (
    <section className="stack">
      <div>
        <h1>Sources</h1>
        <p className="muted">
          A provenance and rights registry. Phase 2 does not ingest source bodies.
        </p>
      </div>
      <form className="row" method="get">
        <label className="field">
          Review status
          <select defaultValue={review ?? ""} name="review">
            <option value="">All visible</option>
            <option value="DRAFT">Draft</option>
            <option value="IN_REVIEW">In review</option>
            <option value="APPROVED">Approved</option>
          </select>
        </label>
        <button className="button secondary-button" type="submit">
          Filter
        </button>
      </form>
      <section className="card stack">
        {visibleSources.length === 0 ? (
          <EmptyKnowledgeState />
        ) : (
          <ul className="memory-list">
            {visibleSources.map((source) => {
              const versions = (sourceVersions ?? []).filter(
                (version) => version.source_id === source.id,
              );
              return (
                <li key={source.id}>
                  <strong>{source.title}</strong>
                  <p className="muted">
                    {source.source_type} · rights: {source.rights_status} · {source.review_status}
                  </p>
                  {source.attribution ? <p>Attribution: {source.attribution}</p> : null}
                  {source.publisher ? <p className="muted">Publisher: {source.publisher}</p> : null}
                  {source.external_reference ? (
                    <p className="muted">Reference: {source.external_reference}</p>
                  ) : null}
                  {source.rights_notes ? (
                    <p className="muted">Rights notes: {source.rights_notes}</p>
                  ) : null}
                  {source.summary ? <p>{source.summary}</p> : null}
                  <p className="muted">
                    Versions:{" "}
                    {versions.map((version) => version.version_label).join(", ") || "none"}
                  </p>
                  {canDraft && source.review_status === "DRAFT" ? (
                    <details>
                      <summary>Edit draft / add version metadata</summary>
                      <form action={updateSourceAction} className="stack compact-stack">
                        <input name="sourceId" type="hidden" value={source.id} />
                        <label className="field">
                          Title <input defaultValue={source.title} name="title" />
                        </label>
                        <label className="field">
                          Publisher <input defaultValue={source.publisher ?? ""} name="publisher" />
                        </label>
                        <label className="field">
                          External reference{" "}
                          <input
                            defaultValue={source.external_reference ?? ""}
                            name="externalReference"
                          />
                        </label>
                        <label className="field">
                          Rights notes{" "}
                          <textarea defaultValue={source.rights_notes ?? ""} name="rightsNotes" />
                        </label>
                        <button className="text-button" type="submit">
                          Save draft metadata
                        </button>
                      </form>
                      <form action={addSourceVersionAction} className="stack compact-stack">
                        <input name="sourceId" type="hidden" value={source.id} />
                        <label className="field">
                          Version label <input name="versionLabel" required />
                        </label>
                        <label className="field">
                          Locator <input name="locator" />
                        </label>
                        <label className="field">
                          Version notes <textarea name="notes" />
                        </label>
                        <button className="text-button" type="submit">
                          Add source version metadata
                        </button>
                      </form>
                    </details>
                  ) : null}
                  <div className="row">
                    {source.review_status === "DRAFT" ? (
                      <form action={submitSourceAction}>
                        <input name="sourceId" type="hidden" value={source.id} />
                        <button className="text-button" type="submit">
                          Submit for review
                        </button>
                      </form>
                    ) : null}
                    {manager && source.review_status === "IN_REVIEW" ? (
                      <form action={approveSourceAction}>
                        <input name="sourceId" type="hidden" value={source.id} />
                        <button className="text-button" type="submit">
                          Approve
                        </button>
                      </form>
                    ) : null}
                    {manager ? (
                      <form action={archiveMemoryRecordAction}>
                        <input name="entityTable" type="hidden" value="sources" />
                        <input name="entityId" type="hidden" value={source.id} />
                        <input name="returnPath" type="hidden" value="/app/knowledge/sources" />
                        <button className="text-button" type="submit">
                          Archive
                        </button>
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
        <form action={createSourceAction} className="card stack">
          <h2>Register source draft</h2>
          <label className="field">
            Title
            <input name="title" required />
          </label>
          <label className="field">
            Type
            <select defaultValue="OTHER" name="sourceType">
              <option value="OFFICIAL_DOCUMENTATION">Official documentation</option>
              <option value="RESEARCH_PAPER">Research paper</option>
              <option value="CASE_STUDY">Case study</option>
              <option value="EXPERT">Expert</option>
              <option value="CUSTOMER_DATA">Customer data</option>
              <option value="INTERNAL">Internal</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="field">
            Rights status
            <select defaultValue="UNKNOWN" name="rightsStatus">
              <option value="UNKNOWN">Unknown</option>
              <option value="USER_OWNED">User owned</option>
              <option value="PUBLIC_DOMAIN">Public domain</option>
              <option value="AUTHORIZED_INTERNAL">Authorized internal</option>
              <option value="LICENSED_COMMERCIAL">Licensed commercial</option>
              <option value="RESTRICTED">Restricted</option>
            </select>
          </label>
          <label className="field">
            Canonical URL (optional)
            <input name="canonicalUrl" type="url" />
          </label>
          <label className="field">
            Publisher (optional)
            <input name="publisher" />
          </label>
          <label className="field">
            External reference (optional)
            <input name="externalReference" />
          </label>
          <label className="field">
            Attribution (optional)
            <input name="attribution" />
          </label>
          <label className="field">
            Permitted use (optional)
            <textarea name="permittedUse" />
          </label>
          <label className="field">
            Rights notes (optional)
            <textarea name="rightsNotes" />
          </label>
          <label className="field">
            Summary metadata only (optional)
            <textarea name="summary" />
          </label>
          <button className="button" type="submit">
            Save source draft
          </button>
        </form>
      ) : null}
    </section>
  );
}
