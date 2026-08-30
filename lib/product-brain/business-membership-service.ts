import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import type { TenantRole } from "@/lib/tenancy/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const roleSchema = z.enum(["owner", "admin", "editor", "viewer"]);
const memberSchema = z.object({
  user_id: z.string().uuid(),
  role: roleSchema,
  created_at: z.string().datetime({ offset: true }),
});

interface BusinessMembershipRpcClient {
  rpc(
    functionName:
      | "get_business_role"
      | "load_business_members"
      | "add_business_member"
      | "change_business_member_role"
      | "remove_business_member",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: { readonly message: string } | null }>;
}

export interface BusinessMember {
  readonly userId: string;
  readonly role: TenantRole;
  readonly createdAt: string;
}

async function client(): Promise<BusinessMembershipRpcClient> {
  return (await createSupabaseServerClient()) as unknown as BusinessMembershipRpcClient;
}

async function call(
  functionName: Parameters<BusinessMembershipRpcClient["rpc"]>[0],
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  await requireUser();
  const result = await (await client()).rpc(functionName, args);
  if (result.error)
    throw new Error(`Business membership operation failed: ${result.error.message}`);
  return result.data;
}

export async function loadBusinessMembershipContext(businessId: string): Promise<{
  readonly role: TenantRole;
  readonly members: readonly BusinessMember[];
}> {
  const parsedBusinessId = z.string().uuid().parse(businessId);
  const role = roleSchema.parse(
    await call("get_business_role", { p_business_id: parsedBusinessId }),
  );
  if (role !== "owner" && role !== "admin") return { role, members: [] };
  const members = z
    .array(memberSchema)
    .parse(await call("load_business_members", { p_business_id: parsedBusinessId }))
    .map((member) => ({
      userId: member.user_id,
      role: member.role,
      createdAt: member.created_at,
    }));
  return { role, members };
}

export async function addBusinessMember(input: {
  readonly businessId: string;
  readonly userId: string;
  readonly role: TenantRole;
}): Promise<string> {
  const values = z
    .object({
      businessId: z.string().uuid(),
      userId: z.string().uuid(),
      role: roleSchema,
    })
    .parse(input);
  return z
    .string()
    .uuid()
    .parse(
      await call("add_business_member", {
        p_business_id: values.businessId,
        p_user_id: values.userId,
        p_role: values.role,
      }),
    );
}

export async function changeBusinessMemberRole(input: {
  readonly businessId: string;
  readonly userId: string;
  readonly role: TenantRole;
}): Promise<string> {
  const values = z
    .object({
      businessId: z.string().uuid(),
      userId: z.string().uuid(),
      role: roleSchema,
    })
    .parse(input);
  return z
    .string()
    .uuid()
    .parse(
      await call("change_business_member_role", {
        p_business_id: values.businessId,
        p_user_id: values.userId,
        p_role: values.role,
      }),
    );
}

export async function removeBusinessMember(input: {
  readonly businessId: string;
  readonly userId: string;
}): Promise<string> {
  const values = z
    .object({ businessId: z.string().uuid(), userId: z.string().uuid() })
    .parse(input);
  return z
    .string()
    .uuid()
    .parse(
      await call("remove_business_member", {
        p_business_id: values.businessId,
        p_user_id: values.userId,
      }),
    );
}
