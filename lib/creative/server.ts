import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadExecutionWorkspace, saveExecutionCommand } from "@/lib/execution/service";
import { currentVersion } from "@/lib/execution/contracts";
import { hasApproval } from "@/lib/execution/workflow";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { inngest } from "@/lib/inngest/client";
import {
  creativeInputSchema,
  CreativeError,
  type CreativeInput,
  type CreativeJob,
} from "./contracts";
import { configuredImageSettings } from "./openai-images";
import { configuredRenderSettings } from "./remotion";
import { configuredBlobStore } from "./blob-store";
import { creativeRpc } from "./worker";
interface Client {
  rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }>;
}
export async function loadCreativeJobs(businessId: string, recordId: string) {
  const workspace = await loadExecutionWorkspace(businessId);
  if (!workspace.records.some((r) => r.id === recordId))
    throw new CreativeError("ACCESS_DENIED", "Work unavailable in this business.");
  const client = (await createSupabaseServerClient()) as unknown as Client;
  const result = await client.rpc("load_creative_jobs", {
    p_business_id: businessId,
    p_record_id: recordId,
  });
  if (result.error)
    throw new CreativeError(
      "STORAGE_UNAVAILABLE",
      "Creative job storage is not configured in this environment.",
    );
  return result.data as CreativeJob[];
}
export async function saveCreativeInput(
  businessId: string,
  recordId: string,
  assetId: string,
  revision: number,
  raw: CreativeInput,
) {
  const input = creativeInputSchema.parse(raw),
    workspace = await loadExecutionWorkspace(businessId);
  const record = workspace.records.find((r) => r.id === recordId);
  if (!record) throw new CreativeError("ACCESS_DENIED", "Work unavailable.");
  const plan = structuredClone(currentVersion(record).plan),
    asset = plan.assets.find((a) => a.id === assetId);
  if (!asset)
    throw new CreativeError("ASSET_UNAVAILABLE", "Add the creative variant to this work first.");
  for (const source of input.sources)
    if (source.tenantId !== record.tenantId || source.businessId !== businessId)
      throw new CreativeError("ASSET_SCOPE", "Source assets must belong to this business.");
  asset.creative = { input, receipt: null };
  asset.format = input.spec.engine === "remotion" ? "video" : "image";
  asset.assetUrl = "";
  asset.rights = "review_required";
  return saveExecutionCommand(businessId, recordId, revision, { type: "edit", plan });
}
export async function queueCreative(
  businessId: string,
  recordId: string,
  assetId: string,
  version: number,
) {
  const { records, actor, archived } = await loadExecutionWorkspace(businessId);
  const record = records.find((r) => r.id === recordId);
  if (!record || archived || actor.role === "viewer")
    throw new CreativeError("ACCESS_DENIED", "Current business write access required.");
  const asset = currentVersion(record).plan.assets.find((a) => a.id === assetId);
  if (!asset?.creative || currentVersion(record).number !== version)
    throw new CreativeError(
      "VERSION_CHANGED",
      "Save the creative specification in the current work version first.",
    );
  const input = creativeInputSchema.parse(asset.creative.input);
  configuredBlobStore();
  const settings =
    input.spec.engine === "openai_image"
      ? configuredImageSettings()
      : input.spec.engine === "remotion"
        ? configuredRenderSettings()
        : null;
  const client = createSupabaseAdminClient() as unknown as Client;
  const result = await client.rpc("queue_creative_job", {
    p_actor_id: actor.id,
    p_business_id: businessId,
    p_record_id: recordId,
    p_asset_id: assetId,
    p_version: version,
    p_input_hash: sha256Canonical(input),
    p_cost: settings?.reservationMicrousd ?? 0,
    p_settings: settings,
  });
  if (result.error)
    throw new CreativeError(
      "ADMISSION_BLOCKED",
      "Creative work needs current sources, business consent, compatible settings and a recorded budget. No generation was dispatched.",
    );
  const job = result.data as CreativeJob;
  // A scheduler also reads the persisted queue, covering delivery failure after transaction commit.
  await inngest
    .send({ name: "creative/job.requested", data: { jobId: job.id } })
    .catch(() => undefined);
  return job;
}
export async function cancelCreative(businessId: string, recordId: string, jobId: string) {
  const { actor, archived } = await loadExecutionWorkspace(businessId);
  if (archived || actor.role === "viewer")
    throw new CreativeError("ACCESS_DENIED", "This business is read only.");
  const jobs = await loadCreativeJobs(businessId, recordId);
  if (!jobs.some((j) => j.id === jobId))
    throw new CreativeError("ACCESS_DENIED", "Job unavailable in this work.");
  return creativeRpc("cancel", jobId);
}
export async function readCreativeArtifact(
  businessId: string,
  recordId: string,
  version: number,
  assetId: string,
  hash: string,
  exportApproved: boolean,
) {
  const { records } = await loadExecutionWorkspace(businessId);
  const work = records.find((r) => r.id === recordId),
    saved = work?.versions.find((v) => v.number === version);
  const asset = saved?.plan.assets.find((a) => a.id === assetId),
    blob = asset?.creative?.receipt?.outputs.find((o) => o.hash === hash);
  if (!work || !saved || !blob)
    throw new CreativeError("ACCESS_DENIED", "Artifact unavailable in this work version.");
  if (
    exportApproved &&
    (currentVersion(work).number !== version ||
      !hasApproval(work, "creative") ||
      work.reviews.some(
        (r) =>
          r.version === version &&
          r.type === "creative" &&
          r.decision === "approved" &&
          r.conditions.trim(),
      ))
  )
    throw new CreativeError(
      "REVIEW_REQUIRED",
      "Review the exact current creative version before approved export.",
    );
  if (
    exportApproved &&
    asset?.creative?.input.sources.some((source) => Date.parse(source.validUntil) <= Date.now())
  )
    throw new CreativeError("RIGHTS_EXPIRED", "Revalidate source rights before export.");
  return {
    blob,
    bytes: await configuredBlobStore().get({ tenantId: work.tenantId, businessId }, blob),
  };
}
export async function stageCreativeSource(
  businessId: string,
  recordId: string,
  assetId: string,
  revision: number,
  source: { pngBase64: string; permission: string; validUntil: string },
) {
  const workspace = await loadExecutionWorkspace(businessId);
  if (workspace.archived || workspace.actor.role === "viewer")
    throw new CreativeError("ACCESS_DENIED", "Current business write access required.");
  const record = workspace.records.find((r) => r.id === recordId),
    asset = record && currentVersion(record).plan.assets.find((a) => a.id === assetId);
  if (!record || record.revision !== revision || !asset?.creative)
    throw new CreativeError(
      "VERSION_CHANGED",
      "Save a creative specification first, then attach the permitted source.",
    );
  const bytes = Buffer.from(source.pngBase64, "base64");
  if (
    bytes.length < 24 ||
    bytes.length > 8_000_000 ||
    bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
    bytes.readUInt32BE(16) > 4096 ||
    bytes.readUInt32BE(20) > 4096 ||
    Date.parse(source.validUntil) <= Date.now()
  )
    throw new CreativeError(
      "SOURCE_INVALID",
      "Choose a bounded PNG capture with current source permission.",
    );
  const blob = await configuredBlobStore().put(
    { tenantId: record.tenantId, businessId },
    bytes,
    "image/png",
  );
  const input = structuredClone(asset.creative.input),
    sourceId = crypto.randomUUID();
  input.sources.push({
    assetId: sourceId,
    version: currentVersion(record).number + 1,
    tenantId: record.tenantId,
    businessId,
    blob,
    purpose: "product_capture",
    permission: source.permission,
    validUntil: source.validUntil,
  });
  if (input.spec.engine === "remotion") {
    input.spec.scenes[0].sourceAssetId = sourceId;
    input.brief.intendedUse = "product_demonstration";
  }
  if (input.spec.engine === "openai_image") input.spec.operation = "edit";
  return saveCreativeInput(businessId, recordId, assetId, revision, input);
}
