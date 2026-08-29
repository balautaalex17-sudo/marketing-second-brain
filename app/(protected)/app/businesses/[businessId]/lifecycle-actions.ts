"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { eraseProductBrainBusiness } from "@/lib/product-brain/lifecycle-service";

export async function eraseProductBrainBusinessAction(data: FormData) {
  const businessId = z.string().uuid().parse(data.get("businessId"));
  const confirmation = z.string().trim().parse(data.get("confirmation"));
  await eraseProductBrainBusiness({ businessId, confirmation });
  redirect("/app/businesses");
}
