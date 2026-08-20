import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { SubmitButton } from "@/components/forms/submit-button";

import { signUpAction } from "../actions";

interface SignupPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const parameters = await searchParams;
  return (
    <AuthCard
      title="Create an account"
      description="After confirmation, you will create your first isolated workspace."
    >
      <form action={signUpAction} className="stack">
        <label className="field" htmlFor="email">
          <span>Email</span>
          <input autoComplete="email" id="email" name="email" required type="email" />
        </label>
        <label className="field" htmlFor="password">
          <span>Password</span>
          <input
            autoComplete="new-password"
            id="password"
            minLength={8}
            name="password"
            required
            type="password"
          />
        </label>
        {parameters.error ? (
          <p className="error" role="alert">
            {parameters.error}
          </p>
        ) : null}
        <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      </form>
      <p>
        Already have an account? <Link href="/login">Sign in</Link>.
      </p>
    </AuthCard>
  );
}
