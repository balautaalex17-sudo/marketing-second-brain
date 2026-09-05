import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import { CanaryControlError, assertCurrentCanaryApproval, type CanaryApproval } from "./approval";
import { verifyPaidAdsCanaryPackage, type PaidAdsCanaryPackage } from "./contracts";

export interface MetaCanaryScope {
  readonly package: PaidAdsCanaryPackage;
  readonly approval: CanaryApproval;
}

/** Every provider receipt carries the complete lineage needed to audit a write. */
export interface MetaProviderResource {
  readonly kind: "CAMPAIGN" | "AD_SET" | "AD";
  readonly provider_id: string;
  readonly account_id: string;
  readonly business_id: string;
  readonly tenant_id: string;
  readonly connection_id: string;
  readonly canary_id: string;
  readonly package_hash: string;
  readonly approval_id: string;
  readonly operation:
    "CREATE_PAUSED_CAMPAIGN" | "CREATE_PAUSED_AD_SET" | "CREATE_PAUSED_AD" | "PAUSE_CAMPAIGN";
  readonly idempotency_key: string;
  readonly request_hash: string;
  readonly name: string;
  readonly status: "PAUSED";
  readonly payload_hash: string;
  readonly resource_ids: Readonly<{
    campaign_id?: string;
    ad_set_id?: string;
    ad_id?: string;
  }>;
}

export interface MetaPreflightResult {
  readonly provider: "META";
  readonly account_id: string;
  readonly business_id: string;
  readonly tenant_id: string;
  readonly connection_id: string;
  readonly canary_id: string;
  readonly package_hash: string;
  readonly approval_id: string;
  readonly operation: "PREFLIGHT_EXACT_SCOPE";
  readonly idempotency_key: string;
  readonly request_hash: string;
  readonly capability: "PAUSED_TREE_CREATION_ONLY";
}

export interface MetaCanaryTreeReceipt {
  readonly provider: "META";
  readonly account_id: string;
  readonly business_id: string;
  readonly tenant_id: string;
  readonly connection_id: string;
  readonly canary_id: string;
  readonly package_hash: string;
  readonly approval_id: string;
  readonly operation: "READ_CANARY_TREE";
  readonly idempotency_key: string;
  readonly request_hash: string;
  readonly resource_ids: Readonly<{
    campaign_ids: readonly string[];
    ad_set_ids: readonly string[];
    ad_ids: readonly string[];
  }>;
  readonly resources: readonly MetaProviderResource[];
}

export interface MetaCanaryProvider {
  preflight(
    scope: MetaCanaryScope,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaPreflightResult>;
  createPausedCampaign(
    scope: MetaCanaryScope,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource>;
  createPausedAdSet(
    scope: MetaCanaryScope,
    campaignId: string,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource>;
  createPausedAd(
    scope: MetaCanaryScope,
    adSetId: string,
    creativeVariantId: string,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource>;
  readCanaryTree(scope: MetaCanaryScope, idempotencyKey: string): Promise<MetaCanaryTreeReceipt>;
  pauseCampaign(
    scope: MetaCanaryScope,
    campaignId: string,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource>;
}

function providerError(message: string): never {
  throw new CanaryControlError("STALE_DECISION_CONTEXT", message);
}

function assertScope(scope: MetaCanaryScope, now: string): void {
  if (!verifyPaidAdsCanaryPackage(scope.package))
    providerError("The provider scope package is invalid.");
  assertCurrentCanaryApproval(scope.package, scope.approval, now);
  if (scope.package.provider_scope.platform !== "META")
    providerError("Only Meta is supported by this provider.");
}

function resourceId(kind: string, packageHash: string, suffix: string): string {
  const digest = sha256PostgresJsonb({ kind, packageHash, suffix });
  return `${kind.toLowerCase()}_${digest.slice(0, 18)}`;
}

function requestHash(scope: MetaCanaryScope, operation: string, input: unknown): string {
  return sha256PostgresJsonb({
    tenant_id: scope.package.tenant_id,
    business_id: scope.package.business_id,
    connection_id: scope.package.provider_scope.connection_id,
    account_id: scope.package.provider_scope.ad_account_id,
    canary_id: scope.package.canary_id,
    package_hash: scope.package.package_hash,
    approval_id: scope.approval.approval_id,
    operation,
    input,
  });
}

/**
 * Deterministic fake provider used by the zero-money rehearsal. It implements
 * only typed, paused-resource operations; there is deliberately no generic
 * mutation or activation method.
 */
export class FakeMetaCanaryProvider implements MetaCanaryProvider {
  private readonly resources = new Map<string, MetaProviderResource>();
  private readonly idempotency = new Map<string, MetaProviderResource | MetaPreflightResult>();

  async preflight(
    scope: MetaCanaryScope,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaPreflightResult> {
    assertScope(scope, now);
    const operation = "PREFLIGHT_EXACT_SCOPE" as const;
    const request = requestHash(scope, operation, { idempotencyKey });
    const existing = this.idempotency.get(
      `${scope.package.canary_id}:${operation}:${idempotencyKey}`,
    );
    if (existing && "capability" in existing) return existing;
    const receipt = Object.freeze({
      provider: "META" as const,
      account_id: scope.package.provider_scope.ad_account_id,
      business_id: scope.package.provider_scope.meta_business_id,
      tenant_id: scope.package.tenant_id,
      connection_id: scope.package.provider_scope.connection_id,
      canary_id: scope.package.canary_id,
      package_hash: scope.package.package_hash,
      approval_id: scope.approval.approval_id,
      operation,
      idempotency_key: idempotencyKey,
      request_hash: request,
      capability: "PAUSED_TREE_CREATION_ONLY" as const,
    });
    this.idempotency.set(`${scope.package.canary_id}:${operation}:${idempotencyKey}`, receipt);
    return receipt;
  }

  async createPausedCampaign(
    scope: MetaCanaryScope,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource> {
    assertScope(scope, now);
    const operation = "CREATE_PAUSED_CAMPAIGN" as const;
    const payload = scope.package.campaign;
    const payloadHash = sha256PostgresJsonb(payload);
    const key = `${scope.package.canary_id}:${operation}:${idempotencyKey}`;
    const existing = this.idempotency.get(key);
    if (existing && "kind" in existing) {
      if (existing.payload_hash !== payloadHash)
        providerError("Campaign idempotency payload drifted.");
      return existing;
    }
    const prior = [...this.resources.values()].find(
      (resource) => resource.kind === "CAMPAIGN" && resource.canary_id === scope.package.canary_id,
    );
    if (prior) {
      if (prior.payload_hash !== payloadHash)
        providerError("A canary cannot create a second campaign payload.");
      this.idempotency.set(key, prior);
      return prior;
    }
    const providerId = resourceId("campaign", scope.package.package_hash, "root");
    const resource: MetaProviderResource = Object.freeze({
      kind: "CAMPAIGN",
      provider_id: providerId,
      account_id: scope.package.provider_scope.ad_account_id,
      business_id: scope.package.provider_scope.meta_business_id,
      tenant_id: scope.package.tenant_id,
      connection_id: scope.package.provider_scope.connection_id,
      canary_id: scope.package.canary_id,
      package_hash: scope.package.package_hash,
      approval_id: scope.approval.approval_id,
      operation,
      idempotency_key: idempotencyKey,
      request_hash: requestHash(scope, operation, { campaign: payload, idempotencyKey }),
      name: payload.name,
      status: "PAUSED",
      payload_hash: payloadHash,
      resource_ids: Object.freeze({ campaign_id: providerId }),
    });
    this.resources.set(providerId, resource);
    this.idempotency.set(key, resource);
    return resource;
  }

  async createPausedAdSet(
    scope: MetaCanaryScope,
    campaignId: string,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource> {
    assertScope(scope, now);
    const campaign = this.resources.get(campaignId);
    if (
      !campaign ||
      campaign.kind !== "CAMPAIGN" ||
      campaign.canary_id !== scope.package.canary_id
    ) {
      providerError("Ad-set creation requires the exact canary campaign.");
    }
    const operation = "CREATE_PAUSED_AD_SET" as const;
    const payloadHash = sha256PostgresJsonb({ campaignId, ad_set: scope.package.ad_set });
    const key = `${scope.package.canary_id}:${operation}:${idempotencyKey}`;
    const existing = this.idempotency.get(key);
    if (existing && "kind" in existing) {
      if (existing.payload_hash !== payloadHash)
        providerError("Ad-set idempotency payload drifted.");
      return existing;
    }
    const providerId = resourceId("adset", scope.package.package_hash, campaignId);
    const resource: MetaProviderResource = Object.freeze({
      kind: "AD_SET",
      provider_id: providerId,
      account_id: scope.package.provider_scope.ad_account_id,
      business_id: scope.package.provider_scope.meta_business_id,
      tenant_id: scope.package.tenant_id,
      connection_id: scope.package.provider_scope.connection_id,
      canary_id: scope.package.canary_id,
      package_hash: scope.package.package_hash,
      approval_id: scope.approval.approval_id,
      operation,
      idempotency_key: idempotencyKey,
      request_hash: requestHash(scope, operation, {
        campaignId,
        adSet: scope.package.ad_set,
        idempotencyKey,
      }),
      name: scope.package.ad_set.name,
      status: "PAUSED",
      payload_hash: payloadHash,
      resource_ids: Object.freeze({ campaign_id: campaignId, ad_set_id: providerId }),
    });
    this.resources.set(providerId, resource);
    this.idempotency.set(key, resource);
    return resource;
  }

  async createPausedAd(
    scope: MetaCanaryScope,
    adSetId: string,
    creativeVariantId: string,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource> {
    assertScope(scope, now);
    const adSet = this.resources.get(adSetId);
    const creative = scope.package.creatives.find((item) => item.variant_id === creativeVariantId);
    if (
      !adSet ||
      adSet.kind !== "AD_SET" ||
      adSet.canary_id !== scope.package.canary_id ||
      !creative
    ) {
      providerError("Ad creation requires an approved creative and exact canary ad set.");
    }
    const operation = "CREATE_PAUSED_AD" as const;
    const payloadHash = sha256PostgresJsonb({ adSetId, creative });
    const key = `${scope.package.canary_id}:${operation}:${idempotencyKey}`;
    const existing = this.idempotency.get(key);
    if (existing && "kind" in existing) {
      if (existing.payload_hash !== payloadHash) providerError("Ad idempotency payload drifted.");
      return existing;
    }
    const providerId = resourceId("ad", scope.package.package_hash, creativeVariantId);
    const resource: MetaProviderResource = Object.freeze({
      kind: "AD",
      provider_id: providerId,
      account_id: scope.package.provider_scope.ad_account_id,
      business_id: scope.package.provider_scope.meta_business_id,
      tenant_id: scope.package.tenant_id,
      connection_id: scope.package.provider_scope.connection_id,
      canary_id: scope.package.canary_id,
      package_hash: scope.package.package_hash,
      approval_id: scope.approval.approval_id,
      operation,
      idempotency_key: idempotencyKey,
      request_hash: requestHash(scope, operation, { adSetId, creative, idempotencyKey }),
      name: creative.ad_name,
      status: "PAUSED",
      payload_hash: payloadHash,
      resource_ids: Object.freeze({ ad_set_id: adSetId, ad_id: providerId }),
    });
    this.resources.set(providerId, resource);
    this.idempotency.set(key, resource);
    return resource;
  }

  async readCanaryTree(
    scope: MetaCanaryScope,
    idempotencyKey: string,
  ): Promise<MetaCanaryTreeReceipt> {
    if (!verifyPaidAdsCanaryPackage(scope.package))
      providerError("The provider scope package is invalid.");
    const resources = [...this.resources.values()].filter(
      (resource) =>
        resource.canary_id === scope.package.canary_id &&
        resource.package_hash === scope.package.package_hash,
    );
    const operation = "READ_CANARY_TREE" as const;
    return Object.freeze({
      provider: "META" as const,
      account_id: scope.package.provider_scope.ad_account_id,
      business_id: scope.package.provider_scope.meta_business_id,
      tenant_id: scope.package.tenant_id,
      connection_id: scope.package.provider_scope.connection_id,
      canary_id: scope.package.canary_id,
      package_hash: scope.package.package_hash,
      approval_id: scope.approval.approval_id,
      operation,
      idempotency_key: idempotencyKey,
      request_hash: requestHash(scope, operation, { idempotencyKey }),
      resource_ids: Object.freeze({
        campaign_ids: Object.freeze(
          resources.filter((item) => item.kind === "CAMPAIGN").map((item) => item.provider_id),
        ),
        ad_set_ids: Object.freeze(
          resources.filter((item) => item.kind === "AD_SET").map((item) => item.provider_id),
        ),
        ad_ids: Object.freeze(
          resources.filter((item) => item.kind === "AD").map((item) => item.provider_id),
        ),
      }),
      resources: Object.freeze(resources),
    });
  }

  async pauseCampaign(
    scope: MetaCanaryScope,
    campaignId: string,
    idempotencyKey: string,
    now: string,
  ): Promise<MetaProviderResource> {
    assertScope(scope, now);
    const campaign = this.resources.get(campaignId);
    if (
      !campaign ||
      campaign.kind !== "CAMPAIGN" ||
      campaign.package_hash !== scope.package.package_hash
    ) {
      providerError("Pause is limited to the exact approved canary campaign.");
    }
    const operation = "PAUSE_CAMPAIGN" as const;
    const key = `${scope.package.canary_id}:${operation}:${idempotencyKey}`;
    const existing = this.idempotency.get(key);
    if (existing && "kind" in existing) return existing;
    const receipt: MetaProviderResource = Object.freeze({
      ...campaign,
      operation,
      idempotency_key: idempotencyKey,
      request_hash: requestHash(scope, operation, { campaignId, idempotencyKey }),
      resource_ids: Object.freeze({ campaign_id: campaignId }),
    });
    this.resources.set(campaignId, receipt);
    this.idempotency.set(key, receipt);
    return receipt;
  }
}
