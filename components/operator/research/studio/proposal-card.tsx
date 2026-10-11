"use client";
import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Eye,
  GitBranch,
  GitCompareArrows,
  Minus,
  Plus,
  ShieldCheck,
  CircleHelp,
} from "lucide-react";
import type { ChatProposal, Investigation } from "@/lib/research-studio/model";
import { proposalChanges, type ProposalChange } from "@/lib/research-studio/presentation";
import { Confirmation } from "@/components/ai-elements/research";
import { Status } from "./primitives";

export function PlanDiff({
  changes,
  allowSplit = false,
}: {
  changes: ProposalChange[] | null;
  allowSplit?: boolean;
}) {
  const [split, setSplit] = useState(false);
  if (!changes)
    return (
      <p className="st-diff-unavailable">
        The original revision is outside retained history. Request a new proposal to compare against
        your current plan.
      </p>
    );
  if (!changes.length)
    return (
      <p className="st-diff-unavailable">
        These settings already match the proposal. No plan content would change.
      </p>
    );
  return (
    <div className={`st-plan-diff ${split ? "st-diff-split" : ""}`} aria-label="Exact plan changes">
      <div className="st-diff-summary">
        <span>
          {changes.filter((c) => c.kind === "added").length} branches added ·{" "}
          {changes.filter((c) => c.kind === "changed").length} updated
        </span>
        {allowSplit && (
          <div className="st-segment">
            <button aria-pressed={!split} onClick={() => setSplit(false)}>
              Unified
            </button>
            <button aria-pressed={split} onClick={() => setSplit(true)}>
              Split
            </button>
          </div>
        )}
      </div>
      {changes.map((change, index) => (
        <section key={index} className="st-diff-branch">
          <header>
            <GitBranch size={13} />
            <strong>{change.title}</strong>
            <span>{change.kind === "added" ? "New branch" : "Updated"}</span>
          </header>
          {change.fields.slice(0, change.kind === "added" ? 1 : undefined).map((field, i) => (
            <div key={i} className="st-diff-field">
              <span>{field.label}</span>
              {field.before !== null && (
                <p className="st-diff-remove">
                  <Minus size={12} />
                  <span>
                    <small>Before</small>
                    {field.before || "Not set"}
                  </span>
                </p>
              )}
              <p className="st-diff-add">
                <Plus size={12} />
                <span>
                  <small>{field.before === null ? "Added" : "After"}</small>
                  {field.after || "Not set"}
                </span>
              </p>
            </div>
          ))}
          {change.kind === "added" && change.fields.length > 1 && (
            <details className="st-diff-settings">
              <summary>
                {change.fields.length - 1} additional branch settings
                <ChevronDown size={12} />
              </summary>
              {change.fields.slice(1).map((field, i) => (
                <div className="st-diff-field" key={i}>
                  <span>{field.label}</span>
                  <p className="st-diff-add">
                    <Plus size={12} />
                    <span>{field.after || "Not set"}</span>
                  </p>
                </div>
              ))}
            </details>
          )}
        </section>
      ))}
    </div>
  );
}

export function ProposalCard({
  item,
  proposal,
  preview,
  onPreview,
  apply,
  reject,
}: {
  item: Investigation;
  proposal: ChatProposal;
  preview: boolean;
  onPreview: () => void;
  apply: () => void;
  reject: () => void;
}) {
  const changes = useMemo(() => proposalChanges(item, proposal), [item, proposal]);
  const stale = proposal.baseRevision !== item.revision;
  if (proposal.status !== "Pending")
    return (
      <details className="st-proposal st-proposal-resolved">
        <summary>
          <Check size={14} />
          <span>{proposal.title}</span>
          <Status value={proposal.status} />
          <ChevronDown size={13} />
        </summary>
        <p className="st-proposal-context">
          Based on revision {proposal.baseRevision} · Saved proposal history
        </p>
        <PlanDiff changes={changes} />
      </details>
    );
  return (
    <div className="st-proposal">
      <header className="st-proposal-heading">
        <GitCompareArrows size={17} />
        <div>
          <strong>Proposed plan changes</strong>
          <small>
            {proposal.title} · Revision {proposal.baseRevision}
          </small>
        </div>
        <Status value="Pending review" />
      </header>
      <details className="st-operation-group">
        <summary>
          <Check size={13} />
          <span>
            {proposal.operations.length} local{" "}
            {proposal.operations.length === 1 ? "operation" : "operations"} prepared
          </span>
          <ChevronDown size={13} />
        </summary>
        {proposal.operations.map((op, i) => (
          <div className="st-operation" key={i}>
            {op.kind === "split" ? (
              <GitBranch size={13} />
            ) : op.kind === "validation" ? (
              <ShieldCheck size={13} />
            ) : (
              <CircleHelp size={13} />
            )}
            <span>
              {op.kind === "split"
                ? `Add ${op.segments.join(" and ")} child branches`
                : op.kind === "validation"
                  ? "Update independent corroboration"
                  : "Add a research question"}
            </span>
            <Check size={12} />
          </div>
        ))}
        <p>Prepared from local rules. No research or source retrieval has run.</p>
      </details>
      <div className="st-proposal-summary" aria-label="Proposal summary">
        {changes ? (
          <>
            <p>
              {changes.filter((c) => c.kind === "added").length} branches added ·{" "}
              {changes.filter((c) => c.kind === "changed").length} updated
            </p>
            <ul>
              {changes.map((change, i) => (
                <li key={i}>
                  <GitBranch size={13} />
                  <span>{change.title}</span>
                  <small>{change.kind === "added" ? "New" : "Updated"}</small>
                </li>
              ))}
            </ul>
            <small>Preview the complete changes in the branch editor.</small>
          </>
        ) : (
          <p>The original revision is outside retained history. Request a fresh proposal.</p>
        )}
      </div>
      <div className="st-proposal-actions">
        <button
          className="st-preview-button"
          aria-pressed={preview}
          onClick={onPreview}
          disabled={stale}
        >
          <Eye size={13} />
          {preview ? "Close preview" : "Preview"}
        </button>
        <Confirmation apply={apply} reject={reject} disabled={stale || !changes}>
          {stale && (
            <p role="status">
              The plan has changed. Request a fresh proposal to preserve newer edits.
            </p>
          )}
        </Confirmation>
      </div>
    </div>
  );
}
