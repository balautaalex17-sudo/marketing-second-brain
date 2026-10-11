import "server-only";
import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { loadExecutionWorkspace, saveExecutionCommand } from "@/lib/execution/service";
import { requireAgentConnection } from "@/lib/agent-connections/server";
import { inngest } from "@/lib/inngest/client";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { newResearchRun } from "./engine";
import { buildResearchContext } from "./context";
import { policySchema, type EngineView, type ResearchPolicy } from "./contracts";
import {
  mutateResearch,
  parseResearchRun,
  researchAuthority,
  researchClient,
  type ResearchClient,
} from "./storage";
import { researchRoutes } from "./worker";
import { experimentProposal } from "./handoff";
import { followupQuestion } from "./focus";

export async function loadResearchEngine(businessId: string): Promise<EngineView> {
  const { tenant, membership, business } = await loadOperatorBusiness(businessId);
  const fallback: EngineView = {
    runs: [],
    available: false,
    policy: null,
    readOnly: membership.role === "viewer" || !!business.archived_at,
    models: researchRoutes().map((r) => r.model),
    canConfigure: ["owner", "admin"].includes(membership.role) && !business.archived_at,
    reason:
      "Research storage is not connected. Configure the research database and worker to enable automatic investigations.",
  };
  try {
    const client = (await createSupabaseServerClient()) as unknown as ResearchClient;
    const [saved, configuration] = await Promise.all([
      client
        .from("research_engine_runs")
        .select("run")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(30),
      client
        .from("research_engine_policies")
        .select("policy")
        .eq("business_id", businessId)
        .maybeSingle(),
    ]);
    if (saved.error || configuration.error) return fallback;
    const runs = z
      .array(z.object({ run: z.unknown() }))
      .parse(saved.data)
      .map((r) => parseResearchRun(r.run, { tenantId: tenant.tenantId, businessId }));
    const row = z.object({ policy: policySchema }).nullable().parse(configuration.data);
    const routes = researchRoutes();
    const reason = !routes.length
      ? "Connect an approved AI account and model in Channels to enable research."
      : !process.env.INNGEST_EVENT_KEY
        ? "The background research worker is not connected."
        : !row?.policy.enabled
          ? "Automatic research needs a business goal and saved research allowance."
          : row.policy.ownerId !== tenant.userId
            ? "Automatic research follows the saved owner's allowance. That owner can start an additional investigation."
            : "";
    return {
      ...fallback,
      runs,
      policy: row?.policy ?? null,
      available: !reason && !fallback.readOnly,
      reason,
    };
  } catch (error) {
    unstable_rethrow(error);
    return fallback;
  }
}
export async function readResearch(businessId: string, runId: string) {
  const { tenant } = await loadOperatorBusiness(businessId);
  const client = (await createSupabaseServerClient()) as unknown as ResearchClient;
  const result = await client
    .from("research_engine_runs")
    .select("run")
    .eq("business_id", businessId)
    .eq("id", runId)
    .maybeSingle();
  if (result.error || !result.data)
    throw new Error("This research run is unavailable in the selected business.");
  return parseResearchRun(z.object({ run: z.unknown() }).parse(result.data).run, {
    tenantId: tenant.tenantId,
    businessId,
  });
}
export async function startResearchForActor(
  actorId: string,
  businessId: string,
  requestedKey?: string,
  focus?: string,
) {
  const { context, authority } = await buildResearchContext(actorId, businessId);
  const routes = researchRoutes().filter((r) => authority.policy.approvedModels.includes(r.model));
  if (!routes.length || !process.env.INNGEST_EVENT_KEY)
    throw new Error(
      "Approved AI models and the background worker must be connected before research can run.",
    );
  for (const provider of new Set(routes.map((r) => r.provider)))
    await requireAgentConnection(
      { tenantId: authority.tenantId, actorId },
      provider === "openai" ? "chatgpt" : "claude",
    );
  const now = new Date().toISOString();
  const triggerKey =
    requestedKey ??
    sha256Canonical({
      businessId,
      policy: authority.policy,
      source: context.sourceKey,
      execution: context.executionKey,
      window: Math.floor(Date.now() / (authority.policy.refreshHours * 3600000)),
    });
  const run = newResearchRun({
    id: crypto.randomUUID(),
    actorId,
    context,
    policy: authority.policy,
    triggerKey,
    now,
  });
  if (focus) run.tasks[0].question = focus;
  const saved = await mutateResearch("begin", authority, run.id, 0, null, run);
  await inngest
    .send({ name: "research/mission.requested", data: { runId: saved.id } })
    .catch(() => undefined);
  // Saved active rows form the outbox; the periodic scheduler retries event delivery.
  return saved;
}
export async function startResearch(businessId: string, requestId: string) {
  const { tenant, membership } = await loadOperatorBusiness(businessId);
  if (membership.role === "viewer") throw new Error("This workspace is read-only.");
  return startResearchForActor(tenant.userId, businessId, requestId);
}
export async function cancelResearch(businessId: string, runId: string) {
  const { tenant } = await loadOperatorBusiness(businessId);
  return mutateResearch(
    "cancel",
    { actorId: tenant.userId, tenantId: tenant.tenantId, businessId },
    runId,
  );
}
export async function challengeResearch(
  businessId: string,
  runId: string,
  candidateId: string,
  mode: "challenge" | "investigate" = "challenge",
) {
  const run = await readResearch(businessId, runId);
  const candidate = run.candidates.find((c) => c.id === candidateId);
  if (!candidate) throw new Error("This opportunity is unavailable.");
  const { tenant, membership } = await loadOperatorBusiness(businessId);
  if (membership.role === "viewer") throw new Error("This workspace is read-only.");
  return startResearchForActor(
    tenant.userId,
    businessId,
    crypto.randomUUID(),
    followupQuestion(
      candidate,
      mode,
      run.verification?.findings.find((f) => f.candidateId === candidateId)?.missingEvidence,
    ),
  );
}
export async function configureResearch(businessId: string, input: ResearchPolicy) {
  const { tenant } = await loadOperatorBusiness(businessId);
  const policy = policySchema.parse({ ...input, ownerId: tenant.userId });
  const result = await researchClient().rpc("configure_research_engine", {
    p_actor_id: tenant.userId,
    p_business_id: businessId,
    p_policy: policy,
  });
  if (result.error)
    throw new Error("A business owner or admin must save the research goal and allowance.");
  if (policy.enabled) await startResearchForActor(tenant.userId, businessId);
  return loadResearchEngine(businessId);
}
export async function createResearchProposal(
  businessId: string,
  runId: string,
  candidateId: string,
  version: number,
) {
  let run = await readResearch(businessId, runId);
  const { tenant } = await loadOperatorBusiness(businessId);
  const old = run.handoffs.find((h) => h.candidateId === candidateId && h.version === version);
  if (old) return { run, recordId: old.recordId };
  const plan = experimentProposal(run, candidateId, version);
  const hash = sha256Canonical(plan.decisionId);
  const recordId = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
  const workspace = await loadExecutionWorkspace(businessId);
  const previous = workspace.records.find((r) => r.id === recordId);
  if (!previous)
    await saveExecutionCommand(businessId, recordId, 0, {
      type: "create",
      workType: "experiment",
      plan,
    });
  else if (previous.versions[0].plan.decisionId !== plan.decisionId)
    throw new Error("This experiment identity belongs to another decision.");
  run = { ...run, handoffs: [...run.handoffs, { candidateId, version, recordId }] };
  run = await mutateResearch(
    "handoff",
    { actorId: tenant.userId, tenantId: tenant.tenantId, businessId },
    run.id,
    run.revision,
    null,
    run,
  );
  return { run, recordId };
}

/** Automatic refresh is bounded per tick. Pending missions are recovered independently of a browser. */
export async function scheduleResearch() {
  if (!researchRoutes().length)
    return { pending: [] as string[], started: [] as string[], unavailable: [] as string[] };
  const client = researchClient();
  const active = await client
    .from("research_engine_runs")
    .select("id")
    .eq("status", "active")
    .order("updated_at", { ascending: true })
    .limit(25);
  if (active.error) throw new Error("Research task storage is unavailable.");
  const pending = z
    .array(z.object({ id: z.string() }))
    .parse(active.data)
    .map((r) => r.id);
  const started: string[] = [],
    unavailable: string[] = [];
  // Stable pagination keeps accounts beyond the first API page eligible.
  for (let from = 0; started.length < 3; from += 100) {
    const policies = await client
      .from("research_engine_policies")
      .select("business_id,actor_id,policy")
      .eq("policy->>enabled", "true")
      .order("business_id", { ascending: true })
      .range(from, from + 99);
    if (policies.error) throw new Error("Research configuration could not be read completely.");
    const rows = z
      .array(z.object({ business_id: z.string(), actor_id: z.string(), policy: policySchema }))
      .parse(policies.data);
    for (const row of rows) {
      if (!row.policy.enabled || started.length >= 3) continue;
      try {
        const latest = await client
          .from("research_engine_runs")
          .select("run")
          .eq("business_id", row.business_id)
          .order("created_at", { ascending: false })
          .limit(1);
        if (latest.error) throw new Error("History unavailable.");
        const previous = z.array(z.object({ run: z.unknown() })).parse(latest.data)[0];
        const authority = await researchAuthority(row.actor_id, row.business_id);
        if (previous) {
          const prior = parseResearchRun(previous.run, authority);
          if (["active", "external_outcome_unknown"].includes(prior.status)) continue;
          const unchanged =
            prior.context.sourceRevisions?.product === authority.product &&
            prior.context.sourceRevisions?.professional === authority.professional &&
            prior.context.executionRevision === authority.execution &&
            sha256Canonical(prior.policy) === sha256Canonical(row.policy);
          if (
            unchanged &&
            Date.now() - Date.parse(prior.createdAt) < row.policy.refreshHours * 3600000
          )
            continue;
        }
        started.push((await startResearchForActor(row.actor_id, row.business_id)).id);
      } catch {
        unavailable.push(row.business_id);
      }
    }
    if (rows.length < 100) break;
  }
  return { pending, started, unavailable };
}
