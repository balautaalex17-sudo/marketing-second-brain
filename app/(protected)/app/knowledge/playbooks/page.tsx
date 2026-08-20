import { EmptyKnowledgeState } from "@/components/memory/empty-knowledge-state";
import { canCreateKnowledgeDraft, canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  approvePlaybookAction,
  addPlaybookStepAction,
  archiveMemoryRecordAction,
  createPlaybookAction,
  submitPlaybookAction,
  updatePlaybookAction,
} from "../../actions";

interface PlaybooksPageProps {
  searchParams: Promise<{ review?: string }>;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export default async function PlaybooksPage({ searchParams }: PlaybooksPageProps) {
  const tenant = await requireTenantContext();
  const { review } = await searchParams;
  const client = await createSupabaseServerClient();
  let query = client
    .from("playbooks")
    .select(
      "id, title, description, version, channels, prerequisites, recommended_actions, success_metrics, memory_state, review_status, confidence, archived_at",
    )
    .order("updated_at", { ascending: false });
  if (review) query = query.eq("review_status", review as never);
  const [{ data: playbooks }, { data: steps }] = await Promise.all([
    query,
    client
      .from("playbook_steps")
      .select(
        "id, playbook_id, step_order, title, instruction, conditions, required_inputs, expected_outputs, failure_conditions",
      )
      .order("playbook_id", { ascending: true })
      .order("step_order", { ascending: true }),
  ]);
  const visiblePlaybooks = playbooks?.filter((playbook) => !playbook.archived_at) ?? [];
  const manager = canManageKnowledge(tenant.role);
  const canDraft = canCreateKnowledgeDraft(tenant.role);
  return (
    <section className="stack">
      <div>
        <h1>Playbooks</h1>
        <p className="muted">Procedural drafts require review before approved retrieval.</p>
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
        <button className="button secondary-button" type="submit">
          Filter
        </button>
      </form>
      <section className="card stack">
        {visiblePlaybooks.length === 0 ? (
          <EmptyKnowledgeState />
        ) : (
          <ul className="memory-list">
            {visiblePlaybooks.map((playbook) => {
              const playbookSteps = (steps ?? []).filter(
                (step) => step.playbook_id === playbook.id,
              );
              return (
                <li key={playbook.id}>
                  <strong>{playbook.title}</strong>
                  {playbook.description ? <p>{playbook.description}</p> : null}
                  <p className="muted">
                    Version {playbook.version}; channels:{" "}
                    {stringList(playbook.channels).join(", ") || "not recorded"}
                  </p>
                  <p className="muted">
                    Evidence/provenance basis: prerequisites{" "}
                    {stringList(playbook.prerequisites).join(", ") || "not recorded"}; metrics{" "}
                    {stringList(playbook.success_metrics).join(", ") || "not recorded"}
                  </p>
                  {playbookSteps.length ? (
                    <ol>
                      {playbookSteps.map((step) => (
                        <li key={step.id}>
                          <strong>
                            {step.step_order}. {step.title}
                          </strong>
                          <br />
                          {step.instruction}
                          <span className="muted">
                            {" "}
                            Inputs: {stringList(step.required_inputs).join(", ") || "none"};
                            outputs: {stringList(step.expected_outputs).join(", ") || "none"}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {canDraft && playbook.review_status === "DRAFT" ? (
                    <details>
                      <summary>Edit structured draft and steps</summary>
                      <form action={updatePlaybookAction} className="stack compact-stack">
                        <input name="playbookId" type="hidden" value={playbook.id} />
                        <label className="field">
                          Title <input defaultValue={playbook.title} name="title" />
                        </label>
                        <label className="field">
                          Version <input defaultValue={playbook.version} name="version" />
                        </label>
                        <label className="field">
                          Channels, comma-separated{" "}
                          <input
                            defaultValue={stringList(playbook.channels).join(", ")}
                            name="channels"
                          />
                        </label>
                        <label className="field">
                          Prerequisites, comma-separated{" "}
                          <input
                            defaultValue={stringList(playbook.prerequisites).join(", ")}
                            name="prerequisites"
                          />
                        </label>
                        <label className="field">
                          Recommended actions, comma-separated{" "}
                          <textarea
                            defaultValue={stringList(playbook.recommended_actions).join(", ")}
                            name="recommendedActions"
                          />
                        </label>
                        <label className="field">
                          Success metrics, comma-separated{" "}
                          <input
                            defaultValue={stringList(playbook.success_metrics).join(", ")}
                            name="successMetrics"
                          />
                        </label>
                        <button className="text-button" type="submit">
                          Save structured draft
                        </button>
                      </form>
                      <form action={addPlaybookStepAction} className="stack compact-stack">
                        <input name="playbookId" type="hidden" value={playbook.id} />
                        <label className="field">
                          Order <input min="1" name="stepOrder" type="number" required />
                        </label>
                        <label className="field">
                          Step title <input name="title" required />
                        </label>
                        <label className="field">
                          Instruction <textarea name="instruction" required />
                        </label>
                        <label className="field">
                          Required inputs, comma-separated <input name="requiredInputs" />
                        </label>
                        <label className="field">
                          Expected outputs, comma-separated <input name="expectedOutputs" />
                        </label>
                        <label className="field">
                          Failure conditions, comma-separated <input name="failureConditions" />
                        </label>
                        <button className="text-button" type="submit">
                          Add ordered step
                        </button>
                      </form>
                    </details>
                  ) : null}
                  <p className="muted">
                    {playbook.memory_state} · {playbook.review_status} · confidence{" "}
                    {playbook.confidence}
                  </p>
                  <div className="row">
                    {playbook.review_status === "DRAFT" ? (
                      <form action={submitPlaybookAction}>
                        <input name="playbookId" type="hidden" value={playbook.id} />
                        <button className="text-button" type="submit">
                          Submit for review
                        </button>
                      </form>
                    ) : null}
                    {manager && playbook.review_status === "IN_REVIEW" ? (
                      <form action={approvePlaybookAction}>
                        <input name="playbookId" type="hidden" value={playbook.id} />
                        <button className="text-button" type="submit">
                          Approve
                        </button>
                      </form>
                    ) : null}
                    {manager ? (
                      <form action={archiveMemoryRecordAction}>
                        <input name="entityTable" type="hidden" value="playbooks" />
                        <input name="entityId" type="hidden" value={playbook.id} />
                        <input name="returnPath" type="hidden" value="/app/knowledge/playbooks" />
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
        <form action={createPlaybookAction} className="card stack">
          <h2>Create playbook draft</h2>
          <label className="field">
            Title
            <input name="title" required />
          </label>
          <label className="field">
            Version <input defaultValue="1.0.0" name="version" />
          </label>
          <label className="field">
            Business types, comma-separated <input name="businessTypes" />
          </label>
          <label className="field">
            Channels, comma-separated <input name="channels" />
          </label>
          <label className="field">
            Prerequisites, comma-separated <textarea name="prerequisites" />
          </label>
          <label className="field">
            Required information, comma-separated <textarea name="requiredInformation" />
          </label>
          <label className="field">
            Recommended actions, comma-separated <textarea name="recommendedActions" />
          </label>
          <label className="field">
            Prohibited actions, comma-separated <textarea name="prohibitedActions" />
          </label>
          <label className="field">
            Success metrics, comma-separated <textarea name="successMetrics" />
          </label>
          <label className="field">
            Scale conditions, comma-separated <textarea name="scaleConditions" />
          </label>
          <label className="field">
            Stop conditions, comma-separated <textarea name="stopConditions" />
          </label>
          <label className="field">
            Exceptions, comma-separated <textarea name="exceptions" />
          </label>
          <label className="field">
            Description
            <textarea name="description" />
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
            Save playbook draft
          </button>
        </form>
      ) : null}
    </section>
  );
}
