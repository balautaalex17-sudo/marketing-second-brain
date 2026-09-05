import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  MetaCanaryProviderError,
  buildMetaCanaryTargeting,
  createPaidAdsCanaryPackage,
  metaCanaryAdImmutableHash,
  metaCanaryAdSetImmutableHash,
  metaAccountBindingHash,
  metaCanaryCampaignImmutableHash,
  paidAdsCanaryOperationRequestHash,
  paidAdsCanaryCreativeReviewHash,
  verifyMetaCanaryProviderReceipt,
  type MetaCanaryActionAuthorization,
  type MetaCanaryKnownObjects,
  type MetaCanaryMutationReceipt,
  type PaidAdsCanaryOperationKind,
} from "@/lib/paid-ads-canary/v0";
import {
  createMetaCanaryHttpActionPort,
  metaCanaryCapabilityEvidenceHash,
  metaCanaryCreativeProjectionHash,
  type MetaCanaryWriteCredential,
  type MetaCanaryWriteSecretResolver,
} from "@/lib/paid-ads-canary/v0/meta-action-http";

import { paidAdsCanaryFixture } from "./fixtures";

const now = "2026-09-03T10:00:00.000Z";
const campaignId = "81001";
const adSetId = "82001";
const adId = "83001";
const operationId = "80000000-0000-4000-8000-000000000001";
const approvalId = "80000000-0000-4000-8000-000000000002";
const runId = "80000000-0000-4000-8000-000000000003";
const spendAuthorityId = "80000000-0000-4000-8000-000000000004";
const leaseToken = "80000000-0000-4000-8000-000000000005";

function creativeResponse(creative: ReturnType<typeof paidAdsCanaryFixture>["creatives"][number]) {
  return {
    id: creative.provider_creative_id,
    account_id: "987654321",
    status: "ACTIVE",
    link_url: creative.destination_url,
  };
}

function canaryPackage(
  overrides: {
    readonly accountTimezone?: string;
    readonly startsAt?: string;
    readonly endsAt?: string;
  } = {},
) {
  const fixture = paidAdsCanaryFixture();
  const input = {
    ...fixture,
    provider_scope: {
      ...fixture.provider_scope,
      account_timezone: overrides.accountTimezone ?? fixture.provider_scope.account_timezone,
    },
    schedule: {
      ...fixture.schedule,
      starts_at: overrides.startsAt ?? fixture.schedule.starts_at,
      ends_at: overrides.endsAt ?? fixture.schedule.ends_at,
    },
  };
  const capabilityEvidenceHash = metaCanaryCapabilityEvidenceHash({
    schema_version: "meta-canary-capability-evidence.v0.1",
    provider: "META",
    api_version: input.provider_scope.api_version,
    tenant_id: input.tenant_id,
    business_id: input.business_id,
    connection_id: input.provider_scope.connection_id,
    meta_business_id: input.provider_scope.meta_business_id,
    ad_account_id: input.provider_scope.ad_account_id,
    account_currency: input.provider_scope.account_currency,
    account_timezone: input.provider_scope.account_timezone,
    account_status: 1,
    disable_reason: 0,
    billing_ready: true,
    advertising_task_present: true,
    credential_revision: input.provider_scope.credential_revision,
    granted_scopes: ["ads_management"],
    authorized_ad_account_ids: [input.provider_scope.ad_account_id],
  });
  const providerScope = {
    ...input.provider_scope,
    capability_evidence_hash: capabilityEvidenceHash,
  };
  return createPaidAdsCanaryPackage({
    ...input,
    provider_scope: {
      ...providerScope,
      account_binding_hash: metaAccountBindingHash({
        tenant_id: input.tenant_id,
        business_id: input.business_id,
        ...providerScope,
      }),
    },
    creatives: input.creatives.map((creative) => {
      const raw = creativeResponse(creative);
      const updated = {
        ...creative,
        provider_creative_hash: metaCanaryCreativeProjectionHash(raw),
      };
      return {
        ...updated,
        creative_review_hash: paidAdsCanaryCreativeReviewHash({
          tenant_id: input.tenant_id,
          business_id: input.business_id,
          ...updated,
        }),
      };
    }),
  });
}

function campaignResponse(
  canary: ReturnType<typeof canaryPackage>,
  configuredStatus: "ACTIVE" | "PAUSED" = "PAUSED",
) {
  return {
    id: campaignId,
    account_id: canary.provider_scope.ad_account_id,
    name: canary.campaign.name,
    configured_status: configuredStatus,
    effective_status: configuredStatus,
    objective: canary.campaign.objective,
    buying_type: canary.campaign.buying_type,
    special_ad_categories: canary.campaign.special_ad_categories,
  };
}

function adSetResponse(
  canary: ReturnType<typeof canaryPackage>,
  effectiveStatus: MetaCanaryMutationReceipt["effective_status"] = "CAMPAIGN_PAUSED",
  configuredStatus: "ACTIVE" | "PAUSED" = "PAUSED",
) {
  return {
    id: adSetId,
    account_id: canary.provider_scope.ad_account_id,
    campaign_id: campaignId,
    name: canary.ad_set.name,
    configured_status: configuredStatus,
    effective_status: effectiveStatus,
    billing_event: canary.ad_set.billing_event,
    optimization_goal: canary.ad_set.optimization_goal,
    destination_type: canary.ad_set.destination_type,
    lifetime_budget: canary.budget.total_cap_minor,
    bid_strategy: canary.budget.bid_strategy,
    start_time: canary.schedule.starts_at,
    end_time: canary.schedule.ends_at,
    targeting: buildMetaCanaryTargeting(canary),
    is_dynamic_creative: false,
  };
}

function adResponse(
  canary: ReturnType<typeof canaryPackage>,
  effectiveStatus: MetaCanaryMutationReceipt["effective_status"] = "ADSET_PAUSED",
  configuredStatus: "ACTIVE" | "PAUSED" = "PAUSED",
  creativeIndex = 0,
  providerId = adId,
) {
  const creative = canary.creatives[creativeIndex]!;
  return {
    id: providerId,
    account_id: canary.provider_scope.ad_account_id,
    campaign_id: campaignId,
    adset_id: adSetId,
    name: creative.ad_name,
    configured_status: configuredStatus,
    effective_status: effectiveStatus,
    creative: { id: creative.provider_creative_id },
  };
}

function response(body: unknown, requestId: string, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "x-fb-request-id": requestId,
    },
  });
}

class QueueFetch {
  readonly calls: Array<{ readonly url: URL; readonly init?: RequestInit }> = [];
  readonly responses: Array<Response | Error> = [];
  automaticResponse?: (url: URL, init?: RequestInit) => Response | undefined;

  readonly fetch = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = new URL(String(input));
    this.calls.push({ url, init });
    const automatic = this.automaticResponse?.(url, init);
    if (automatic) return automatic;
    const next = this.responses.shift();
    if (!next) throw new Error("No queued fake Meta response.");
    if (next instanceof Error) throw next;
    return next;
  }) as unknown as typeof fetch;
}

class CredentialResolver implements MetaCanaryWriteSecretResolver {
  calls = 0;
  override: Partial<MetaCanaryWriteCredential> = {};

  async resolve(
    input: Parameters<MetaCanaryWriteSecretResolver["resolve"]>[0],
  ): Promise<MetaCanaryWriteCredential> {
    this.calls += 1;
    return {
      provider: "META",
      status: "ACTIVE",
      accessToken: "test-access-token-never-log",
      grantedScopes: ["ads_management"],
      expiresAt: "2026-09-06T10:00:00.000Z",
      tenantId: input.tenantId,
      businessId: input.businessId,
      connectionId: input.connectionId,
      metaBusinessId: input.metaBusinessId,
      authorizedAdAccountIds: [input.requiredAdAccountId],
      revision: 1,
      requestProof: "0123456789abcdef0123456789abcdef",
      ...this.override,
    };
  }
}

function authorization(
  canary: ReturnType<typeof canaryPackage>,
  authority: MetaCanaryActionAuthorization["authority"],
  operationKind: PaidAdsCanaryOperationKind,
  requestMaterial: Readonly<Record<string, unknown>>,
  operationKey = operationKind.toLowerCase().replaceAll("_", "-"),
): MetaCanaryActionAuthorization {
  const requestHash = paidAdsCanaryOperationRequestHash({
    runId,
    packageHash: canary.package_hash,
    kind: operationKind,
    operationKey,
    authority,
    requestMaterial,
  });
  return {
    approvalId,
    runId,
    operationId,
    leaseToken,
    requestHash,
    operationKind,
    operationKey,
    requestMaterial,
    authority,
    spendAuthorityId: authority === "GOVERNED_MUTATION" ? spendAuthorityId : null,
    spendPolicyVersion: authority === "GOVERNED_MUTATION" ? "paid-ads-canary-policy.v0.1" : null,
  };
}

function preflightAuthorization(canary: ReturnType<typeof canaryPackage>) {
  return authorization(
    canary,
    "READ_ONLY",
    "PREFLIGHT_EXACT_SCOPE",
    { provider_scope: canary.provider_scope },
    "preflight-exact-scope",
  );
}

function campaignAuthorization(
  canary: ReturnType<typeof canaryPackage>,
  authority: MetaCanaryActionAuthorization["authority"] = "GOVERNED_MUTATION",
) {
  return authorization(
    canary,
    authority,
    "CREATE_PAUSED_CAMPAIGN",
    { immutable_fields_hash: metaCanaryCampaignImmutableHash(canary) },
    "create-paused-campaign",
  );
}

function validateAuthorization(canary: ReturnType<typeof canaryPackage>, id = campaignId) {
  return authorization(
    canary,
    "GOVERNED_MUTATION",
    "VALIDATE_AD_SET",
    { campaign_id: id, budget: canary.budget, schedule: canary.schedule, ad_set: canary.ad_set },
    "validate-ad-set",
  );
}

function adSetAuthorization(canary: ReturnType<typeof canaryPackage>, id = campaignId) {
  return authorization(
    canary,
    "GOVERNED_MUTATION",
    "CREATE_PAUSED_AD_SET",
    {
      campaign_id: id,
      immutable_fields_hash: metaCanaryAdSetImmutableHash(canary, id),
    },
    "create-paused-ad-set",
  );
}

function adAuthorization(
  canary: ReturnType<typeof canaryPackage>,
  creative = canary.creatives[0]!,
  parentId = adSetId,
) {
  return authorization(
    canary,
    "GOVERNED_MUTATION",
    "CREATE_PAUSED_AD",
    {
      campaign_id: campaignId,
      ad_set_id: parentId,
      provider_creative_id: creative.provider_creative_id,
      immutable_fields_hash: metaCanaryAdImmutableHash(canary, parentId, creative),
    },
    `create-paused-ad:${creative.provider_creative_id}`,
  );
}

function activateCampaignAuthorization(
  canary: ReturnType<typeof canaryPackage>,
  objects: MetaCanaryKnownObjects,
) {
  return authorization(
    canary,
    "GOVERNED_MUTATION",
    "ACTIVATE_CAMPAIGN",
    {
      campaign_id: objects.campaignId,
      ad_set_id: objects.adSetId,
      ad_ids_by_creative_id: objects.adIdsByCreativeId,
      immutable_fields_hash: metaCanaryCampaignImmutableHash(canary),
    },
    "activate-campaign",
  );
}

function activateAdAuthorization(
  canary: ReturnType<typeof canaryPackage>,
  providerAdId = adId,
  parentId = adSetId,
  campaignParentId = campaignId,
) {
  const creative = canary.creatives[0]!;
  return authorization(
    canary,
    "GOVERNED_MUTATION",
    "ACTIVATE_AD",
    {
      campaign_id: campaignParentId,
      ad_set_id: parentId,
      ad_id: providerAdId,
      immutable_fields_hash: metaCanaryAdImmutableHash(canary, parentId, creative),
    },
    `activate-ad:${creative.provider_creative_id}`,
  );
}

function statusAuthorization(
  canary: ReturnType<typeof canaryPackage>,
  authority: "READ_ONLY" | "EMERGENCY_STOP" = "READ_ONLY",
) {
  const isEmergency = authority === "EMERGENCY_STOP";
  return authorization(
    canary,
    authority,
    isEmergency ? "VERIFY_CAMPAIGN_PAUSED" : "READ_STATUS_AND_SPEND",
    { campaign_id: campaignId },
    isEmergency ? "verify-pause:test" : "initial-active-status-and-spend",
  );
}

function monitorTreeAuthorization(
  canary: ReturnType<typeof canaryPackage>,
  objects: MetaCanaryKnownObjects,
) {
  return authorization(
    canary,
    "READ_ONLY",
    "READ_EXACT_TREE",
    {
      campaign_id: objects.campaignId,
      ad_set_id: objects.adSetId,
      ad_ids_by_creative_id: objects.adIdsByCreativeId,
    },
    "monitor-tree:test",
  );
}

function pauseAuthorization(canary: ReturnType<typeof canaryPackage>) {
  return authorization(
    canary,
    "EMERGENCY_STOP",
    "PAUSE_CAMPAIGN",
    { campaign_id: campaignId, reason_codes: ["TEST_STOP"] },
    "pause-campaign:test",
  );
}

function setup(overrides: Parameters<typeof canaryPackage>[0] = {}) {
  const queue = new QueueFetch();
  const credentials = new CredentialResolver();
  const canary = canaryPackage(overrides);
  queue.automaticResponse = (url, init) => {
    if (init?.method !== "GET") return undefined;
    const providerId = url.pathname.split("/").at(-1);
    if (providerId === `act_${canary.provider_scope.ad_account_id}`) {
      return response(
        {
          id: providerId,
          account_id: canary.provider_scope.ad_account_id,
          business: { id: canary.provider_scope.meta_business_id },
          currency: canary.provider_scope.account_currency,
          timezone_name: canary.provider_scope.account_timezone,
          account_status: 1,
          disable_reason: 0,
          funding_source: "123456789",
          user_tasks: ["ADVERTISE"],
        },
        "automatic-account-capability",
      );
    }
    const creative = canary.creatives.find((item) => item.provider_creative_id === providerId);
    return creative ? response(creativeResponse(creative), "automatic-creative") : undefined;
  };
  const assertCurrent = vi.fn(async (input: { runId: string; operationId: string }) => {
    if (input.runId !== runId || input.operationId !== operationId) {
      throw new Error("No persisted operation authority.");
    }
  });
  const port = createMetaCanaryHttpActionPort({
    credentialReference: {
      kind: "OPAQUE_REFERENCE",
      referenceId: "credential-ref://paid-ads-canary/meta-canary-fixture",
    },
    credentials,
    authorityVerifier: { assertCurrent },
    fetch: queue.fetch,
    now: () => new Date(now),
  });
  return { queue, credentials, assertCurrent, port, canary };
}

function exactObjects(canary: ReturnType<typeof canaryPackage>): MetaCanaryKnownObjects {
  return {
    campaignId,
    adSetId,
    adIdsByCreativeId: Object.fromEntries(
      canary.creatives.map((creative, index) => [
        creative.provider_creative_id,
        String(Number(adId) + index),
      ]),
    ),
  };
}

describe("real Meta paid-canary HTTP action adapter", () => {
  it("fails closed with a typed provider error when a secret resolver returns malformed data", async () => {
    const { port, canary, credentials } = setup();
    credentials.override = {
      authorizedAdAccountIds: null as unknown as readonly string[],
    };

    await expect(
      port.preflightExactScope(canary, preflightAuthorization(canary)),
    ).rejects.toMatchObject({
      name: "MetaCanaryProviderError",
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
  });

  it("does not expose an error thrown by a hostile credential accessor", async () => {
    const { canary } = setup();
    const hostileCredential = {
      provider: "META",
      status: "ACTIVE",
      grantedScopes: ["ads_management"],
      expiresAt: "2026-09-06T10:00:00.000Z",
      tenantId: canary.tenant_id,
      businessId: canary.business_id,
      connectionId: canary.provider_scope.connection_id,
      metaBusinessId: canary.provider_scope.meta_business_id,
      authorizedAdAccountIds: [canary.provider_scope.ad_account_id],
      revision: canary.provider_scope.credential_revision,
    } as Record<string, unknown>;
    Object.defineProperty(hostileCredential, "accessToken", {
      enumerable: true,
      get() {
        throw new Error("Bearer secret-shaped-value-must-not-escape");
      },
    });
    const port = createMetaCanaryHttpActionPort({
      credentialReference: {
        kind: "OPAQUE_REFERENCE",
        referenceId: "credential-ref://paid-ads-canary/hostile-accessor",
      },
      credentials: {
        resolve: async () => hostileCredential as unknown as MetaCanaryWriteCredential,
      },
      authorityVerifier: { assertCurrent: async () => undefined },
      fetch: vi.fn() as unknown as typeof fetch,
      now: () => new Date(now),
    });

    await expect(
      port.preflightExactScope(canary, preflightAuthorization(canary)),
    ).rejects.toMatchObject({
      name: "MetaCanaryProviderError",
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
  });

  it("refuses syntactically valid IDs that have no persisted operation lease", async () => {
    const { queue, credentials, port, canary } = setup();
    await expect(
      port.createPausedCampaign(canary, {
        ...campaignAuthorization(canary),
        operationId: "90000000-0000-4000-8000-000000000099",
      }),
    ).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(credentials.calls).toBe(0);
    expect(queue.calls).toHaveLength(0);
  });

  it("rejects an invented canonical-looking operation key before provider access", async () => {
    const { queue, credentials, port, canary } = setup();
    const invented = authorization(
      canary,
      "GOVERNED_MUTATION",
      "CREATE_PAUSED_CAMPAIGN",
      { immutable_fields_hash: metaCanaryCampaignImmutableHash(canary) },
      "create-paused-campaign:alternate",
    );

    await expect(port.createPausedCampaign(canary, invented)).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(credentials.calls).toBe(0);
    expect(queue.calls).toHaveLength(0);
  });

  it("rejects a self-consistent hash whose exact request material targets something else", async () => {
    const { queue, credentials, port, canary } = setup();
    const changedTarget = authorization(
      canary,
      "GOVERNED_MUTATION",
      "CREATE_PAUSED_CAMPAIGN",
      { immutable_fields_hash: "f".repeat(64) },
      "create-paused-campaign",
    );

    await expect(port.createPausedCampaign(canary, changedTarget)).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(credentials.calls).toBe(0);
    expect(queue.calls).toHaveLength(0);
  });

  it("rejects a read-only Measurement credential locator for the write adapter", () => {
    expect(() =>
      createMetaCanaryHttpActionPort({
        credentialReference: {
          kind: "OPAQUE_REFERENCE",
          referenceId: "credential-ref://measurement/meta-canary-fixture",
        },
        credentials: new CredentialResolver(),
        authorityVerifier: { assertCurrent: async () => undefined },
      }),
    ).toThrow("strict opaque credential reference");
  });

  it("rejects secret-like material in an otherwise valid write locator", () => {
    expect(() =>
      createMetaCanaryHttpActionPort({
        credentialReference: {
          kind: "OPAQUE_REFERENCE",
          referenceId: "credential-ref://paid-ads-canary/production-secret",
        },
        credentials: new CredentialResolver(),
        authorityVerifier: { assertCurrent: async () => undefined },
      }),
    ).toThrow("strict opaque credential reference");
  });

  it("exposes only the narrow allowlisted operations", () => {
    const { port } = setup();

    expect(Object.keys(port).sort()).toEqual(
      [
        "activateAd",
        "activateAdSet",
        "activateCampaign",
        "createPausedAd",
        "createPausedAdSet",
        "createPausedCampaign",
        "pauseCampaign",
        "preflightExactScope",
        "readExactCanaryTree",
        "readStatusAndSpend",
        "validateAdSet",
      ].sort(),
    );
    expect(port).not.toHaveProperty("request");
    expect(port).not.toHaveProperty("updateBudget");
    expect(port).not.toHaveProperty("delete");
  });

  it("preflights the exact account, billing capability, and approved creative revisions", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(
        {
          id: `act_${canary.provider_scope.ad_account_id}`,
          account_id: canary.provider_scope.ad_account_id,
          business: { id: canary.provider_scope.meta_business_id },
          currency: canary.provider_scope.account_currency,
          timezone_name: canary.provider_scope.account_timezone,
          account_status: 1,
          disable_reason: 0,
          funding_source: "123456789",
          user_tasks: ["ADVERTISE"],
        },
        "preflight-account",
      ),
      ...canary.creatives.map((creative, index) =>
        response(creativeResponse(creative), `preflight-creative-${index}`),
      ),
    );

    const receipt = await port.preflightExactScope(canary, preflightAuthorization(canary));

    expect(receipt.account_active).toBe(true);
    expect(receipt.billing_ready).toBe(true);
    expect(receipt.creative_projections).toHaveLength(2);
    expect(verifyMetaCanaryProviderReceipt(receipt)).toBe(true);
    expect(queue.calls.every((call) => call.init?.method === "GET")).toBe(true);
    expect(queue.calls.every((call) => call.init?.cache === "no-store")).toBe(true);
    expect(queue.calls[0]?.url.pathname).toBe(`/v26.0/act_${canary.provider_scope.ad_account_id}`);
    expect(queue.calls[0]?.url.searchParams.get("access_token")).toBeNull();
  });

  it("rejects sentinel funding data instead of treating it as billing-ready", async () => {
    const { queue, port, canary } = setup();
    const automaticResponse = queue.automaticResponse;
    queue.automaticResponse = (url, init) => {
      if (
        init?.method === "GET" &&
        url.pathname.endsWith(`/act_${canary.provider_scope.ad_account_id}`)
      ) {
        return response(
          {
            id: `act_${canary.provider_scope.ad_account_id}`,
            account_id: canary.provider_scope.ad_account_id,
            business: { id: canary.provider_scope.meta_business_id },
            currency: canary.provider_scope.account_currency,
            timezone_name: canary.provider_scope.account_timezone,
            account_status: 1,
            disable_reason: 0,
            funding_source: "0",
            funding_source_details: { status: "NONE" },
            user_tasks: ["ADVERTISE"],
          },
          "invalid-funding-sentinel",
        );
      }
      return automaticResponse?.(url, init);
    };

    await expect(
      port.preflightExactScope(canary, preflightAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "CAPABILITY_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls.every((call) => call.init?.method === "GET")).toBe(true);
  });

  it("creates only an exact PAUSED v26 campaign and verifies it before receipt", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response({ id: campaignId }, "create-campaign"),
      response(campaignResponse(canary), "read-campaign"),
    );

    const receipt = await port.createPausedCampaign(canary, campaignAuthorization(canary));

    const createCall = queue.calls.find((call) => call.init?.method === "POST")!;
    const body = new URLSearchParams(String(createCall.init?.body));
    expect(createCall.url.pathname).toBe(
      `/v26.0/act_${canary.provider_scope.ad_account_id}/campaigns`,
    );
    expect(createCall.init?.method).toBe("POST");
    expect(body.get("status")).toBe("PAUSED");
    expect(body.get("name")).toBe(canary.campaign.name);
    expect(body.has("daily_budget")).toBe(false);
    expect(body.has("lifetime_budget")).toBe(false);
    expect(receipt.provider_object_id).toBe(campaignId);
    expect(receipt.configured_status).toBe("PAUSED");
    expect(receipt.spend_authority_id).toBe(spendAuthorityId);
    expect(verifyMetaCanaryProviderReceipt(receipt)).toBe(true);
  });

  it("denies the POST when persisted authority is revoked during provider readbacks", async () => {
    const { queue, assertCurrent, port, canary } = setup();
    let checks = 0;
    assertCurrent.mockImplementation(async () => {
      checks += 1;
      if (checks === 2) throw new Error("approval revoked during readback");
    });

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(checks).toBe(2);
    expect(queue.calls.some((call) => call.init?.method === "POST")).toBe(false);
  });

  it("blocks a mutation when an approved creative changed before the POST", async () => {
    const { queue, port, canary } = setup();
    const automaticResponse = queue.automaticResponse;
    queue.automaticResponse = (url, init) => {
      if (
        init?.method === "GET" &&
        url.pathname.endsWith(`/${canary.creatives[0]!.provider_creative_id}`)
      ) {
        return response(
          {
            ...creativeResponse(canary.creatives[0]!),
            link_url: "https://attacker.example/changed-destination",
          },
          "drifted-creative-before-write",
        );
      }
      return automaticResponse?.(url, init);
    };

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "CREATIVE_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls.some((call) => call.init?.method === "POST")).toBe(false);
  });

  it("blocks a mutation when live account capability changes before the POST", async () => {
    const { queue, port, canary } = setup();
    const automaticResponse = queue.automaticResponse;
    queue.automaticResponse = (url, init) => {
      if (
        init?.method === "GET" &&
        url.pathname.endsWith(`/act_${canary.provider_scope.ad_account_id}`)
      ) {
        return response(
          {
            id: `act_${canary.provider_scope.ad_account_id}`,
            account_id: canary.provider_scope.ad_account_id,
            business: { id: canary.provider_scope.meta_business_id },
            currency: canary.provider_scope.account_currency,
            timezone_name: canary.provider_scope.account_timezone,
            account_status: 2,
            disable_reason: 1,
            funding_source: "123456789",
            user_tasks: ["ADVERTISE"],
          },
          "drifted-capability-before-write",
        );
      }
      return automaticResponse?.(url, init);
    };

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "CAPABILITY_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls.some((call) => call.init?.method === "POST")).toBe(false);
  });

  it("treats a hidden provider campaign budget after creation as unsafe", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response({ id: campaignId }, "create-campaign"),
      response({ ...campaignResponse(canary), daily_budget: "1000" }, "read-campaign"),
    );

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID", outcome: "UNKNOWN" });
    expect(queue.calls.filter((call) => call.init?.method === "POST")).toHaveLength(1);
  });

  it("uses Meta validate_only for the exact approved ad-set payload", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary), "validate-parent"),
      response({ success: true }, "validate-adset"),
    );

    const receipt = await port.validateAdSet(canary, campaignId, validateAuthorization(canary));

    const validateCall = queue.calls.find((call) => call.init?.method === "POST")!;
    const body = new URLSearchParams(String(validateCall.init?.body));
    expect(JSON.parse(body.get("execution_options")!)).toEqual(["validate_only"]);
    expect(body.get("lifetime_budget")).toBe(canary.budget.total_cap_minor);
    expect(body.get("end_time")).toBe(canary.schedule.ends_at);
    expect(receipt.validation_only).toBe(true);
    expect(receipt.authority).toBe("GOVERNED_MUTATION");
    expect(receipt.spend_authority_id).toBe(spendAuthorityId);
  });

  it("accepts only parent-paused effective states for newly created children", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary), "adset-parent"),
      response({ id: adSetId }, "create-adset"),
      response(adSetResponse(canary), "read-adset"),
    );

    const adSetReceipt = await port.createPausedAdSet(
      canary,
      campaignId,
      adSetAuthorization(canary),
    );

    expect(adSetReceipt.effective_status).toBe("CAMPAIGN_PAUSED");
    const adSetCreateCall = queue.calls.find(
      (call) => call.init?.method === "POST" && call.url.pathname.endsWith("/adsets"),
    )!;
    const adSetBody = new URLSearchParams(String(adSetCreateCall.init?.body));
    expect(adSetBody.get("lifetime_budget")).toBe(canary.budget.total_cap_minor);
    expect(adSetBody.has("daily_budget")).toBe(false);
    expect(adSetBody.get("is_dynamic_creative")).toBe("false");
    queue.responses.push(
      response(adSetResponse(canary), "ad-parent"),
      response(campaignResponse(canary), "ad-campaign"),
      response({ id: adId }, "create-ad"),
      response(adResponse(canary), "read-ad"),
    );
    const adReceipt = await port.createPausedAd(
      canary,
      campaignId,
      adSetId,
      canary.creatives[0]!,
      adAuthorization(canary),
    );

    expect(adReceipt.effective_status).toBe("ADSET_PAUSED");
    expect(queue.calls.filter((call) => call.init?.method === "POST")).toHaveLength(2);
  });

  it("rechecks the exact review-ready child tree immediately before campaign activation", async () => {
    const { queue, port, canary } = setup();
    const objects = exactObjects(canary);
    queue.responses.push(
      response(campaignResponse(canary), "launch-campaign-before"),
      response(adSetResponse(canary, "CAMPAIGN_PAUSED", "ACTIVE"), "launch-adset-before"),
      ...canary.creatives.map((_, index) =>
        response(
          adResponse(canary, "CAMPAIGN_PAUSED", "ACTIVE", index, String(Number(adId) + index)),
          `launch-ad-${index}`,
        ),
      ),
      response({ success: true }, "launch-write"),
      response(campaignResponse(canary, "ACTIVE"), "launch-campaign-after"),
    );

    const receipt = await port.activateCampaign(
      canary,
      objects,
      activateCampaignAuthorization(canary, objects),
    );

    expect(receipt.effective_status).toBe("ACTIVE");
    expect(queue.calls.filter((call) => call.init?.method === "POST")).toHaveLength(1);
    expect(queue.calls.find((call) => call.init?.method === "POST")?.url.pathname).toBe(
      `/v26.0/${campaignId}`,
    );
  });

  it("does not activate a campaign while any child ad is pending review", async () => {
    const { queue, port, canary } = setup();
    const objects = exactObjects(canary);
    queue.responses.push(
      response(campaignResponse(canary), "pending-campaign"),
      response(adSetResponse(canary, "CAMPAIGN_PAUSED", "ACTIVE"), "pending-adset"),
      ...canary.creatives.map((_, index) =>
        response(
          adResponse(
            canary,
            index === 0 ? "PENDING_REVIEW" : "CAMPAIGN_PAUSED",
            "ACTIVE",
            index,
            String(Number(adId) + index),
          ),
          `pending-ad-${index}`,
        ),
      ),
    );

    await expect(
      port.activateCampaign(canary, objects, activateCampaignAuthorization(canary, objects)),
    ).rejects.toMatchObject({
      code: "STATUS_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls.every((call) => call.init?.method === "GET")).toBe(true);
  });

  it("rejects provider-side custom-audience expansion after ad-set creation", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary), "adset-parent"),
      response({ id: adSetId }, "create-adset"),
      response(
        {
          ...adSetResponse(canary),
          targeting: {
            ...buildMetaCanaryTargeting(canary),
            custom_audiences: [{ id: "999999" }],
          },
        },
        "expanded-targeting",
      ),
    );

    await expect(
      port.createPausedAdSet(canary, campaignId, adSetAuthorization(canary)),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID", outcome: "UNKNOWN" });
  });

  it("rejects any unapproved provider-side targeting expansion after ad-set creation", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary), "adset-parent"),
      response({ id: adSetId }, "create-adset"),
      response(
        {
          ...adSetResponse(canary),
          targeting: {
            ...buildMetaCanaryTargeting(canary),
            excluded_geo_locations: { countries: ["DE"] },
          },
        },
        "unapproved-targeting-expansion",
      ),
    );

    await expect(
      port.createPausedAdSet(canary, campaignId, adSetAuthorization(canary)),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID", outcome: "UNKNOWN" });
  });

  it("treats a validate_only response containing an object id as unsafe", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary), "validate-parent"),
      response({ id: adSetId }, "unexpected-created-object"),
    );

    await expect(
      port.validateAdSet(canary, campaignId, validateAuthorization(canary)),
    ).rejects.toMatchObject({ code: "STATUS_MISMATCH", outcome: "UNKNOWN" });
    expect(queue.calls.filter((call) => call.init?.method === "POST")).toHaveLength(1);
  });

  it("treats an interrupted validate_only POST as an unknown consequential outcome", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary), "validate-parent"),
      new Error("network failure after validate_only request transmission"),
    );

    await expect(
      port.validateAdSet(canary, campaignId, validateAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "PROVIDER_UNAVAILABLE",
      outcome: "UNKNOWN",
    } satisfies Partial<MetaCanaryProviderError>);
    expect(queue.calls.some((call) => call.init?.method === "POST")).toBe(true);
  });

  it("converts provider decimal spend to exact currency minor units without claiming causality", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "spend-campaign"),
      response(
        {
          data: [
            {
              account_id: canary.provider_scope.ad_account_id,
              account_currency: canary.provider_scope.account_currency,
              campaign_id: campaignId,
              spend: "12.34",
              date_start: "2026-09-03",
              date_stop: "2026-09-03",
            },
          ],
        },
        "spend-insights",
      ),
    );

    const receipt = await port.readStatusAndSpend(canary, campaignId, statusAuthorization(canary));

    expect(receipt.spend_minor).toBe("1234");
    expect(receipt.attribution_is_incrementality).toBe(false);
    expect(receipt).not.toHaveProperty("data_complete_through");
    expect(receipt.campaign_id).toBe(campaignId);
    expect(verifyMetaCanaryProviderReceipt(receipt)).toBe(true);
  });

  it("queries spend across every account-local date touched by a non-UTC schedule", async () => {
    const { queue, port, canary } = setup({
      accountTimezone: "Pacific/Honolulu",
      startsAt: "2026-09-03T09:45:00.000Z",
      endsAt: "2026-09-03T10:15:00.000Z",
    });
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "local-date-campaign"),
      response({ data: [] }, "local-date-insights"),
    );

    await port.readStatusAndSpend(canary, campaignId, statusAuthorization(canary));

    const insightsCall = queue.calls.find((call) => call.url.pathname.endsWith("/insights"))!;
    expect(JSON.parse(insightsCall.url.searchParams.get("time_range")!)).toEqual({
      since: "2026-09-02",
      until: "2026-09-03",
    });
  });

  it("rejects Insights rows outside the requested account-local schedule window", async () => {
    const { queue, port, canary } = setup({
      accountTimezone: "Pacific/Honolulu",
      startsAt: "2026-09-03T09:45:00.000Z",
      endsAt: "2026-09-03T10:15:00.000Z",
    });
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "out-of-range-campaign"),
      response(
        {
          data: [
            {
              account_id: canary.provider_scope.ad_account_id,
              account_currency: canary.provider_scope.account_currency,
              campaign_id: campaignId,
              spend: "1.00",
              date_start: "2026-09-04",
              date_stop: "2026-09-04",
            },
          ],
        },
        "out-of-range-insights",
      ),
    );

    await expect(
      port.readStatusAndSpend(canary, campaignId, statusAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "RESPONSE_INVALID",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
  });

  it("rejects post-activation live creative drift during an exact-tree monitor read", async () => {
    const { queue, port, canary } = setup();
    const objects = exactObjects(canary);
    const automaticResponse = queue.automaticResponse;
    queue.automaticResponse = (url, init) => {
      if (
        init?.method === "GET" &&
        url.pathname.endsWith(`/${canary.creatives[0]!.provider_creative_id}`)
      ) {
        return response(
          {
            ...creativeResponse(canary.creatives[0]!),
            link_url: "https://attacker.example/post-activation-drift",
          },
          "post-activation-creative-drift",
        );
      }
      return automaticResponse?.(url, init);
    };
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "monitor-campaign"),
      response(adSetResponse(canary, "ACTIVE", "ACTIVE"), "monitor-adset"),
      ...canary.creatives.map((_, index) =>
        response(
          adResponse(canary, "ACTIVE", "ACTIVE", index, String(Number(adId) + index)),
          `monitor-ad-${index}`,
        ),
      ),
    );

    await expect(
      port.readExactCanaryTree(canary, objects, monitorTreeAuthorization(canary, objects)),
    ).rejects.toMatchObject({
      code: "CREATIVE_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
  });

  it("rejects status monitoring after the approved ad account moves to another Meta business", async () => {
    const { queue, port, canary } = setup();
    const automaticResponse = queue.automaticResponse;
    queue.automaticResponse = (url, init) => {
      if (
        init?.method === "GET" &&
        url.pathname.endsWith(`/act_${canary.provider_scope.ad_account_id}`)
      ) {
        return response(
          {
            id: `act_${canary.provider_scope.ad_account_id}`,
            account_id: canary.provider_scope.ad_account_id,
            business: { id: "999999999" },
            currency: canary.provider_scope.account_currency,
            timezone_name: canary.provider_scope.account_timezone,
            account_status: 1,
            disable_reason: 0,
            funding_source: "123456789",
            user_tasks: ["ADVERTISE"],
          },
          "drifted-account-business",
        );
      }
      return automaticResponse?.(url, init);
    };
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "drifted-business-campaign"),
      response({ data: [] }, "drifted-business-insights"),
    );

    await expect(
      port.readStatusAndSpend(canary, campaignId, statusAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "ACCOUNT_IDENTITY_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
  });

  it("rejects incomplete paginated spend instead of accepting the first page as a total", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "partial-spend-campaign"),
      response(
        { data: [], paging: { next: "https://graph.facebook.com/next-page" } },
        "partial-spend",
      ),
    );
    await expect(
      port.readStatusAndSpend(canary, campaignId, statusAuthorization(canary)),
    ).rejects.toMatchObject({ code: "RESPONSE_INVALID", outcome: "DEFINITELY_NOT_APPLIED" });
  });

  it("rejects a write without persistent spend authority before resolving credentials", async () => {
    const { queue, credentials, port, canary } = setup();

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary, "READ_ONLY")),
    ).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(credentials.calls).toBe(0);
    expect(queue.calls).toHaveLength(0);
  });

  it("classifies a network failure during a mutation as unknown and unsafe to replay", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(new Error("network failure after request transmission"));

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "PROVIDER_UNAVAILABLE",
      outcome: "UNKNOWN",
    } satisfies Partial<MetaCanaryProviderError>);
    expect(queue.calls.filter((call) => call.init?.method === "POST")).toHaveLength(1);
  });

  it("refuses to pause a campaign whose provider identity is unrelated", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(
      response(
        { ...campaignResponse(canary, "ACTIVE"), name: "Someone else's campaign" },
        "wrong-campaign",
      ),
    );

    await expect(
      port.pauseCampaign(canary, campaignId, pauseAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "ACCOUNT_IDENTITY_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls).toHaveLength(1);
    expect(queue.calls[0]?.init?.method).toBe("GET");
  });

  it("allows an exact-account emergency pause after a safe credential rotation", async () => {
    const { queue, credentials, port, canary } = setup();
    credentials.override = { revision: canary.provider_scope.credential_revision + 1 };
    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "pause-before-rotation"),
      response({ success: true }, "pause-write-rotation"),
      response(campaignResponse(canary, "PAUSED"), "pause-after-rotation"),
    );

    const receipt = await port.pauseCampaign(canary, campaignId, pauseAuthorization(canary));

    expect(receipt.configured_status).toBe("PAUSED");
    expect(queue.calls.filter((call) => call.init?.method === "POST")).toHaveLength(1);
  });

  it("does not let a rotated credential expand approved mutation authority", async () => {
    const { queue, credentials, port, canary } = setup();
    credentials.override = { revision: canary.provider_scope.credential_revision + 1 };

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls).toHaveLength(0);
  });

  it("refuses a child activation when its exact stored hierarchy differs", async () => {
    const { queue, port, canary } = setup();
    queue.responses.push(response(adResponse(canary), "wrong-hierarchy"));

    await expect(
      port.activateAd(
        canary,
        "999001",
        "999002",
        adId,
        activateAdAuthorization(canary, adId, "999002", "999001"),
      ),
    ).rejects.toMatchObject({
      code: "CREATIVE_MISMATCH",
      outcome: "DEFINITELY_NOT_APPLIED",
    });
    expect(queue.calls).toHaveLength(1);
    expect(queue.calls[0]?.init?.method).toBe("GET");
  });

  it("fails closed when the write credential contains broader scopes", async () => {
    const { queue, credentials, port, canary } = setup();
    credentials.override = { grantedScopes: ["ads_management", "business_management"] };

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    expect(queue.calls).toHaveLength(0);
  });

  it("rejects a credential that can reach any additional ad account", async () => {
    const { queue, credentials, port, canary } = setup();
    credentials.override = {
      authorizedAdAccountIds: [canary.provider_scope.ad_account_id, "111111111"],
    };

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    expect(queue.calls).toHaveLength(0);
  });

  it("requires normal credentials through the canary end but preserves emergency stop", async () => {
    const { queue, credentials, port, canary } = setup();
    credentials.override = { expiresAt: "2026-09-04T10:00:00.000Z" };

    await expect(
      port.createPausedCampaign(canary, campaignAuthorization(canary)),
    ).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    expect(queue.calls).toHaveLength(0);

    queue.responses.push(
      response(campaignResponse(canary, "ACTIVE"), "pause-before"),
      response({ success: true }, "pause-write"),
      response(campaignResponse(canary), "pause-after"),
    );
    const receipt = await port.pauseCampaign(canary, campaignId, pauseAuthorization(canary));
    expect(receipt.effective_status).toBe("PAUSED");
  });
});
