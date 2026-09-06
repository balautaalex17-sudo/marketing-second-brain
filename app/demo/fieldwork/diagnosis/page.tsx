import { Suspense } from "react";
import { DemoDiagnosis } from "@/components/operator/decisions/diagnosis";
export default async function DemoDiagnosisPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const { scenario } = await searchParams;
  return (
    <Suspense>
      <DemoDiagnosis scenario={scenario} />
    </Suspense>
  );
}
