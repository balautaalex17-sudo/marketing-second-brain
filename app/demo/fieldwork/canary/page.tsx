import { redirect } from "next/navigation";
import { campaignId } from "@/lib/execution/demo";
export default function Page() {
  redirect(`/demo/fieldwork/execution?view=campaigns&record=${campaignId}&section=assets`);
}
