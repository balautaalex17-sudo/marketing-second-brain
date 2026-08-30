import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { requireUser, createSupabaseServerClient } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import {
  addBusinessMember,
  loadBusinessMembershipContext,
} from "@/lib/product-brain/business-membership-service";

const businessId = "30000000-0000-4000-8000-000000000001";
const actorId = "30000000-0000-4000-8000-000000000002";
const targetId = "30000000-0000-4000-8000-000000000003";

describe("Product Brain business membership service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUser.mockResolvedValue({ id: actorId });
  });

  it("uses the canonical business role even when tenant role would differ", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "editor", error: null });
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(loadBusinessMembershipContext(businessId)).resolves.toEqual({
      role: "editor",
      members: [],
    });
    expect(rpc).toHaveBeenCalledWith("get_business_role", { p_business_id: businessId });
    expect(rpc).not.toHaveBeenCalledWith("load_business_members", expect.anything());
  });

  it("loads the member administration view only for a business owner or admin", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: "admin", error: null })
      .mockResolvedValueOnce({
        data: [
          {
            user_id: targetId,
            role: "viewer",
            created_at: "2026-08-29T00:00:00.000+00:00",
          },
        ],
        error: null,
      });
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(loadBusinessMembershipContext(businessId)).resolves.toMatchObject({
      role: "admin",
      members: [{ userId: targetId, role: "viewer" }],
    });
  });

  it("derives the acting user server-side instead of accepting an actor argument", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: targetId, error: null });
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(addBusinessMember({ businessId, userId: targetId, role: "editor" })).resolves.toBe(
      targetId,
    );
    expect(rpc).toHaveBeenCalledWith("add_business_member", {
      p_business_id: businessId,
      p_user_id: targetId,
      p_role: "editor",
    });
  });
});
