import { Suspense } from "react";
import { ResearchWorkspace } from "@/components/operator/research/workspace";
import { loadStrategyWorkspace } from "@/lib/strategy/service";
import { mutateStrategy } from "../strategy/actions";
export const metadata = { title: "Research & opportunities" };
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const view = await loadStrategyWorkspace(businessId);
  return (
    <Suspense>
      <ResearchWorkspace initial={view} save={mutateStrategy.bind(null, businessId)} />
    </Suspense>
  );
}
