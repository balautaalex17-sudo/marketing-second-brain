import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { requireUser, createSupabaseServerClient } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import {
  eraseProductBrainBusiness,
  exportProductBrainBusiness,
} from "@/lib/product-brain/lifecycle-service";

const businessId = "30000000-0000-4000-8000-000000000010";

describe("Product Brain export and erasure service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUser.mockResolvedValue({ id: "30000000-0000-4000-8000-000000000011" });
  });

  it("requests the authority-checked database export", async () => {
    const exported = { schema_version: "product-brain-business-export-v1" };
    const rpc = vi.fn().mockResolvedValue({ data: exported, error: null });
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(exportProductBrainBusiness(businessId)).resolves.toEqual(exported);
    expect(rpc).toHaveBeenCalledWith("export_product_brain_business", {
      p_business_id: businessId,
    });
  });

  it("passes the exact owner confirmation and validates the receipt", async () => {
    const receipt = {
      deletion_id: "30000000-0000-4000-8000-000000000012",
      status: "ERASED",
      deleted_counts: { facts: 1 },
      audit_receipt_retained: true,
    };
    const rpc = vi.fn().mockResolvedValue({ data: receipt, error: null });
    const report = vi.fn().mockResolvedValue(null);
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(
      eraseProductBrainBusiness(
        {
          businessId,
          confirmation: `DELETE ${businessId}`,
        },
        { operationalReporter: { report }, clockMs: () => 100 },
      ),
    ).resolves.toEqual(receipt);
    expect(rpc).toHaveBeenCalledWith("erase_product_brain_business", {
      p_business_id: businessId,
      p_confirmation: `DELETE ${businessId}`,
    });
    expect(report.mock.calls.map(([event]) => event.signal.status)).toEqual([
      "STARTED",
      "SUCCEEDED",
    ]);
  });

  it("does not hide database authority failures", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: {
        code: "42501",
        message: "Only a current business owner may erase Product Brain data.",
      },
    });
    const report = vi.fn().mockResolvedValue(null);
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(
      eraseProductBrainBusiness(
        { businessId, confirmation: `DELETE ${businessId}` },
        { operationalReporter: { report }, clockMs: () => 100 },
      ),
    ).rejects.toThrow("Only a current business owner");
    expect(report.mock.calls.map(([event]) => event.signal.status)).toEqual(["STARTED", "DENIED"]);
  });

  it("reports an invalid erasure receipt as a typed failure", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { status: "ERASED" }, error: null });
    const report = vi.fn().mockResolvedValue(null);
    createSupabaseServerClient.mockResolvedValue({ rpc });

    await expect(
      eraseProductBrainBusiness(
        { businessId, confirmation: `DELETE ${businessId}` },
        { operationalReporter: { report }, clockMs: () => 100 },
      ),
    ).rejects.toThrow();
    expect(report.mock.calls.map(([event]) => event.signal.status)).toEqual(["STARTED", "FAILED"]);
    expect(report.mock.calls.at(-1)?.[0].signal.reason_code).toBe(
      "BUSINESS_ERASURE_RECEIPT_INVALID",
    );
  });
});
