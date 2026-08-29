import { z } from "zod";

import { exportProductBrainBusiness } from "@/lib/product-brain/lifecycle-service";

interface BusinessExportRouteProps {
  params: Promise<{ businessId: string }>;
}

export async function GET(_request: Request, { params }: BusinessExportRouteProps) {
  const { businessId } = await params;
  const parsedBusinessId = z.string().uuid().parse(businessId);
  const exportData = await exportProductBrainBusiness(parsedBusinessId);

  return new Response(JSON.stringify(exportData, null, 2), {
    headers: {
      "Content-Disposition": `attachment; filename="product-brain-${parsedBusinessId}.json"`,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
