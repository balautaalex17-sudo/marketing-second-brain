import { NextResponse } from "next/server";

import { logger } from "@/lib/observability/logger";
import { getPublicEnv } from "@/lib/validation/env";

export const runtime = "nodejs";

export async function GET() {
  let supabaseConfigured = false;
  try {
    getPublicEnv();
    supabaseConfigured = true;
  } catch {
    // A credential-free build and public health response are intentional for local setup.
  }

  logger.info("health.checked", {
    action: "health.check",
    metadata: { supabaseConfigured },
  });

  return NextResponse.json({
    status: "ok",
    service: "marketing-second-brain",
    supabaseConfigured,
  });
}
