"use client";

import { ChevronRight } from "lucide-react";
import { ResearchObjectLink } from "../research-object-link";
import { researchTargetHref } from "@/lib/research-studio/navigation";
import { investigationActivity, type ResearchTarget } from "@/lib/research-studio/activity";
import { meaningfulChange, type ContinuityRequest } from "@/lib/research-studio/continuity";
import { planFreshness } from "@/lib/research-studio/brief";
import type { Investigation } from "@/lib/research-studio/model";
import {
  ContextSection,
  InlineField,
  RequirementEditor,
  SourceResolution,
} from "./activity-controls";
import { useStudio } from "./context";

export function InspectorOverview({
  item,
  request,
  onOpen,
  onCancel,
  onRequirementSave,
  onSourceSave,
  onFieldSave,
}: {
  item: Investigation;
  request?: ContinuityRequest;
  onOpen: (target: ResearchTarget) => void;
  onCancel: () => void;
  onRequirementSave: (request: ContinuityRequest, value: string, revision: number) => boolean;
  onSourceSave: (
    request: ContinuityRequest,
    access: string,
    revisions: Record<string, number>,
  ) => boolean;
  onFieldSave: (field: "title" | "exclusions", value: string, revision: number) => boolean;
}) {
  const { workspace, conflict, error } = useStudio();
  const simple = request?.kind === "population" || request?.kind === "question";
  const members =
    request?.members.filter(
      (m, index, all) =>
        all.findIndex(
          (other) => other.requirement.investigationId === m.requirement.investigationId,
        ) === index,
    ) || [];
  const branches =
    request?.members
      .flatMap((m) =>
        m.branches.map((branch) => ({ ...branch, investigationId: m.requirement.investigationId })),
      )
      .filter(
        (b, index, all) =>
          all.findIndex(
            (other) => other.id === b.id && other.investigationId === b.investigationId,
          ) === index,
      ) || [];
  const source = request?.source;
  const additional = (
    <>
      {request && (
        <section>
          <h3>Research objective</h3>
          <p>{item.brief.objective || "No objective recorded."}</p>
        </section>
      )}
      <section>
        <h3>Scope</h3>
        <p>
          {item.protocol.population || "Population not specified"} ·{" "}
          {item.protocol.geography || "Geography not specified"}
        </p>
        <p className="ct-muted">
          {item.protocol.approach} · {item.protocol.depth} depth
        </p>
        <InlineField
          key={`${item.id}:exclusions:${item.revision}`}
          label="Exclusions"
          required={false}
          value={item.protocol.exclusions}
          revision={item.revision}
          disabled={conflict || !!error}
          onSave={(v, r) => onFieldSave("exclusions", v, r)}
        />
      </section>
      {source && (
        <section>
          <h3>Source details</h3>
          <dl>
            <dt>Type</dt>
            <dd>
              {source.kind} · {source.type}
            </dd>
            <dt>Material</dt>
            <dd>
              {source.content.trim()
                ? "Readable material recorded"
                : "No readable material recorded"}
            </dd>
            <dt>Collection stage</dt>
            <dd>{source.stage}</dd>
            {source.url && (
              <>
                <dt>Source URL</dt>
                <dd>{source.url}</dd>
              </>
            )}
            {source.publishedAt && (
              <>
                <dt>Published</dt>
                <dd>{source.publishedAt}</dd>
              </>
            )}
            {source.retrievedAt && (
              <>
                <dt>Retrieved</dt>
                <dd>{source.retrievedAt}</dd>
              </>
            )}
            {source.limitations && (
              <>
                <dt>Limitations</dt>
                <dd>{source.limitations}</dd>
              </>
            )}
          </dl>
        </section>
      )}
      <section>
        <h3>Linked source requirements</h3>
        {item.plan.branches
          .filter((b) => !source || b.sourceIds.includes(source.id))
          .map((b) => (
            <div className="ct-source-requirement" key={b.id}>
              <strong>{b.title}</strong>
              <p>{b.requiredTypes.join(" · ") || "No required source types recorded"}</p>
            </div>
          ))}
      </section>
      {!!branches.length && (
        <section>
          <h3>{branches.length > 1 ? "All affected branches" : "Affected branch"}</h3>
          {branches.map((b) => (
            <ResearchObjectLink
              key={`${b.investigationId}:${b.id}`}
              type="branch"
              label={b.title}
              description={
                workspace.investigations.find((i) => i.id === b.investigationId)?.brief.title
              }
              variant="preview"
              href={researchTargetHref({
                investigationId: b.investigationId,
                view: "Research Plan",
                objectId: b.id,
              })}
              onNavigate={(event) => {
                event.preventDefault();
                onOpen({
                  investigationId: b.investigationId,
                  view: "Research Plan",
                  objectId: b.id,
                });
              }}
            />
          ))}
        </section>
      )}
    </>
  );
  return (
    <>
      {request ? (
        <>
          <div className="ct-problem">
            <p>
              {source
                ? `This ${source.kind === "Document" ? "document" : "source"} is required by ${branches.length ? `${branches.length === 1 ? "one research branch" : `${branches.length} research branches`}` : "the research brief"} ${["Restricted", "Permission required"].includes(source.access) ? "and is currently recorded as inaccessible." : "and now has an available access assessment. Its material availability is unchanged."}`
                : request.why}
            </p>
          </div>
          {source ? (
            <SourceResolution
              request={request}
              onSave={(access, revisions) => onSourceSave(request, access, revisions)}
            />
          ) : simple ? (
            <RequirementEditor
              request={request}
              item={item}
              onSave={(value, revision) => onRequirementSave(request, value, revision)}
              onCancel={onCancel}
            />
          ) : (
            <section className="ct-resolution">
              <h3>
                {request.kind === "proposal"
                  ? "Review proposed changes"
                  : "Complete research requirements"}
              </h3>
              <p>{request.resolution}</p>
              <button
                className="ct-button ct-primary"
                onClick={() => onOpen(request.members[0].requirement.target)}
              >
                {request.kind === "proposal"
                  ? "Review proposal"
                  : request.kind === "objective"
                    ? "Edit research brief"
                    : "Configure research branch"}
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </section>
          )}
          <section className="ct-affected">
            <h3>Affected research</h3>
            <div className="ct-relationship">
              {source && (
                <ResearchObjectLink
                  type="source"
                  label={source.title}
                  description={`${source.kind} · ${source.access || "Access not recorded"} · ${source.stage}`}
                  variant="preview"
                  href={researchTargetHref({
                    investigationId: item.id,
                    view: "Sources",
                    objectId: source.id,
                  })}
                  onNavigate={(event) => {
                    event.preventDefault();
                    onOpen({ investigationId: item.id, view: "Sources", objectId: source.id });
                  }}
                />
              )}
              {members.map((m) => (
                <ResearchObjectLink
                  key={m.requirement.investigationId}
                  type="investigation"
                  label={m.requirement.investigation}
                  description={
                    workspace.investigations.find((i) => i.id === m.requirement.investigationId)
                      ?.brief.objective
                  }
                  variant="preview"
                  href={researchTargetHref({
                    investigationId: m.requirement.investigationId,
                    view: "Brief",
                  })}
                  onNavigate={(event) => {
                    event.preventDefault();
                    onOpen({ investigationId: m.requirement.investigationId, view: "Brief" });
                  }}
                />
              ))}
              {branches.slice(0, 2).map((b) => (
                <ResearchObjectLink
                  key={`${b.investigationId}:${b.id}`}
                  type="branch"
                  label={b.title}
                  description={
                    workspace.investigations.find((i) => i.id === b.investigationId)?.brief.title
                  }
                  variant="preview"
                  href={researchTargetHref({
                    investigationId: b.investigationId,
                    view: "Research Plan",
                    objectId: b.id,
                  })}
                  onNavigate={(event) => {
                    event.preventDefault();
                    onOpen({
                      investigationId: b.investigationId,
                      view: "Research Plan",
                      objectId: b.id,
                    });
                  }}
                />
              ))}
              {branches.length > 2 && (
                <p className="ct-muted">
                  {branches.length - 2} more affected branches in Additional context.
                </p>
              )}
            </div>
          </section>
          <ContextSection>{additional}</ContextSection>
        </>
      ) : (
        <>
          <section className="ct-objective">
            <h3>Research objective</h3>
            <p>{item.brief.objective || "No objective recorded."}</p>
          </section>
          <section>
            <h3>Research readiness</h3>
            <dl>
              <dt>Plan freshness</dt>
              <dd>
                {
                  (
                    {
                      none: "No outline built",
                      current: "Matches the current brief",
                      stale: "Brief or protocol changed",
                      unknown: "Saved outline available",
                    } as Record<string, string>
                  )[planFreshness(item)]
                }
              </dd>
              <dt>Latest meaningful update</dt>
              <dd>
                {investigationActivity(item)[0]
                  ? meaningfulChange(investigationActivity(item)[0])
                  : "No changes recorded"}
              </dd>
            </dl>
          </section>
          <section>
            <h3>Investigation</h3>
            <InlineField
              key={`${item.id}:title:${item.revision}`}
              label="Name"
              value={item.brief.title}
              revision={item.revision}
              disabled={conflict || !!error}
              onSave={(v, r) => onFieldSave("title", v, r)}
            />
          </section>
          <section>
            <h3>
              Attached sources <span>{item.plan.sources.length}</span>
            </h3>
            {item.plan.sources.length ? (
              item.plan.sources.map((s) => (
                <ResearchObjectLink
                  key={s.id}
                  type="source"
                  label={s.title}
                  description={`${s.access || "Access not recorded"} · ${s.stage}`}
                  variant="preview"
                  href={researchTargetHref({
                    investigationId: item.id,
                    view: "Sources",
                    objectId: s.id,
                  })}
                  onNavigate={(event) => {
                    event.preventDefault();
                    onOpen({ investigationId: item.id, view: "Sources", objectId: s.id });
                  }}
                />
              ))
            ) : (
              <p>No source references attached.</p>
            )}
          </section>
          <ContextSection>{additional}</ContextSection>
        </>
      )}
    </>
  );
}
