import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { currentVersion, type ExecutionRecord, type Actor } from "@/lib/execution/contracts";
import { applyCommand } from "@/lib/execution/workflow";
import { parseExecutionRecord } from "@/lib/execution/validation";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import {
  creativeInputSchema,
  creativeReceiptSchema,
  CreativeError,
  type CreativeJob,
  type CreativeReceipt,
} from "./contracts";
import { configuredBlobStore, bytesHash, type CreativeBlobStore } from "./blob-store";
import { generateOpenAIImage, imageSettingsSchema } from "./openai-images";
import { renderRemotion, renderSettingsSchema } from "./remotion";
import { renderSvg } from "./svg";

export type LoadedCreativeJob = CreativeJob & {
  settings: unknown;
  work?: ExecutionRecord;
  role?: Actor["role"];
};
export interface CreativeWorkerStore {
  read(id: string): Promise<LoadedCreativeJob>;
  claim(id: string, lease: string): Promise<LoadedCreativeJob>;
  finish(
    job: LoadedCreativeJob,
    lease: string,
    receipt: CreativeReceipt,
    record: ExecutionRecord,
    revision: number,
  ): Promise<LoadedCreativeJob>;
  fail(id: string, lease: string, unknown: boolean, note: string): Promise<LoadedCreativeJob>;
}
export async function creativeRpc(
  operation: string,
  id: string,
  extra: Record<string, unknown> = {},
): Promise<LoadedCreativeJob> {
  const client = createSupabaseAdminClient() as unknown as {
    rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }>;
  };
  const result = await client.rpc("worker_creative_job", {
    p_job_id: id,
    p_operation: operation,
    ...extra,
  });
  if (result.error)
    throw new CreativeError(
      "JOB_CHANGED",
      "The creative task is busy, changed, or unavailable. Reload its saved status.",
    );
  return result.data as LoadedCreativeJob;
}
const store: CreativeWorkerStore = {
  read: (id) => creativeRpc("read", id),
  claim: (id, lease) => creativeRpc("claim", id, { p_lease: lease }),
  finish: (job, lease, receipt, record, revision) =>
    creativeRpc("finish", job.id, {
      p_lease: lease,
      p_receipt: receipt,
      p_record: record,
      p_revision: revision,
    }),
  fail: (id, lease, unknown, note) =>
    creativeRpc(unknown ? "unknown" : "blocked", id, { p_lease: lease, p_note: note }),
};
export function validateJob(job: LoadedCreativeJob) {
  const input = creativeInputSchema.parse(job.input);
  if (sha256Canonical(input) !== job.input_hash)
    throw new CreativeError("SOURCE_MISMATCH", "The requested creative content changed.");
  for (const source of input.sources) {
    if (
      source.tenantId !== job.tenant_id ||
      source.businessId !== job.business_id ||
      Date.parse(source.validUntil) <= Date.now()
    )
      throw new CreativeError(
        "ASSET_SCOPE",
        "A source asset is outside the permitted business or its rights expired.",
      );
  }
  if (input.spec.engine === "remotion" && input.brief.intendedUse === "product_demonstration") {
    const ids = input.spec.scenes.map((s) => s.sourceAssetId);
    if (!input.sources.some((s) => s.purpose === "product_capture" && ids.includes(s.assetId)))
      throw new CreativeError(
        "PRODUCT_FIDELITY",
        "Product demonstrations need a staged genuine product capture.",
      );
  }
  if (job.work) {
    const work = parseExecutionRecord(job.work);
    if (
      work.id !== job.record_id ||
      work.tenantId !== job.tenant_id ||
      work.businessId !== job.business_id ||
      currentVersion(work).number !== job.content_version
    )
      throw new CreativeError("VERSION_CHANGED", "The source work version changed.");
    const asset = currentVersion(work).plan.assets.find((a) => a.id === job.asset_id);
    if (!asset?.creative || sha256Canonical(asset.creative.input) !== job.input_hash)
      throw new CreativeError(
        "SOURCE_MISMATCH",
        "The creative is no longer attached to this exact source version.",
      );
    if (
      input.brief.claimEvidenceIds.some(
        (id) => !currentVersion(work).plan.evidence.some((e) => e.id === id),
      )
    )
      throw new CreativeError(
        "CLAIMS_UNLINKED",
        "A factual claim refers to missing work evidence.",
      );
    if (input.spec.engine === "remotion" && input.videoPreviewVersion) {
      const preview = work.versions
        .find((version) => version.number === input.videoPreviewVersion)
        ?.plan.assets.find((asset) => asset.id === job.asset_id)?.creative;
      const design = (value: typeof input) =>
        sha256Canonical({ brief: value.brief, spec: value.spec, sources: value.sources });
      if (
        !preview?.receipt ||
        preview.receipt.engine !== "remotion" ||
        preview.receipt.outputs.some((output) => output.mime === "video/mp4") ||
        design(preview.input) !== design(input) ||
        !work.reviews.some(
          (review) =>
            review.type === "creative" &&
            review.version === input.videoPreviewVersion &&
            review.decision === "approved" &&
            !review.conditions.trim(),
        )
      )
        throw new CreativeError(
          "PREVIEW_REVIEW_REQUIRED",
          "Approve the exact unchanged preview version before rendering the MP4.",
        );
    }
  }
  return input;
}
export function attachCreative(job: LoadedCreativeJob, receipt: CreativeReceipt, at: string) {
  if (!job.work || !job.role)
    throw new CreativeError("WORK_UNAVAILABLE", "The original work is unavailable.");
  validateJob(job);
  const work = parseExecutionRecord(job.work),
    plan = structuredClone(currentVersion(work).plan);
  const asset = plan.assets.find((a) => a.id === job.asset_id)!;
  asset.creative = { input: job.input, receipt: creativeReceiptSchema.parse(receipt) };
  asset.format = receipt.engine === "remotion" ? "video" : "image";
  asset.assetUrl = ""; // Private artifacts are resolved by authenticated work/version/hash lookup.
  asset.rights = "review_required";
  return applyCommand(
    work,
    { type: "edit", plan },
    {
      id: job.actor_id,
      tenantId: job.tenant_id,
      businessId: job.business_id,
      role: job.role,
      mode: "authenticated",
    },
    work.id,
    job.id,
    at,
  );
}
export async function processCreativeJob(
  id: string,
  injected?: { store: CreativeWorkerStore; blobs: CreativeBlobStore },
) {
  const persistence = injected?.store ?? store;
  let job = await persistence.read(id);
  if (job.status !== "queued") return { status: job.status, jobId: id };
  const lease = crypto.randomUUID();
  job = await persistence.claim(id, lease);
  if (job.status !== "running" || job.lease_id !== lease) return { status: job.status, jobId: id };
  let produced = false;
  const scope = { tenantId: job.tenant_id, businessId: job.business_id };
  const authorize = async () => {
    const current = await persistence.read(id);
    if (current.status !== "running" || current.lease_id !== lease)
      throw new CreativeError(
        "JOB_STOPPED",
        "This job is no longer authorized to continue.",
        produced,
      );
    validateJob(current);
    return current;
  };
  try {
    const input = validateJob(job),
      blobs = injected?.blobs ?? configuredBlobStore();
    const sources = await Promise.all(
      input.sources.map(async (s) => ({
        id: s.assetId,
        hash: s.blob.hash,
        mime: s.blob.mime,
        bytes: await blobs.get(scope, s.blob),
      })),
    );
    await authorize();
    const outputs: CreativeReceipt["outputs"] = [];
    let providerReceipt: string | null = null,
      usage: CreativeReceipt["usage"] = null;
    let costMicrousd: number | null = null,
      settingsVersion = "svg-subset.v1",
      sourceDesignHash = job.input_hash;
    let costEvidence =
      "No paid image generation or inference call. Local compute/storage not metered; excluded from this receipt, not assumed free.";
    if (input.spec.engine === "svg") {
      const result = renderSvg(input.spec);
      produced = true;
      costMicrousd = 0;
      sourceDesignHash = bytesHash(result.svg);
      outputs.push(
        await blobs.put(scope, result.svg, "image/svg+xml"),
        await blobs.put(scope, result.png, "image/png"),
      );
    } else if (input.spec.engine === "openai_image") {
      const settings = imageSettingsSchema.parse(job.settings);
      settingsVersion = settings.version;
      const result = await generateOpenAIImage(input, settings, {
        apiKey: process.env.OPENAI_API_KEY ?? "",
        operationId: id,
        reservationMicrousd: job.held_microusd,
        sources,
        authorize: async () => {
          await authorize();
        },
      });
      produced = true;
      providerReceipt = result.providerReceipt;
      usage = result.usage;
      costEvidence = result.costEvidence;
      outputs.push(await blobs.put(scope, result.bytes, "image/png"));
    } else {
      const settings = renderSettingsSchema.parse(job.settings);
      settingsVersion = settings.version;
      const result = await renderRemotion(input, settings, sources, async () => {
        await authorize();
      });
      produced = true;
      costEvidence = `${result.video ? "MP4 and preview stills" : "Preview stills only"} rendered. Compute charge and licensing remain unreconciled. ${settings.licenseReference}`;
      if (result.video) outputs.push(await blobs.put(scope, result.video, "video/mp4"));
      for (const preview of result.previews)
        outputs.push(await blobs.put(scope, preview, "image/png"));
    }
    const current = await authorize();
    const receipt = creativeReceiptSchema.parse({
      jobId: id,
      engine: input.spec.engine,
      inputHash: job.input_hash,
      requestedVersion: job.content_version,
      sourceHashes: input.sources.map((s) => s.blob.hash),
      outputs,
      sourceDesignHash,
      settingsVersion,
      providerReceipt,
      usage,
      costMicrousd,
      reservedMicrousd: job.held_microusd,
      costEvidence,
      completedAt: new Date().toISOString(),
      quality: "needs_human_review",
    });
    const record = attachCreative(current, receipt, receipt.completedAt);
    const saved = await persistence.finish(job, lease, receipt, record, current.work!.revision);
    return { status: saved.status, jobId: id };
  } catch (error) {
    const unknown = produced || (error instanceof CreativeError && error.dispatched);
    const saved = await persistence.fail(
      id,
      lease,
      unknown,
      error instanceof CreativeError
        ? error.message
        : "Creative processing failed validation. No provider fallback is available.",
    );
    return { status: saved.status, jobId: id };
  }
}
