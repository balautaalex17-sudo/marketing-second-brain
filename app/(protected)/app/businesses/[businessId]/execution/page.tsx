import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthenticatedExecutionWorkspace } from "@/components/operator/execution/workspace";
import { loadExecutionWorkspace } from "@/lib/execution/service";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { mutateExecution, prepareAssignedPilot } from "./actions";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import { JudgmentWorkspace } from "@/components/operator/judgment-workspace";
import { judgmentWorkspaceView, readJudgment } from "@/lib/ai-judgment/server";
import { PilotSetup } from "@/components/operator/execution/pilot-setup";
import { assignedPilot } from "@/lib/pilot/work";
import { loadFirstSessionBrief } from "@/lib/pilot/profile-service";
import { MarketingSessionBrief } from "@/components/operator/session-brief";
import { KnowledgeHub } from "@/components/operator/knowledge/knowledge-hub";
import { loadKnowledgeHub } from "@/lib/operator/knowledge-service";
import {
  reviewProductCandidateAction,
  confirmProductFactAction,
} from "../brief/actions";
import { WorkspaceFlow } from "@/components/operator/knowledge/workspace-flow";
import { WorkspaceAreas } from "@/components/operator/knowledge/workspace-areas";
export const metadata = { title: "Workspace" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{
    view?: string;
    record?: string;
    run?: string;
    area?: string;
    stage?: string;
    new?: string;
  }>;
}) {
  const { businessId } = await params;
  const search = await searchParams;
  if (
    search.area === "create" ||
    search.area === "results" ||
    search.view === "results" ||
    search.view === "work"
  ) {
    const query = new URLSearchParams({
      tab:
        search.area === "results" || search.view === "results"
          ? "review"
          : "work",
    });
    if (search.record) query.set("selected", search.record);
    redirect(`/app/businesses/${businessId}/delivery?${query}`);
  }
  if (
    search.area === "plan" &&
    !search.run &&
    !search.new &&
    !search.record &&
    !search.view
  )
    redirect(`/app/businesses/${businessId}/strategy`);
  const area: "next" | "plan" | "create" | "results" =
    search.area === "plan" ||
    search.area === "create" ||
    search.area === "results" ||
    search.area === "next"
      ? search.area
      : search.stage === "learn"
        ? "results"
        : search.stage === "prepare" || search.stage === "run"
          ? "create"
          : search.run || search.view === "flow" || search.new
            ? "plan"
            : "next";
  const workflow =
    Boolean(search.area) ||
    search.view === "flow" ||
    (!search.view && !search.record);
  await loadOperatorBusiness(businessId);
  const [judgment, session, hub] = await Promise.all([
    judgmentWorkspaceView(businessId),
    loadFirstSessionBrief(businessId),
    loadKnowledgeHub(businessId),
  ]);
  const pilot = assignedPilot(businessId);
  if (search.run && !judgment.runs.some((run) => run.id === search.run)) {
    try {
      judgment.runs.push(await readJudgment(businessId, search.run));
    } catch {
      // Preserve the explicit selection; the UI reports unavailable rather than replacing it.
    }
  }
  let records: ExecutionRecord[] = [];
  let error: string | null = null;
  let readOnly = true;
  try {
    const model = await loadExecutionWorkspace(businessId);
    records = model.records;
    readOnly = model.actor.role === "viewer" || model.archived;
  } catch {
    error =
      "Execution persistence is not available in this environment. The new migration and server configuration must be verified before saving records.";
  }
  return (
    <Suspense>
      <KnowledgeHub
        model={hub}
        mode={workflow ? "workflow" : "work"}
        workspaceArea={workflow ? area : "create"}
        reviewAction={reviewProductCandidateAction}
        confirmFactAction={confirmProductFactAction}
        workContext={
          workflow ? undefined : (
            <>
              {session && (
                <details className="kw-session">
                  <summary>Business context for this session</summary>
                  <MarketingSessionBrief
                    brief={session}
                    businessId={businessId}
                  />
                </details>
              )}
              <JudgmentWorkspace
                businessId={businessId}
                initial={judgment}
                initialQuestion={session?.question}
              />
              {pilot && (
                <details className="kw-session">
                  <summary>Pilot setup</summary>
                  <PilotSetup
                    readOnly={readOnly}
                    profile={pilot}
                    prepare={prepareAssignedPilot.bind(null, businessId)}
                  />
                </details>
              )}
            </>
          )
        }
      >
        {workflow ? (
          <WorkspaceAreas
            area={area}
            hub={hub}
            judgment={judgment}
            records={records}
            executionError={error}
          >
            <WorkspaceFlow
              area={area === "next" ? "plan" : area}
              businessId={businessId}
              initial={judgment}
              initialRecords={records}
              initialQuestion={session?.question}
              save={mutateExecution.bind(null, businessId)}
              error={error}
              readOnly={readOnly}
              context={
                <>
                  {session && (
                    <details className="kw-session">
                      <summary>Business context</summary>
                      <MarketingSessionBrief
                        brief={session}
                        businessId={businessId}
                      />
                    </details>
                  )}
                  {pilot && (
                    <details className="kw-session">
                      <summary>Pilot setup</summary>
                      <PilotSetup
                        readOnly={readOnly}
                        profile={pilot}
                        prepare={prepareAssignedPilot.bind(null, businessId)}
                      />
                    </details>
                  )}
                </>
              }
            />
          </WorkspaceAreas>
        ) : (
          <AuthenticatedExecutionWorkspace
            initialRecords={records}
            base={`/app/businesses/${businessId}`}
            save={mutateExecution.bind(null, businessId)}
            error={error}
            readOnly={readOnly}
          />
        )}
      </KnowledgeHub>
    </Suspense>
  );
}
