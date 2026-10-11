"use client";
import { useEffect, useRef } from "react";
import {
  Plus,
  CircleHelp,
  Files,
  GitBranch,
  FlaskConical,
  ShieldCheck,
  ChevronRight,
  FileOutput,
  Eye,
} from "lucide-react";
import { uid, type ChatProposal, type ResearchBranch } from "@/lib/research-studio/model";
import { branchReadiness, proposalChanges } from "@/lib/research-studio/presentation";
import { useStudio } from "./context";
import { Button, Field, Section, Select, Status, Tokens } from "./primitives";
import { QuestionRows } from "./question-rows";
import { SourceCard } from "./source-card";
import { PlanDiff } from "./proposal-card";
import { ResearchStatus } from "./research-status";
import { ResearchAttentionAction } from "./research-attention-action";
import { branchResearchStatus } from "@/lib/research-studio/status";
function openRequirement(id: string) {
  const element = document.getElementById(`st-requirement-${id}`);
  if (!element) return;
  if (element instanceof HTMLDetailsElement) element.open = true;
  element.scrollIntoView({ block: "start", behavior: "auto" });
  (
    element.querySelector<HTMLElement>("input, textarea, select, button") ||
    element.querySelector<HTMLElement>("summary")
  )?.focus({ preventScroll: true });
}
export function BranchEditor({
  branch,
  initialRequirement,
  preview,
  inspectSource,
}: {
  branch: ResearchBranch;
  initialRequirement?: string;
  preview?: ChatProposal;
  inspectSource: (id: string) => void;
}) {
  const { item, store } = useStudio();
  const previewPanel = useRef<HTMLElement>(null);
  const previewId = preview?.id;
  useEffect(() => {
    if (initialRequirement) openRequirement(initialRequirement);
  }, [branch.id, initialRequirement]);
  useEffect(() => {
    if (!previewId || !previewPanel.current) return;
    previewPanel.current.scrollIntoView({ block: "start", behavior: "auto" });
    previewPanel.current.focus({ preventScroll: true });
  }, [previewId]);
  if (!item) return null;
  const readiness = branchReadiness(item, branch);
  const status = branchResearchStatus(readiness, branch.status === "Blocked");
  const change = <K extends keyof ResearchBranch>(key: K, value: ResearchBranch[K]) =>
    store.change(item.id, `Edit ${branch.title}: ${key}`, (next) => {
      const b = next.plan.branches.find((b) => b.id === branch.id)!;
      b[key] = value;
      if (key === "sourceIds")
        next.plan.sources.forEach((source) => {
          if (b.sourceIds.includes(source.id) && source.stage === "Planned")
            source.stage = "Assigned";
        });
      if (key === "question") b.status = String(value).trim() ? "Configured" : "Missing input";
    });
  const field = (key: keyof ResearchBranch, label: string, multiline = true) => (
    <Field
      label={label}
      value={String(branch[key])}
      multiline={multiline}
      onChange={(value) => change(key, value as never)}
    />
  );
  const tokens = (key: keyof ResearchBranch, label: string) => (
    <Tokens
      label={label}
      values={branch[key] as string[]}
      onChange={(value) => change(key, value as never)}
    />
  );
  const editQuestions = (mutate: (questions: ResearchBranch["questions"]) => void) => {
    const questions = structuredClone(branch.questions);
    mutate(questions);
    change("questions", questions);
  };
  return (
    <article className={`st-branch-editor ${preview ? "st-proposal-preview" : ""}`}>
      <div className="st-editor-heading">
        <input
          aria-label="Branch title"
          className="st-title-input"
          value={branch.title}
          onChange={(e) => change("title", e.target.value)}
        />
        <ResearchStatus
          state={status.state}
          label={status.label}
          variant="emphasized"
          description="Readiness reflects the saved questions, methods, assigned sources and validation rules. Configuration does not indicate execution or validated evidence."
        />
      </div>
      <div className="st-branch-facts" aria-label="Branch planning summary">
        <span>
          <CircleHelp size={13} />
          {readiness.defined} of {readiness.questionCount} questions defined
        </span>
        <span>
          <Files size={13} />
          {readiness.assigned.length} {readiness.assigned.length === 1 ? "source" : "sources"}{" "}
          assigned
        </span>
        <span>
          <GitBranch size={13} />
          {branch.prerequisites.length
            ? `${branch.prerequisites.length} ${branch.prerequisites.length === 1 ? "prerequisite" : "prerequisites"}`
            : "Independent"}
        </span>
      </div>
      <details className="st-parent-settings">
        <summary>
          <GitBranch size={13} />
          {branch.parentId
            ? item.plan.branches.find((b) => b.id === branch.parentId)?.title
            : "Top-level branch"}
          <ChevronRight size={12} />
        </summary>
        <label className="st-field">
          <span>Parent branch</span>
          <select
            aria-label="Parent branch"
            value={branch.parentId || ""}
            onChange={(e) => {
              try {
                change("parentId", e.target.value || null);
              } catch (error) {
                window.dispatchEvent(
                  new CustomEvent("studio-error", { detail: (error as Error).message }),
                );
              }
            }}
          >
            <option value="">Top-level branch</option>
            {item.plan.branches
              .filter((b) => b.id !== branch.id)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
          </select>
        </label>
      </details>
      {preview && (
        <aside
          ref={previewPanel}
          tabIndex={-1}
          className="st-branch-preview"
          aria-label="Proposal preview"
        >
          <h2>
            <Eye size={16} />
            Proposed plan changes
          </h2>
          <p>
            The saved plan is unchanged until Apply. Review new branches and changed values below.
          </p>
          <PlanDiff changes={proposalChanges(item, preview)} allowSplit />
        </aside>
      )}
      <Section
        id="st-requirement-questions"
        title="Research questions"
        icon={<CircleHelp size={16} />}
        meta={<span>{branch.questions.length + 1} questions</span>}
      >
        <label className="st-primary-question">
          <span>Primary question</span>
          <textarea
            rows={2}
            aria-label="Primary research question"
            value={branch.question}
            placeholder="What should this branch help you understand?"
            onChange={(e) => change("question", e.target.value)}
          />
        </label>
        <QuestionRows
          questions={branch.questions}
          onChange={(value) => change("questions", value)}
        />
        <Button
          onClick={() =>
            editQuestions((list) => {
              list.push({ id: uid(), text: "", notes: "" });
            })
          }
        >
          <Plus size={14} />
          Add question
        </Button>
        <details className="st-branch-notes">
          <summary>Branch notes{branch.notes ? " · Notes attached" : ""}</summary>
          {field("notes", "Branch notes")}
        </details>
      </Section>
      <div className="rs-requirement-list" aria-label="Research requirements">
        {readiness.requirements
          .filter((r) => r.id !== "questions")
          .map((r) => (
            <ResearchAttentionAction
              key={r.id}
              summary={r.label}
              description={r.detail}
              state={
                r.status === "Ready"
                  ? "Configured"
                  : r.status === "Blocked" && status.state === "Blocked"
                    ? "Blocked"
                    : "Needs input"
              }
              action={r.status === "Ready" ? "Review" : "Configure"}
              variant="row"
              onClick={() => openRequirement(r.id)}
            />
          ))}
      </div>
      <Section
        id="st-requirement-methodology"
        title="Methodology"
        icon={<FlaskConical size={16} />}
        meta={<Status value={readiness.requirements[1].status} />}
        collapsible
      >
        {field("approach", "Branch research approach", false)}
        {field("comparisonGroups", "Comparison groups")}
        {tokens("methods", "Branch research methods")}
        {field("variables", "Key variables")}
        {field("analysis", "Expected analysis")}
      </Section>
      <section className="st-branch-references">
        <header>
          <h2>
            <Files size={16} />
            Assigned sources
          </h2>
          <button onClick={() => inspectSource("")}>
            Browse sources
            <ChevronRight size={12} />
          </button>
        </header>
        {readiness.sources.length ? (
          readiness.sources.map((source) => (
            <SourceCard key={source.id} source={source} inspect={inspectSource} />
          ))
        ) : (
          <p className="st-source-empty">
            <ResearchStatus state="Needs input" label="No sources assigned" variant="emphasized" />
            Add references to make this question inspectable.
          </p>
        )}
      </section>
      <Section
        id="st-requirement-sources"
        title="Sources & evidence"
        icon={<Files size={16} />}
        meta={<Status value={readiness.requirements[2].status} />}
        collapsible
      >
        {tokens("requiredTypes", "Required source types")}
        {tokens("discover", "Sources to discover")}
        {field("restrictions", "Source restrictions")}
        {field("freshness", "Freshness requirements", false)}
        <div className="st-field">
          <span>Assign existing sources</span>
          {item.plan.sources.length ? (
            item.plan.sources.map((s) => (
              <label className="st-checkbox" key={s.id}>
                <input
                  type="checkbox"
                  checked={branch.sourceIds.includes(s.id)}
                  onChange={(e) =>
                    change(
                      "sourceIds",
                      e.target.checked
                        ? [...branch.sourceIds, s.id]
                        : branch.sourceIds.filter((id) => id !== s.id),
                    )
                  }
                />
                <span>{s.title}</span>
                <Status value={s.stage} />
              </label>
            ))
          ) : (
            <p className="st-muted">Add documents or URLs in Sources, then assign them here.</p>
          )}
        </div>
      </Section>
      <Section
        id="st-requirement-validation"
        title="Validation"
        icon={<ShieldCheck size={16} />}
        meta={<Status value={readiness.requirements[3].status} />}
        collapsible
      >
        {field("corroboration", "Branch corroboration")}
        {field("contradictions", "Branch contradiction checks")}
        {field("quality", "Branch quality requirements")}
        {field("evidenceRequirements", "Branch evidence requirements")}
        {field("alternatives", "Branch alternative explanations")}
        {field("uncertainty", "Branch uncertainty handling")}
      </Section>
      <Section
        title="Dependencies"
        icon={<GitBranch size={16} />}
        meta={<span>{branch.prerequisites.length} prerequisites</span>}
        collapsible
      >
        <p className="st-muted">
          Branches without prerequisites can proceed independently. A cycle is rejected before
          saving.
        </p>
        {item.plan.branches
          .filter((b) => b.id !== branch.id)
          .map((b) => (
            <label className="st-checkbox" key={b.id}>
              <input
                type="checkbox"
                checked={branch.prerequisites.includes(b.id)}
                onChange={(e) => {
                  try {
                    change(
                      "prerequisites",
                      e.target.checked
                        ? [...branch.prerequisites, b.id]
                        : branch.prerequisites.filter((id) => id !== b.id),
                    );
                  } catch (e) {
                    window.dispatchEvent(
                      new CustomEvent("studio-error", { detail: (e as Error).message }),
                    );
                  }
                }}
              />
              <span>{b.title}</span>
            </label>
          ))}
        {field("dependencyNotes", "Sequential requirements")}
      </Section>
      <Section
        title="Outputs & resources"
        icon={<FileOutput size={16} />}
        meta={<span>{branch.deliverables.length} deliverables</span>}
        collapsible
      >
        {field("expectedFindings", "Expected findings to investigate")}
        {tokens("deliverables", "Branch deliverables")}
        <Select
          label="Detail level"
          value={branch.detail}
          options={["Quick", "Standard", "Deep"]}
          onChange={(v) => change("detail", v)}
        />
        <label className="st-field">
          <span>Branch source limit</span>
          <input
            aria-label="Branch source limit"
            type="number"
            min={1}
            max={500}
            value={branch.sourceLimit}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (value >= 1 && value <= 500) change("sourceLimit", value);
            }}
          />
        </label>
        {field("timeLimit", "Branch time limit", false)}
        {field("completion", "Completion criteria")}
      </Section>
    </article>
  );
}
