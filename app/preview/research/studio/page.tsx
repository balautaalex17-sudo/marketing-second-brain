import { redirect } from "next/navigation";
import { overviewHref } from "@/lib/research-studio/navigation";
export const metadata = {
  title: "Research Studio · Second Brain",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(overviewHref(await searchParams));
}
