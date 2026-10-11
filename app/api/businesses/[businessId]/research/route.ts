import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { policySchema } from "@/lib/research-engine/contracts";
import {
  startResearch,
  readResearch,
  cancelResearch,
  configureResearch,
  createResearchProposal,
  loadResearchEngine,
  challengeResearch,
} from "@/lib/research-engine/server";
export const runtime = "nodejs";
export const maxDuration = 120;
const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("start"), requestId: z.uuid() }),
  z.strictObject({ action: z.literal("cancel"), runId: z.uuid() }),
  z.strictObject({
    action: z.literal("challenge"),
    runId: z.uuid(),
    candidateId: z.string().min(1).max(200),
  }),
  z.strictObject({
    action: z.literal("investigate"),
    runId: z.uuid(),
    candidateId: z.string().min(1).max(200),
  }),
  z.strictObject({ action: z.literal("configure"), policy: policySchema }),
  z.strictObject({
    action: z.literal("proposal"),
    runId: z.uuid(),
    candidateId: z.string().min(1).max(200),
    version: z.number().int().positive(),
  }),
]);
const headers = { "Cache-Control": "private, no-store" };
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Same-origin request required." }, { status: 403 });
  try {
    const { businessId } = await params;
    z.uuid().parse(businessId);
    const body = await request.text();
    if (body.length > 20000)
      return NextResponse.json({ error: "Research request is too large." }, { status: 413 });
    const input = command.parse(JSON.parse(body));
    const result =
      input.action === "start"
        ? { run: await startResearch(businessId, input.requestId) }
        : input.action === "cancel"
          ? { run: await cancelResearch(businessId, input.runId) }
          : input.action === "challenge" || input.action === "investigate"
            ? {
                run: await challengeResearch(
                  businessId,
                  input.runId,
                  input.candidateId,
                  input.action,
                ),
              }
            : input.action === "configure"
              ? { view: await configureResearch(businessId, input.policy) }
              : await createResearchProposal(
                  businessId,
                  input.runId,
                  input.candidateId,
                  input.version,
                );
    return NextResponse.json(result, { headers });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      {
        error:
          error instanceof z.ZodError
            ? "Check the research goal and limits."
            : error instanceof Error
              ? error.message
              : "Research could not complete.",
      },
      { status: 409, headers },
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
    const id = request.nextUrl.searchParams.get("runId");
    return NextResponse.json(
      id
        ? { run: await readResearch(businessId, z.uuid().parse(id)) }
        : { view: await loadResearchEngine(businessId) },
      { headers },
    );
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      { error: "Research is unavailable in this business." },
      { status: 403, headers },
    );
  }
}
