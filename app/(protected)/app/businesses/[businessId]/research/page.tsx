import { Suspense } from "react";
import { ResearchWorkspace } from "@/components/operator/research/workspace";
import { loadStrategyWorkspace } from "@/lib/strategy/service";
import { mutateStrategy } from "../strategy/actions";
import { loadResearchEngine } from "@/lib/research-engine/server";
import { researchGraph } from "@/lib/research-engine/projection";
export const metadata = { title: "Research" };
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const [view, engine] = await Promise.all([
    loadStrategyWorkspace(businessId),
    loadResearchEngine(businessId),
  ]);
  view.context = researchGraph(view.context, engine.runs);
  return (
    <Suspense>
      <ResearchWorkspace
        initial={view}
        engine={engine}
        save={mutateStrategy.bind(null, businessId)}
      />
    </Suspense>
  );
}
