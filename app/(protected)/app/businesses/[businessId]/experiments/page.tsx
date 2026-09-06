import { Suspense } from "react";
import { Experiments } from "@/components/operator/decisions/experiments";
import { ErrorState } from "@/components/operator/primitives";
import { loadLedgerView } from "@/lib/operator/diagnosis-service";

export const metadata = { title: "Experiments" };
export default async function ExperimentsPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  let model;
  try {
    model = await loadLedgerView(businessId);
  } catch {
    return (
      <ErrorState title="Experiment history is unavailable">
        <p>The authenticated Ledger history could not load. Refresh to try again.</p>
      </ErrorState>
    );
  }
  return (
    <Suspense>
      <Experiments model={model} base={`/app/businesses/${businessId}`} />
    </Suspense>
  );
}
