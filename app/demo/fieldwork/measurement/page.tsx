import { DemoData } from "@/components/operator/data/demo-data";
import { PageHeader } from "@/components/operator/primitives";
export default async function DemoMeasurementPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const { scenario } = await searchParams;
  return (
    <>
      <PageHeader
        title="Data"
        description="Inspect your measurements, reconcile records, and understand what is missing."
      />
      <DemoData scenario={scenario ?? "missing-costs"} />
    </>
  );
}
