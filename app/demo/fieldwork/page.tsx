import { Suspense } from "react";
import { Overview } from "@/components/operator/overview";
import { MarketingOverview } from "@/components/operator/marketing-overview";
import { demoOverview, DEMO_BASE } from "@/lib/operator/demo-fixtures";

export default async function DemoOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const search = await searchParams;
  return (
    <Suspense>
      {search.scenario ? (
        <Overview model={demoOverview(search.scenario)} base={DEMO_BASE} />
      ) : (
        <MarketingOverview />
      )}
    </Suspense>
  );
}
