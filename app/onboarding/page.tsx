import { redirect } from "next/navigation";

import { TenantOnboardingForm } from "@/components/tenants/tenant-onboarding-form";
import { getTenantContextForUser, requireUser } from "@/lib/auth/require-user";

interface OnboardingPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function OnboardingPage({ searchParams }: OnboardingPageProps) {
  const user = await requireUser();
  const tenant = await getTenantContextForUser(user.id);
  if (tenant) redirect("/dashboard");

  const parameters = await searchParams;
  return (
    <main className="shell">
      <section className="card stack">
        <div>
          <h1>Create your first workspace</h1>
          <p className="muted">
            A workspace is a tenant: its members and data are isolated from every other business.
          </p>
        </div>
        <TenantOnboardingForm error={parameters.error} />
      </section>
    </main>
  );
}
