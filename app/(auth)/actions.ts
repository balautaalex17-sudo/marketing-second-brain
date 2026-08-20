"use server";

import { redirect } from "next/navigation";

import { credentialFormValues, trimmedFormValue } from "@/lib/auth/form-values";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { closeSessionForSignOutAudit } from "@/lib/auth/sign-out";
import { signUpSuccessPath } from "@/lib/auth/signup";
import { tryWriteAuditLog } from "@/lib/audit/write-audit-log";
import { logger } from "@/lib/observability/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/lib/validation/env";

function authFailurePath(path: "/login" | "/signup"): string {
  return `${path}?error=Authentication%20was%20not%20accepted.%20Check%20your%20details%20and%20try%20again.`;
}

export async function signInAction(formData: FormData): Promise<void> {
  const { email, password } = credentialFormValues(formData);
  const nextPath = safeRedirectPath(trimmedFormValue(formData, "next"), "/dashboard");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    logger.warn("auth.sign_in_failed", { action: "auth.sign_in" });
    redirect(authFailurePath("/login"));
  }

  await tryWriteAuditLog({ action: "auth.sign_in", actorUserId: data.user.id });
  redirect(nextPath);
}

export async function signUpAction(formData: FormData): Promise<void> {
  const { email, password } = credentialFormValues(formData);
  const supabase = await createSupabaseServerClient();
  const result = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${getPublicEnv().NEXT_PUBLIC_APP_URL}/auth/callback`,
    },
  });

  if (result.error) {
    logger.warn("auth.sign_up_failed", { action: "auth.sign_up" });
    redirect(authFailurePath("/signup"));
  }

  redirect(signUpSuccessPath(result.data.session));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const outcome = await closeSessionForSignOutAudit(supabase.auth);
  if (!outcome.success) {
    redirect("/login?error=We%20could%20not%20sign%20you%20out.%20Please%20try%20again.");
  }

  await tryWriteAuditLog({ action: "auth.sign_out", actorUserId: outcome.actorUserId });
  redirect("/");
}
