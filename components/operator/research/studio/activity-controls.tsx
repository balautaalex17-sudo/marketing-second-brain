"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  Editable,
  EditableArea,
  EditableInput,
  EditablePreview,
  EditableLabel,
  EditableToolbar,
  EditableSubmit,
  EditableCancel,
} from "@/components/ui/editable";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  fieldError,
  requirementSuggestions,
  requirementValue,
} from "@/lib/research-studio/activity-editing";
import {
  investigationState,
  selectContinuityRequests,
  type ContinuityRequest,
} from "@/lib/research-studio/continuity";
import { planFreshness } from "@/lib/research-studio/brief";
import type { Investigation } from "@/lib/research-studio/model";
import { useStudio } from "./context";
import { researchStatusState } from "@/lib/research-studio/status";
import { ResearchStatus } from "./research-status";

export function Status({ children }: { children: string }) {
  return (
    <ResearchStatus
      state={researchStatusState(children)}
      label={children}
      variant="emphasized"
      compact
    />
  );
}

const draftKey = (key: string) => `second-brain-activity-draft:${key}`;
type FieldDraft = { value: string; revision: number };
function readDraft(key: string | undefined, value: string, revision: number): FieldDraft {
  try {
    const saved = key ? JSON.parse(sessionStorage.getItem(draftKey(key)) || "null") : null;
    if (
      saved &&
      typeof saved.value === "string" &&
      saved.value.length <= 3000 &&
      Number.isInteger(saved.revision)
    )
      return saved;
  } catch {
    /* Editing remains usable when browser draft storage is unavailable. */
  }
  return { value, revision };
}

export function InlineField({
  label,
  value,
  revision,
  onSave,
  onCancel,
  required = true,
  storageKey,
  guidance,
  question,
  suggestions = [],
  disabled = false,
}: {
  label: string;
  value: string;
  revision: number;
  onSave: (value: string, expectedRevision: number) => boolean;
  onCancel?: () => void;
  required?: boolean;
  storageKey?: string;
  guidance?: string;
  question?: string;
  suggestions?: { value: string; origin: string }[];
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(() => readDraft(storageKey, value, revision));
  const [editing, setEditing] = useState(!!onCancel);
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const stale = draft.revision !== revision;
  const validation = fieldError(draft.value, label, required);
  const update = (nextValue: string, nextRevision = draft.revision) => {
    const next = { value: nextValue, revision: nextRevision };
    setDraft(next);
    try {
      if (storageKey) sessionStorage.setItem(draftKey(storageKey), JSON.stringify(next));
    } catch {
      /* The controlled draft still survives collapse in this mounted editor. */
    }
  };
  const cancel = () => {
    if (onCancel) onCancel();
    else {
      setDraft({ value, revision });
      setEditing(false);
      setTouched(false);
    }
  };
  const save = () => {
    setTouched(true);
    if (validation || stale || disabled) return;
    if (onSave(draft.value.trim(), draft.revision)) {
      try {
        if (storageKey) sessionStorage.removeItem(draftKey(storageKey));
      } catch {
        /* Saved research does not depend on draft cleanup. */
      }
      setEditing(false);
    }
  };
  return (
    <Editable
      className={`ct-editable${question ? " ct-question-field" : ""}`}
      value={draft.value}
      editing={editing}
      onEditingChange={setEditing}
      onValueChange={(v) => {
        update(v);
        setTouched(true);
      }}
      onSubmit={save}
      disabled={disabled}
      required={required}
      invalid={touched && !!validation}
      placeholder={
        question
          ? label === "Target population"
            ? "Enter audience"
            : "Enter question"
          : required
            ? `Describe ${label.toLowerCase()}`
            : "None recorded. Select to edit."
      }
    >
      <EditableLabel className={question ? "ct-edit-question" : undefined}>
        {question || label}
      </EditableLabel>
      <EditableArea>
        <EditablePreview className="ct-edit-preview" aria-label={`Edit ${label.toLowerCase()}`} />
        <EditableInput
          ref={input}
          aria-label={label}
          maxLength={3000}
          aria-describedby={id}
          onBlur={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            }
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              save();
            }
          }}
        />
      </EditableArea>
      <div id={id} className="ct-field-guidance">
        {editing && touched && validation ? (
          <p className="ct-field-error" role="alert">
            {validation}
          </p>
        ) : (
          guidance && <p>{guidance}</p>
        )}
        {editing && stale && (
          <p className="ct-field-error" role="alert">
            Research changed since this draft.{" "}
            <button
              type="button"
              onClick={() => {
                update(draft.value, revision);
                input.current?.focus();
              }}
            >
              Keep draft against current revision
            </button>
          </p>
        )}
      </div>
      {editing && !!suggestions.length && (
        <fieldset
          className="ct-suggestions"
          disabled={disabled}
          onKeyDown={(e) => {
            if (e.key.startsWith("Arrow") || e.key === " ") e.stopPropagation();
            if (e.key === "Escape" || e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") cancel();
              else save();
            }
          }}
        >
          <legend className="st-sr-only">
            {label === "Target population" ? "Saved audiences" : "Saved questions"}
          </legend>
          {suggestions.map((s, index) => {
            const selected = draft.value.trim() === s.value.trim();
            const originId = `${id}-origin-${index}`;
            return (
              <label className="ct-suggestion" key={s.value} data-selected={selected || undefined}>
                <input
                  type="radio"
                  name={`${id}-suggestion`}
                  value={s.value}
                  checked={selected}
                  aria-label={s.value}
                  aria-describedby={s.origin ? originId : undefined}
                  onChange={() => {
                    update(s.value);
                    setTouched(true);
                  }}
                />
                <span className="ct-suggestion-copy">
                  <span>{s.value}</span>
                  {s.origin && <small id={originId}>{s.origin}</small>}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      <EditableToolbar>
        <EditableSubmit
          disabled={!!validation || stale || disabled}
          onClick={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {question ? "Save changes" : "Save change"}
        </EditableSubmit>
        <EditableCancel
          onClick={(e) => {
            e.preventDefault();
            cancel();
          }}
        >
          Cancel
        </EditableCancel>
      </EditableToolbar>
    </Editable>
  );
}

export function RequirementEditor({
  request,
  item,
  onSave,
  onCancel,
}: {
  request: ContinuityRequest;
  item: Investigation;
  onSave: (value: string, revision: number) => boolean;
  onCancel: () => void;
}) {
  const { workspace, conflict, error } = useStudio();
  const population = request.kind === "population";
  return (
    <div className="ct-requirement-editor">
      <InlineField
        label={population ? "Target population" : "Research question"}
        question={
          population
            ? "Who should this research cover?"
            : "What should this research branch answer?"
        }
        value={requirementValue(request, item)}
        revision={item.revision}
        storageKey={request.id}
        onSave={onSave}
        onCancel={onCancel}
        disabled={conflict || !!error}
        suggestions={requirementSuggestions(request, item, workspace)}
      />
    </div>
  );
}

export function SourceResolution({
  request,
  onSave,
}: {
  request: ContinuityRequest;
  onSave: (access: string, expectedRevisions: Record<string, number>) => boolean;
}) {
  const { workspace, conflict, error } = useStudio();
  const source = request.source!;
  const [draft, setDraft] = useState<{ access: string; revisions: Record<string, number> } | null>(
    null,
  );
  const changed = !!draft && draft.access !== source.access;
  const stale =
    !!draft &&
    Object.entries(draft.revisions).some(
      ([id, revision]) => workspace.investigations.find((i) => i.id === id)?.revision !== revision,
    );
  const id = useId();
  const edit = (access: string) =>
    setDraft({
      access,
      revisions:
        draft?.revisions ||
        Object.fromEntries(
          request.members.map((m) => {
            const item = workspace.investigations.find(
              (i) => i.id === m.requirement.investigationId,
            )!;
            return [item.id, item.revision];
          }),
        ),
    });
  return (
    <section className="ct-resolution" aria-label="Source access assessment">
      <h3>Resolve access requirement</h3>
      <ResearchStatus
        className="rs-source-assessment"
        state={researchStatusState(source.access)}
        label={
          source.access === "Restricted"
            ? "Source unavailable"
            : source.access === "Permission required"
              ? "Access confirmation needed"
              : "Access assessment saved"
        }
        variant="emphasized"
        marker
        announce
        description="This is the saved access assessment. Changing it does not grant permission or retrieve source material."
      />
      <label id={id}>Recorded source access</label>
      <Select
        value={draft?.access || source.access}
        onValueChange={edit}
        disabled={conflict || !!error}
      >
        <SelectTrigger className="ct-select-trigger" aria-labelledby={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="ct-select-content">
          {["Public", "User supplied", "Permission required", "Restricted"].map((access) => (
            <SelectItem key={access} value={access}>
              {access}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="ct-resolution-effect">
        {new Set(request.members.map((m) => m.requirement.investigationId)).size > 1
          ? "Updates the access assessment in every linked investigation."
          : "Updates this source’s access assessment in the investigation."}
      </p>
      <p className="ct-access-boundary">
        Recording access does not grant permission or retrieve this document.
      </p>
      {stale && (
        <p className="ct-field-error" role="alert">
          Related research changed. Cancel and choose the assessment again.
        </p>
      )}
      <div className="ct-resolution-actions">
        <button
          type="button"
          className="ct-button ct-primary"
          disabled={!changed || stale || conflict || !!error}
          onClick={() => {
            if (draft && onSave(draft.access, draft.revisions)) setDraft(null);
          }}
        >
          Save change
        </button>
        <button
          type="button"
          className="ct-button"
          disabled={!draft}
          onClick={() => setDraft(null)}
        >
          Cancel
        </button>
      </div>
    </section>
  );
}

export function ContextPreview({
  item,
  children,
  onInspect,
  disabled = false,
}: {
  item: Investigation;
  children: ReactNode;
  onInspect: () => void;
  disabled?: boolean;
}) {
  const [peek, setPeek] = useState(false);
  const { workspace } = useStudio();
  const missing = selectContinuityRequests(workspace).filter((r) =>
    r.members.some((m) => m.requirement.investigationId === item.id),
  );
  return (
    <HoverCard open={!disabled && peek} onOpenChange={setPeek} openDelay={350} closeDelay={100}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          className="ct-investigation-ref"
          aria-label={`Preview ${item.brief.title}`}
          onFocus={() => setPeek(true)}
          onBlur={() => setPeek(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setPeek(false);
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            setPeek(false);
            onInspect();
          }}
        >
          {children}
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="ct-preview" side="top" align="start">
        <header>
          <strong>{item.brief.title}</strong>
          <Status>{investigationState(item)}</Status>
        </header>
        <p>{item.brief.objective || "No research objective recorded."}</p>
        <dl>
          <dt>Research scope</dt>
          <dd>
            {item.protocol.population || "Population not specified"} ·{" "}
            {item.protocol.geography || "Geography not specified"}
          </dd>
          <dt>Plan state</dt>
          <dd>
            {planFreshness(item) === "current"
              ? "Matches the current brief"
              : planFreshness(item) === "stale"
                ? "Brief or protocol has changed"
                : item.plan.branches.length
                  ? "Saved outline available"
                  : "No outline built"}
          </dd>
          <dt>Missing requirements</dt>
          <dd>
            {missing
              .map((r) => r.title)
              .slice(0, 3)
              .join(" · ") || "None"}
            {missing.length > 3 ? ` · ${missing.length - 3} more` : ""}
          </dd>
        </dl>
      </HoverCardContent>
    </HoverCard>
  );
}

export function ContextSection({ children }: { children: ReactNode }) {
  return (
    <Collapsible className="ct-additional-context">
      <CollapsibleTrigger className="ct-context-toggle">
        <span>
          Additional context<small>Objective, scope and source requirements</small>
        </span>
        <ChevronDown size={16} />
      </CollapsibleTrigger>
      <CollapsibleContent className="ct-context-content">
        <div>{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
