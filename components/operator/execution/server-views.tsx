import { loadExecutionWorkspace } from "@/lib/execution/service";
import { ExecutionActivity, LearningCandidates } from "./linked-views";
import { Suspense } from "react";
import type { ExecutionRecord } from "@/lib/execution/contracts";

export async function StoredExecutionActivity({ businessId }: { businessId: string }) {
  let records: ExecutionRecord[];
  try {
    records = (await loadExecutionWorkspace(businessId)).records;
  } catch {
    return (
      <p>
        Execution history is unavailable until authoritative storage is configured and verified.
        Existing service history remains below.
      </p>
    );
  }
  return (
    <Suspense>
      <ExecutionActivity records={records} base={`/app/businesses/${businessId}`} />
    </Suspense>
  );
}
export async function StoredLearningCandidates({ businessId }: { businessId: string }) {
  let records: ExecutionRecord[];
  try {
    records = (await loadExecutionWorkspace(businessId)).records;
  } catch {
    return (
      <p>
        Execution learning candidates are unavailable until authoritative execution storage is
        configured.
      </p>
    );
  }
  return <LearningCandidates records={records} base={`/app/businesses/${businessId}`} />;
}
