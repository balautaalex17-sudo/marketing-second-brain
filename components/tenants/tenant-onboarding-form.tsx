import { createTenantAction } from "@/app/onboarding/actions";
import { SubmitButton } from "@/components/forms/submit-button";

interface TenantOnboardingFormProps {
  error?: string;
}

export function TenantOnboardingForm({ error }: TenantOnboardingFormProps) {
  return (
    <form action={createTenantAction} className="stack">
      <label className="field" htmlFor="name">
        <span>Business or workspace name</span>
        <input autoComplete="organization" id="name" maxLength={120} name="name" required />
      </label>
      <label className="field" htmlFor="slug">
        <span>Workspace URL</span>
        <input
          aria-describedby="slug-help"
          autoComplete="off"
          id="slug"
          maxLength={120}
          name="slug"
          required
        />
      </label>
      <p className="muted" id="slug-help">
        Lowercase letters, numbers, and hyphens work best. We normalize this for you.
      </p>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <SubmitButton pendingLabel="Creating workspace…">Create workspace</SubmitButton>
    </form>
  );
}
