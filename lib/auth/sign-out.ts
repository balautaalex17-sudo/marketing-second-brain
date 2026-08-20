import { logger } from "@/lib/observability/logger";

interface SessionUser {
  id: string;
}

interface AuthResponse<TData> {
  data: TData;
  error: unknown;
}

export interface SignOutAuthClient {
  getUser(): Promise<AuthResponse<{ user: SessionUser | null }>>;
  signOut(): Promise<{ error: unknown }>;
}

export type SignOutOutcome =
  | { success: true; actorUserId: string }
  | { success: false; reason: "identity_unavailable" | "sign_out_failed" };

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  const code = error.code;
  return typeof code === "string" ? code : undefined;
}

export async function closeSessionForSignOutAudit(
  auth: SignOutAuthClient,
): Promise<SignOutOutcome> {
  let userResponse: AuthResponse<{ user: SessionUser | null }>;
  try {
    userResponse = await auth.getUser();
  } catch {
    logger.warn("auth.sign_out_identity_failed", { action: "auth.sign_out" });
    return { success: false, reason: "identity_unavailable" };
  }

  if (userResponse.error || !userResponse.data.user) {
    logger.warn("auth.sign_out_identity_failed", {
      action: "auth.sign_out",
      errorCode: errorCode(userResponse.error),
    });
    return { success: false, reason: "identity_unavailable" };
  }

  try {
    const signOutResponse = await auth.signOut();
    if (signOutResponse.error) {
      logger.warn("auth.sign_out_failed", {
        action: "auth.sign_out",
        userId: userResponse.data.user.id,
        errorCode: errorCode(signOutResponse.error),
      });
      return { success: false, reason: "sign_out_failed" };
    }
  } catch {
    logger.warn("auth.sign_out_failed", {
      action: "auth.sign_out",
      userId: userResponse.data.user.id,
    });
    return { success: false, reason: "sign_out_failed" };
  }

  return { success: true, actorUserId: userResponse.data.user.id };
}
