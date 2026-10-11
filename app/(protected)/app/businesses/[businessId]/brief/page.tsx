import { redirect } from "next/navigation";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";

export const metadata = { title: "Business brief" };

export default async function BusinessBriefPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { businessId } = await params;
  await loadOperatorBusiness(businessId);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key === "section" ? "collection" : key, value);
  }
  if (query.get("collection") === "all") query.delete("collection");
  redirect(`/app/businesses/${businessId}/memory${query.size ? `?${query}` : ""}`);
}
