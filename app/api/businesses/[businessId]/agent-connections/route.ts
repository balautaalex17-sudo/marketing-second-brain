import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { agentProviderSchema } from "@/lib/agent-connections/contracts";
import {
  bridgeConfiguration,
  readAgentConnection,
  connectAgent,
  disconnectAgent,
} from "@/lib/agent-connections/server";
import { JudgmentError } from "@/lib/ai-judgment/contracts";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const command = z.strictObject({
  provider: agentProviderSchema,
  action: z.enum(["status", "login", "logout"]),
});
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Same-origin request required." }, { status: 403, headers });
  try {
    const { businessId } = await params;
    const body = await request.text();
    if (body.length > 1000)
      return NextResponse.json({ error: "Request too large." }, { status: 413, headers });
    const input = command.parse(JSON.parse(body));
    const { tenant, membership, business } = await loadOperatorBusiness(businessId);
    if (input.action !== "status" && (membership.role === "viewer" || business.archived_at))
      return NextResponse.json({ error: "This business is read only." }, { status: 403, headers });
    const scope = { tenantId: tenant.tenantId, actorId: tenant.userId };
    if (input.action === "status" && !bridgeConfiguration())
      return NextResponse.json({ configured: false, connection: null }, { headers });
    const result =
      input.action === "login"
        ? { login: await connectAgent(scope, input.provider) }
        : {
            connection:
              input.action === "logout"
                ? await disconnectAgent(scope, input.provider)
                : await readAgentConnection(scope, input.provider),
          };
    return NextResponse.json({ configured: true, ...result }, { headers });
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      {
        error:
          error instanceof JudgmentError
            ? error.message
            : "The account connection could not be updated. Check your business access and try again.",
      },
      { status: error instanceof z.ZodError ? 400 : 409, headers },
    );
  }
}
