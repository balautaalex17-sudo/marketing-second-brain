import { NextRequest, NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { hashSchema } from "@/lib/creative/contracts";
import { readCreativeArtifact } from "@/lib/creative/server";
import { artifactByteRange } from "@/lib/creative/byte-range";
export const runtime = "nodejs";
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
) {
  try {
    const businessId = z.uuid().parse((await params).businessId),
      q = request.nextUrl.searchParams;
    const { blob, bytes } = await readCreativeArtifact(
      businessId,
      z.uuid().parse(q.get("recordId")),
      z.coerce.number().int().positive().parse(q.get("version")),
      z.string().min(1).max(200).parse(q.get("assetId")),
      hashSchema.parse(q.get("hash")),
      q.get("export") === "approved",
    );
    const extension = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/svg+xml": "svg",
      "video/mp4": "mp4",
    }[blob.mime];
    const range = artifactByteRange(
      bytes.length,
      request.headers.has("if-range") ? null : request.headers.get("range"),
    );
    return new NextResponse(
      range.status === 416 ? null : new Uint8Array(bytes.subarray(range.start, range.endExclusive)),
      {
        status: range.status,
        headers: {
          ...range.headers,
          "Content-Type": blob.mime,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'none'",
          "Content-Disposition": `${q.get("export") === "approved" ? "attachment" : "inline"}; filename="${blob.hash}.${extension}"`,
        },
      },
    );
  } catch (error) {
    unstable_rethrow(error);
    return NextResponse.json(
      { error: "This exact artifact is unavailable or needs current creative approval." },
      { status: 403 },
    );
  }
}
