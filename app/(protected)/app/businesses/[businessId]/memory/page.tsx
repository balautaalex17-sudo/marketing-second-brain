import { KnowledgeHub } from "@/components/operator/knowledge/knowledge-hub";
import { loadKnowledgeHub } from "@/lib/operator/knowledge-service";
import { reviewProductCandidateAction, confirmProductFactAction } from "../brief/actions";
import LegacyMemory from "./legacy-memory";
import Link from "next/link";
import { IntelligenceWorkspace } from "@/components/operator/intelligence/workspace";
import { connectedIntelligence } from "@/lib/operator/intelligence";
import { loadResearchKnowledge } from "@/lib/strategy/service";

export const metadata = { title: "Workspace" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{
    view?: string;
    task?: string;
    query?: string;
    draftLabel?: string;
    section?: string;
    legacy?: string;
    agent?: string;
    record?: string;
    type?: string;
    tab?: string;
    run?: string;
    candidate?: string;
    evidence?: string;
    q?: string;
  }>;
}) {
  const { businessId } = await params;
  const search = await searchParams;
  const model = await loadKnowledgeHub(businessId);
  if (search.view === "manage" || search.task)
    return (
      <KnowledgeHub
        model={model}
        mode="manage"
        reviewAction={reviewProductCandidateAction}
        confirmFactAction={confirmProductFactAction}
      >
        <p>
          <Link href={`/app/businesses/${businessId}/memory`}>← Back to knowledge hub</Link>
        </p>
        <LegacyMemory params={params} searchParams={searchParams} />
      </KnowledgeHub>
    );
  if (
    !search.legacy &&
    !search.agent &&
    !search.record &&
    !search.type &&
    !search.tab &&
    !search.run &&
    !search.candidate &&
    !search.evidence &&
    (!search.q || !!search.section)
  )
    return (
      <IntelligenceWorkspace
        initialModel={await loadResearchKnowledge(connectedIntelligence(model))}
      />
    );
  return (
    <KnowledgeHub
      model={model}
      reviewAction={reviewProductCandidateAction}
      confirmFactAction={confirmProductFactAction}
    />
  );
}
