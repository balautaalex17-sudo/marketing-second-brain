import { Suspense } from "react";
import { StrategyWorkspace } from "@/components/operator/strategy/workspace";
import { loadStrategyWorkspace } from "@/lib/strategy/service";
import { mutateStrategy } from "./actions";
export const metadata = { title: "Strategy & priorities" };
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const view = await loadStrategyWorkspace(businessId);
  return (
    <Suspense>
      <StrategyWorkspace initial={view} save={mutateStrategy.bind(null, businessId)} />
    </Suspense>
  );
}
