import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { JudgmentError } from "@/lib/ai-judgment/contracts";
import {
  startJudgment,
  readJudgment,
  advanceJudgment,
  cancelJudgment,
  recoverJudgment,
  prepareJudgment,
  prepareJudgmentLearning,
} from "@/lib/ai-judgment/server";

export const runtime = "nodejs";
export const maxDuration = 120;
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("start"),
    agentProvider: z.enum(["chatgpt", "claude"]).optional(),
    operationId: z.uuid(),
    question: z.string().trim().min(5).max(2000),
    supersedesRunId: z.uuid().nullable(),
  }),
  z.strictObject({ action: z.enum(["advance", "cancel", "recover", "prepare"]), runId: z.uuid() }),
  z.strictObject({
    action: z.literal("learn"),
    runId: z.uuid(),
    evidenceId: z.string().min(1).max(200),
  }),
]);
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  // Cookie-authenticated mutation: require same-origin even before resolving business data.
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Same-origin request required." }, { status: 403 });
  try {
    const { businessId } = await params;
    z.uuid().parse(businessId);
    const body = await request.text();
    if (body.length > 12000)
      return NextResponse.json({ error: "Decision request is too large." }, { status: 413 });
    const input = command.parse(JSON.parse(body));
    const run =
      input.action === "start"
        ? await startJudgment(businessId, input)
        : input.action === "advance"
          ? await advanceJudgment(businessId, input.runId)
          : input.action === "cancel"
            ? await cancelJudgment(businessId, input.runId)
            : input.action === "recover"
              ? await recoverJudgment(businessId, input.runId)
              : input.action === "learn"
                ? await prepareJudgmentLearning(businessId, input.runId, input.evidenceId)
                : await prepareJudgment(businessId, input.runId);
    return NextResponse.json({ run }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      {
        error:
          error instanceof JudgmentError
            ? error.message
            : "The decision request could not complete. Check its input and current business access; no substitute answer was generated.",
      },
      {
        status:
          error instanceof z.ZodError
            ? 400
            : error instanceof JudgmentError && error.code === "ACCESS_DENIED"
              ? 403
              : 409,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const { businessId } = await params;
    z.uuid().parse(businessId);
    const runId = z.uuid().parse(request.nextUrl.searchParams.get("runId"));
    return NextResponse.json(
      { run: await readJudgment(businessId, runId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      { error: "The saved run is unavailable in this business." },
      { status: 403 },
    );
  }
}
