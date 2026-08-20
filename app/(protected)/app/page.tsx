import { redirect } from "next/navigation";

import { requireTenantContext } from "@/lib/auth/require-user";

export default async function ProtectedAppPage() {
  await requireTenantContext();
  redirect("/dashboard");
}
