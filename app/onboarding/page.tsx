import { redirect } from "next/navigation";

import { TenantOnboardingForm } from "@/components/tenants/tenant-onboarding-form";
import { AuthCard } from "@/components/auth/auth-card";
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
    <AuthCard
      title="Create your first workspace"
      description="Bring your business information and team into one private workspace."
    >
      <TenantOnboardingForm error={parameters.error} />
    </AuthCard>
  );
}
