const emailConfirmationPath =
  "/login?message=Check%20your%20email%20to%20confirm%20your%20account.";

/**
 * Supabase returns a session when confirmation is disabled. Those users can continue
 * straight to their tenant onboarding instead of being told to check email.
 */
export function signUpSuccessPath(session: unknown): string {
  return session ? "/onboarding" : emailConfirmationPath;
}
