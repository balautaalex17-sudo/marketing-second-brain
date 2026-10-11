import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { CreativeError, creativeInputSchema } from "@/lib/creative/contracts";
import {
  loadCreativeJobs,
  queueCreative,
  cancelCreative,
  saveCreativeInput,
  stageCreativeSource,
} from "@/lib/creative/server";
export const runtime = "nodejs";
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("stage"),
    recordId: z.uuid(),
    assetId: z.string().min(1).max(200),
    revision: z.number().int().positive(),
    source: z.strictObject({
      pngBase64: z.string().min(1).max(11_000_000),
      permission: z.string().trim().min(10).max(1000),
      validUntil: z.iso.datetime(),
    }),
  }),
  z.strictObject({
    action: z.literal("queue"),
    recordId: z.uuid(),
    assetId: z.string().min(1).max(200),
    version: z.number().int().positive(),
  }),
  z.strictObject({
    action: z.literal("save"),
    recordId: z.uuid(),
    assetId: z.string().min(1).max(200),
    revision: z.number().int().positive(),
    input: creativeInputSchema,
  }),
  z.strictObject({ action: z.literal("cancel"), recordId: z.uuid(), jobId: z.uuid() }),
]);
function failure(error: unknown) {
  unstable_rethrow(error);
  return NextResponse.json(
    {
      error:
        error instanceof CreativeError
          ? error.message
          : "Creative request unavailable. Check the saved work version and business access.",
    },
    {
      status: error instanceof z.ZodError ? 400 : 409,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Same-origin request required." }, { status: 403 });
  try {
    const businessId = z.uuid().parse((await params).businessId),
      body = await request.text();
    if (body.length > 11_100_000)
      return NextResponse.json({ error: "Creative specification too large." }, { status: 413 });
    const input = command.parse(JSON.parse(body));
    const value =
      input.action === "queue"
        ? await queueCreative(businessId, input.recordId, input.assetId, input.version)
        : input.action === "cancel"
          ? await cancelCreative(businessId, input.recordId, input.jobId)
          : input.action === "stage"
            ? await stageCreativeSource(
                businessId,
                input.recordId,
                input.assetId,
                input.revision,
                input.source,
              )
            : await saveCreativeInput(
                businessId,
                input.recordId,
                input.assetId,
                input.revision,
                input.input,
              );
    return NextResponse.json({ value }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return failure(error);
  }
}
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const businessId = z.uuid().parse((await params).businessId),
      recordId = z.uuid().parse(request.nextUrl.searchParams.get("recordId"));
    return NextResponse.json(
      { jobs: await loadCreativeJobs(businessId, recordId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
