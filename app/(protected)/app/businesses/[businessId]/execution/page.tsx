import { Suspense } from "react";
import { AuthenticatedExecutionWorkspace } from "@/components/operator/execution/workspace";
import { loadExecutionWorkspace } from "@/lib/execution/service";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { mutateExecution } from "./actions";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import { JudgmentWorkspace } from "@/components/operator/judgment-workspace";
import { judgmentWorkspaceView } from "@/lib/ai-judgment/server";
export const metadata = { title: "Execution" };
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  await loadOperatorBusiness(businessId);
  const judgment = await judgmentWorkspaceView(businessId);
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
      <JudgmentWorkspace businessId={businessId} initial={judgment} />
      <AuthenticatedExecutionWorkspace
        initialRecords={records}
        base={`/app/businesses/${businessId}`}
        save={mutateExecution.bind(null, businessId)}
        error={error}
        readOnly={readOnly}
      />
    </Suspense>
  );
}
