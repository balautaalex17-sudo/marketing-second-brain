import { redirect } from "next/navigation";
import { pricingId, interviewId } from "@/lib/execution/demo";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ study?: string }>;
}) {
  const { study } = await searchParams;
  redirect(
    `/demo/fieldwork/execution?view=experiments${study ? `&record=${study === "customer-interviews" ? interviewId : pricingId}` : ""}`,
  );
}
