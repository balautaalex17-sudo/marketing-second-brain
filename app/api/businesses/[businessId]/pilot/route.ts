import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { importPilotObservation } from "@/lib/pilot/import-service";
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Same-origin request required." }, { status: 403 });
  try {
    const body = await request.text();
    if (body.length > 1_000_000)
      return NextResponse.json(
        { error: "Split the export into smaller batches." },
        { status: 413 },
      );
    return NextResponse.json(
      await importPilotObservation(z.uuid().parse((await params).businessId), JSON.parse(body)),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && !error.message.includes("{")
            ? error.message
            : "Invalid observation export or business access.",
      },
      { status: 400 },
    );
  }
}
