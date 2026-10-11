"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { ArrowRight, X } from "lucide-react";
import { generatePlan } from "@/lib/research-studio/model";
import { planningFingerprint, planFreshness } from "@/lib/research-studio/brief";
import { readinessRequests } from "@/lib/research-studio/continuity";
import { Button } from "./primitives";
import { useStudio } from "./context";
import { ResearchStatus } from "./research-status";
import { ResearchAttentionAction } from "./research-attention-action";

export function BriefActions({
  onOpenPlan,
  children,
}: {
  onOpenPlan: () => void;
  children: ReactNode;
}) {
  const { item, store, workspace, saved, error, conflict } = useStudio();
  const [replace, setReplace] = useState(false);
  const [planningError, setPlanningError] = useState("");
  if (!item) return null;
  const freshness = planFreshness(item);
  const requests = readinessRequests(workspace, item.id);
  const missingObjective = !item.brief.objective.trim();
  const evidence = item.plan.evidence.length > 0;
  const build = () => {
    try {
      const current = store.getSnapshot().workspace.investigations.find((i) => i.id === item.id)!;
      if (current.plan.evidence.length)
        throw Error("Edit the existing branches to preserve saved evidence links.");
      const branches = generatePlan(current);
      store.change(
        item.id,
        freshness === "none" ? "Build research plan" : "Update research outline",
        (next) => {
          next.plan.branches = branches;
          next.plan.builtFrom = planningFingerprint(next);
        },
      );
      const snapshot = store.getSnapshot();
      if (!snapshot.saved)
        throw Error(snapshot.error || "The plan could not be saved. Retry saving.");
      store.preferences({ selectedId: branches[0].id });
      setReplace(false);
      setPlanningError("");
      onOpenPlan();
    } catch (error) {
      setPlanningError((error as Error).message);
    }
  };
  const act = () => {
    if (planningError) {
      store.commit(store.getSnapshot().workspace);
      if (store.getSnapshot().saved) {
        const current = store.getSnapshot().workspace.investigations.find((i) => i.id === item.id)!;
        if (planFreshness(current) === "current") {
          setPlanningError("");
          onOpenPlan();
        } else build();
      } else setPlanningError(store.getSnapshot().error);
      return;
    }
    if (freshness === "current" || freshness === "unknown" || evidence) onOpenPlan();
    else if (freshness === "stale") setReplace(true);
    else build();
  };
  const label = planningError
    ? "Retry"
    : freshness === "none"
      ? "Build research plan"
      : freshness === "stale"
        ? "Update research plan"
        : "Open research plan";
  return (
    <section className="rb-action-area rb-readiness" aria-label="Research readiness">
      <header className="rb-readiness-heading">
        <h3>Research readiness</h3>
        <ResearchStatus
          state={saved ? "Saved" : error ? "Unavailable" : "Running"}
          label={saved ? "Draft saved" : error ? "Draft not saved" : "Saving draft"}
          variant={error ? "emphasized" : "neutral"}
          compact
          pending={!saved && !error}
          announce
        />
      </header>
      {children}
      <div className="rb-readiness-decision">
        <div className="rs-readiness-copy">
          {requests.length ? (
            <ResearchAttentionAction
              summary={
                requests.length === 1
                  ? "requirement needs attention"
                  : "requirements need attention"
              }
              count={requests.length}
              state={
                requests.some((r) => r.state === "Blocked")
                  ? "Blocked"
                  : requests.some((r) => r.state === "Needs input")
                    ? "Needs input"
                    : "Ready for review"
              }
              description={`${requests[0].title}${requests[0].source ? ` · ${requests[0].source.title}` : ""}`}
              action="Review requirements"
              preview={requests[0].why}
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("studio-attention", { detail: { requestId: requests[0].id } }),
                )
              }
            />
          ) : freshness === "stale" ? (
            <ResearchAttentionAction
              summary="Research plan needs updating"
              description="Brief or protocol changed"
              action={label}
              onClick={act}
              disabled={conflict}
            />
          ) : (
            <ResearchStatus
              state="Configured"
              label="Requirements complete"
              variant="emphasized"
              marker
              announce
            />
          )}
          {(freshness !== "stale" || requests.length > 0) && (
            <ResearchStatus
              className="rs-freshness"
              state={freshness === "stale" || missingObjective ? "Needs input" : "Saved"}
              label={
                freshness === "none"
                  ? missingObjective
                    ? "Add an objective to build an outline"
                    : "Ready to shape your first outline"
                  : freshness === "current"
                    ? "Research plan matches this brief"
                    : freshness === "stale"
                      ? "Research plan needs updating · Brief or protocol changed"
                      : "Saved research outline available"
              }
              compact
              announce
            />
          )}
        </div>
        {(requests.length > 0 || freshness !== "stale") && (
          <Button
            primary
            disabled={conflict || (missingObjective && freshness === "none")}
            onClick={act}
          >
            {label}
            <ArrowRight size={14} />
          </Button>
        )}
      </div>
      {evidence && freshness === "stale" && (
        <p className="rb-plan-guard">Edit the saved branches to retain their evidence links.</p>
      )}
      {planningError && (
        <p className="rb-inline-error" role="alert">
          {planningError}
        </p>
      )}
      <Dialog.Root open={replace} onOpenChange={setReplace}>
        <Dialog.Portal>
          <Dialog.Overlay className="st-modal-overlay" />
          <Dialog.Content className="rb-rebuild-dialog">
            <Dialog.Title>Update the starting outline?</Dialog.Title>
            <Dialog.Description>
              This replaces the current branches with an outline using your latest brief and
              protocol. Sources stay attached. The previous plan remains in revision history and can
              be restored with Undo.
            </Dialog.Description>
            <Dialog.Close className="rb-icon rb-dialog-close" aria-label="Close rebuild review">
              <X size={16} />
            </Dialog.Close>
            <div>
              <Button onClick={() => setReplace(false)}>Keep current plan</Button>
              <Button primary onClick={build}>
                Update outline
                <ArrowRight size={14} />
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
