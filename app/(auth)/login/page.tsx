import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { SubmitButton } from "@/components/forms/submit-button";

import { signInAction } from "../actions";

interface LoginPageProps {
  searchParams: Promise<{ error?: string; message?: string; next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const parameters = await searchParams;
  return (
    <AuthCard title="Sign in" description="Use the email and password for your workspace account.">
      <form action={signInAction} className="stack">
        <input name="next" type="hidden" value={parameters.next ?? "/dashboard"} />
        <label className="field" htmlFor="email">
          <span>Email</span>
          <input autoComplete="email" id="email" name="email" required type="email" />
        </label>
        <label className="field" htmlFor="password">
          <span>Password</span>
          <input
            autoComplete="current-password"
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
        {parameters.message ? (
          <p className="notice" role="status">
            {parameters.message}
          </p>
        ) : null}
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
      <p>
        New here? <Link href="/signup">Create an account</Link>.
      </p>
    </AuthCard>
  );
}
