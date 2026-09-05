import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import type { PaidAdsCanaryPackage } from "./contracts";

type CanaryCreative = PaidAdsCanaryPackage["creatives"][number];

const facebookPosition = Object.freeze({
  FEED: "feed",
  STORIES: "story",
  REELS: "facebook_reels",
} as const);

const instagramPosition = Object.freeze({
  FEED: "stream",
  STORIES: "story",
  REELS: "reels",
} as const);

export function metaCanaryCampaignImmutableHash(canary: PaidAdsCanaryPackage): string {
  return sha256PostgresJsonb({
    canary_token: canary.canary_token,
    name: canary.campaign.name,
    objective: canary.campaign.objective,
    buying_type: canary.campaign.buying_type,
    special_ad_categories: canary.campaign.special_ad_categories,
  });
}

export function metaCanaryAdSetImmutableHash(
  canary: PaidAdsCanaryPackage,
  campaignId: string,
): string {
  return sha256PostgresJsonb({
    canary_token: canary.canary_token,
    campaign_id: campaignId,
    name: canary.ad_set.name,
    billing_event: canary.ad_set.billing_event,
    optimization_goal: canary.ad_set.optimization_goal,
    destination_type: canary.ad_set.destination_type,
    targeting: canary.ad_set.targeting,
    lifetime_budget_minor: canary.budget.total_cap_minor,
    starts_at: canary.schedule.starts_at,
    ends_at: canary.schedule.ends_at,
  });
}

export function metaCanaryAdImmutableHash(
  canary: PaidAdsCanaryPackage,
  adSetId: string,
  creative: CanaryCreative,
): string {
  return sha256PostgresJsonb({
    canary_token: canary.canary_token,
    ad_set_id: adSetId,
    name: creative.ad_name,
    provider_creative_id: creative.provider_creative_id,
    provider_creative_hash: creative.provider_creative_hash,
    destination_url: creative.destination_url,
  });
}

export function metaCanaryCampaignPayloadHash(canary: PaidAdsCanaryPackage): string {
  return sha256PostgresJsonb(canary.campaign);
}

export function buildMetaCanaryTargeting(canary: PaidAdsCanaryPackage) {
  const targeting = canary.ad_set.targeting;
  const payload: Record<string, unknown> = {
    geo_locations: { countries: targeting.countries },
    age_min: targeting.age_min,
    age_max: targeting.age_max,
    genders: targeting.gender === "MEN" ? [1] : targeting.gender === "WOMEN" ? [2] : [1, 2],
    publisher_platforms: targeting.publisher_platforms.map((platform) => platform.toLowerCase()),
    targeting_automation: { advantage_audience: 0 },
  };
  if (targeting.publisher_platforms.includes("FACEBOOK")) {
    payload.facebook_positions = targeting.placements.map(
      (placement) => facebookPosition[placement],
    );
  }
  if (targeting.publisher_platforms.includes("INSTAGRAM")) {
    payload.instagram_positions = targeting.placements.map(
      (placement) => instagramPosition[placement],
    );
  }
  return Object.freeze(payload);
}

export function buildMetaCanaryCampaignCreatePayload(canary: PaidAdsCanaryPackage) {
  return Object.freeze({
    name: canary.campaign.name,
    objective: canary.campaign.objective,
    buying_type: canary.campaign.buying_type,
    special_ad_categories: canary.campaign.special_ad_categories,
    status: "PAUSED" as const,
  });
}

export function buildMetaCanaryAdSetCreatePayload(
  canary: PaidAdsCanaryPackage,
  campaignId: string,
) {
  return Object.freeze({
    name: canary.ad_set.name,
    campaign_id: campaignId,
    billing_event: canary.ad_set.billing_event,
    optimization_goal: canary.ad_set.optimization_goal,
    destination_type: canary.ad_set.destination_type,
    lifetime_budget: canary.budget.total_cap_minor,
    bid_strategy: canary.budget.bid_strategy,
    start_time: canary.schedule.starts_at,
    end_time: canary.schedule.ends_at,
    targeting: buildMetaCanaryTargeting(canary),
    is_dynamic_creative: false,
    status: "PAUSED" as const,
  });
}

export function buildMetaCanaryAdCreatePayload(creative: CanaryCreative, adSetId: string) {
  return Object.freeze({
    name: creative.ad_name,
    adset_id: adSetId,
    creative: { creative_id: creative.provider_creative_id },
    status: "PAUSED" as const,
  });
}
