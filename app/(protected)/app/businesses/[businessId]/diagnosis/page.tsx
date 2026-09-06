import { Suspense } from "react";
import { Diagnosis } from "@/components/operator/decisions/diagnosis";
import { ErrorState } from "@/components/operator/primitives";
import { loadDiagnosisView } from "@/lib/operator/diagnosis-service";

export const metadata = { title: "Diagnosis" };
export default async function DiagnosisPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  let model;
  try {
    model = await loadDiagnosisView(businessId);
  } catch {
    return (
      <ErrorState title="Diagnosis is unavailable">
        <p>
          The governed evidence bundle could not be built. Check Business and Data sources, then
          refresh this view.
        </p>
      </ErrorState>
    );
  }
  return (
    <Suspense>
      <Diagnosis model={model} />
    </Suspense>
  );
}
