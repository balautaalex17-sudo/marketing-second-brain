import { z } from "zod";

/** Product decision: this list is closed. Models/settings and business strategy are not. */
export const creativeEngines = ["openai_image", "svg", "remotion"] as const;
export const engineSchema = z.enum(creativeEngines);
const text = z.string().trim().min(1).max(2000);
const short = z.string().trim().min(1).max(200);
export const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const coordinate = z.number().finite().min(0).max(4096);
export const blobSchema = z.strictObject({
  hash: hashSchema,
  mime: z.enum(["image/svg+xml", "image/png", "image/jpeg", "video/mp4"]),
  bytes: z.number().int().positive().max(80_000_000),
});
export const sourceAssetSchema = z.strictObject({
  assetId: short,
  version: z.number().int().positive(),
  tenantId: z.uuid(),
  businessId: z.uuid(),
  blob: blobSchema,
  purpose: z.enum(["product_capture", "brand", "illustration", "audio"]),
  permission: text,
  validUntil: z.iso.datetime(),
});
// A JSON shape tree, never raw XML. No scripts, CSS, URLs, imports or internal references.
export const svgElementSchema = z.discriminatedUnion("tag", [
  z.strictObject({
    tag: z.literal("rect"),
    id: short.regex(/^[a-z][a-z0-9_-]*$/),
    x: coordinate,
    y: coordinate,
    width: coordinate,
    height: coordinate,
    rx: coordinate,
    fill: color,
  }),
  z.strictObject({
    tag: z.literal("circle"),
    id: short.regex(/^[a-z][a-z0-9_-]*$/),
    cx: coordinate,
    cy: coordinate,
    r: coordinate,
    fill: color,
  }),
  z.strictObject({
    tag: z.literal("text"),
    id: short.regex(/^[a-z][a-z0-9_-]*$/),
    x: coordinate,
    y: coordinate,
    fontSize: z.number().min(16).max(160),
    fill: color,
    text: z.string().min(1).max(160),
  }),
]);
export const svgSpecSchema = z.strictObject({
  engine: z.literal("svg"),
  width: z.number().int().min(320).max(2160),
  height: z.number().int().min(320).max(3840),
  background: color,
  title: short,
  elements: z.array(svgElementSchema).min(1).max(100),
});
export const videoSpecSchema = z
  .strictObject({
    engine: z.literal("remotion"),
    template: z.literal("product-demo.v1"),
    width: z.number().int().min(320).max(1080),
    height: z.number().int().min(320).max(1920),
    fps: z.union([z.literal(24), z.literal(30)]),
    background: color,
    foreground: color,
    accent: color,
    scenes: z
      .array(
        z.strictObject({
          title: z.string().trim().min(1).max(65),
          caption: z.string().trim().min(1).max(180),
          seconds: z.number().int().min(3).max(10),
          sourceAssetId: short.nullable(),
        }),
      )
      .min(2)
      .max(5),
  })
  .refine(
    (v) => v.scenes.reduce((n, s) => n + s.seconds, 0) <= 30,
    "Videos are limited to 30 seconds.",
  )
  .refine(
    (v) => v.width % 2 === 0 && v.height % 2 === 0,
    "Video dimensions must be even for H.264.",
  );
export const imageSpecSchema = z.strictObject({
  engine: z.literal("openai_image"),
  operation: z.enum(["generate", "edit"]),
  prompt: text,
  size: z.enum(["1024x1024", "1536x1024", "1024x1536"]),
  quality: z.enum(["low", "medium", "high"]),
});
export const creativeSpecSchema = z.union([svgSpecSchema, videoSpecSchema, imageSpecSchema]);
export const creativeBriefSchema = z.strictObject({
  customer: text,
  problem: text,
  promise: text,
  proof: text.nullable(),
  hook: text,
  callToAction: text,
  destination: z.url().nullable(),
  outcomeMetric: text,
  intendedUse: z.enum(["private_draft", "product_demonstration", "illustration"]),
  claimEvidenceIds: z.array(short).max(30),
  promptVersion: short,
  modelVersion: short.nullable(),
});
export const creativeInputSchema = z.strictObject({
  brief: creativeBriefSchema,
  spec: creativeSpecSchema,
  sources: z.array(sourceAssetSchema).max(8),
  videoPreviewVersion: z.number().int().positive().optional(),
});
export const qualityChecks = [
  "readability",
  "composition",
  "productFidelity",
  "claims",
  "captions",
  "cropping",
  "destination",
  "accessibility",
  "rights",
] as const;
export const creativeReceiptSchema = z.strictObject({
  jobId: z.uuid(),
  engine: engineSchema,
  inputHash: hashSchema,
  requestedVersion: z.number().int().positive(),
  sourceHashes: z.array(hashSchema).max(8),
  outputs: z.array(blobSchema).min(1).max(8),
  sourceDesignHash: hashSchema,
  settingsVersion: short,
  providerReceipt: short.nullable(),
  usage: z.record(z.string(), z.number().nonnegative()).nullable(),
  costMicrousd: z.number().int().nonnegative().nullable(),
  reservedMicrousd: z.number().int().nonnegative(),
  costEvidence: text,
  completedAt: z.iso.datetime(),
  quality: z.literal("needs_human_review"),
});
export const creativeAssetSchema = z.strictObject({
  input: creativeInputSchema,
  receipt: creativeReceiptSchema.nullable(),
});
export const creativePolicySchema = z.strictObject({
  version: short,
  consent: text,
  validUntil: z.iso.datetime(),
  maxJobMicrousd: z.number().int().nonnegative().max(100_000_000),
  lifetimeMicrousd: z.number().int().nonnegative().max(1_000_000_000),
  allowedEngines: z.array(engineSchema).min(1).max(3),
  imageSettingsVersion: short.nullable(),
  renderSettingsVersion: short.nullable(),
});
export type CreativeInput = z.infer<typeof creativeInputSchema>;
export type CreativeReceipt = z.infer<typeof creativeReceiptSchema>;
export type CreativePolicy = z.infer<typeof creativePolicySchema>;
export type CreativeSpec = z.infer<typeof creativeSpecSchema>;
export type SourceAsset = z.infer<typeof sourceAssetSchema>;
export type BlobRef = z.infer<typeof blobSchema>;
export type CreativeJob = {
  id: string;
  tenant_id: string;
  business_id: string;
  actor_id: string;
  record_id: string;
  asset_id: string;
  content_version: number;
  input_hash: string;
  input: CreativeInput;
  policy: CreativePolicy | null;
  status: "queued" | "running" | "completed" | "cancelled" | "unknown" | "blocked";
  lease_id: string | null;
  lease_until: string | null;
  held_microusd: number;
  cost_microusd: number | null;
  receipt: CreativeReceipt | null;
  note: string;
};
export class CreativeError extends Error {
  constructor(
    public code: string,
    message: string,
    public dispatched = false,
  ) {
    super(message);
  }
}
