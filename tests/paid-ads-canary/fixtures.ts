import {
  canaryTokenFor,
  metaAccountBindingHash,
  paidAdsCanaryCreativeReviewHash,
  type PaidAdsCanaryPackageInput,
} from "@/lib/paid-ads-canary/v0";

const ids = [
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000002",
  "10000000-0000-4000-8000-000000000003",
  "10000000-0000-4000-8000-000000000004",
] as const;

export const canaryFixtureIds = Object.freeze({
  canary: "00000000-0000-4000-8000-000000000001",
  tenant: "00000000-0000-4000-8000-000000000002",
  business: "00000000-0000-4000-8000-000000000003",
  experiment: "00000000-0000-4000-8000-000000000004",
  proposer: "00000000-0000-4000-8000-000000000005",
  connection: "00000000-0000-4000-8000-000000000006",
  measurementSnapshot: "00000000-0000-4000-8000-000000000007",
  alertOwner: "00000000-0000-4000-8000-000000000008",
});

function hash(character: string): string {
  return character.repeat(64);
}

export function paidAdsCanaryFixture(creativeCount: number = 2): PaidAdsCanaryPackageInput {
  const token = canaryTokenFor(canaryFixtureIds.canary);
  const providerScope = {
    platform: "META" as const,
    connection_id: canaryFixtureIds.connection,
    meta_business_id: "123456789",
    ad_account_id: "987654321",
    account_currency: "RON",
    currency_minor_unit: 2 as const,
    account_timezone: "Europe/Bucharest",
    api_version: "v26.0" as const,
    credential_revision: 1,
    capability_evidence_hash: hash("3"),
    capability_checked_at: "2026-09-03T09:00:00.000Z",
  };
  return {
    schema_version: "paid-ads-canary.v0.1",
    policy_version: "paid-ads-canary-policy.v0.1",
    canary_id: canaryFixtureIds.canary,
    canary_token: token,
    tenant_id: canaryFixtureIds.tenant,
    business_id: canaryFixtureIds.business,
    ledger_experiment_id: canaryFixtureIds.experiment,
    proposed_by: canaryFixtureIds.proposer,
    proposed_at: "2026-09-03T09:30:00.000Z",
    evidence_pins: {
      ledger_definition_hash: hash("a"),
      decision_evidence_bundle_hash: hash("b"),
      product_context_hash: hash("c"),
      product_memory_snapshot_hash: hash("d"),
      professional_release_hash: hash("e"),
      route_plan_hash: hash("f"),
      measurement_snapshot_id: canaryFixtureIds.measurementSnapshot,
      measurement_snapshot_hash: hash("1"),
      diagnosis_hash: hash("2"),
      planner_proposal_hash: hash("9"),
      quality_assessment_ids: ["00000000-0000-4000-8000-000000000009"],
      measurement_fresh_until: "2026-09-03T10:30:00.000Z",
      experiment_analysis_eligible: true,
      growth_diagnosis_eligible: true,
      attribution_is_incrementality: false,
    },
    provider_scope: {
      ...providerScope,
      account_binding_hash: metaAccountBindingHash({
        tenant_id: canaryFixtureIds.tenant,
        business_id: canaryFixtureIds.business,
        ...providerScope,
      }),
    },
    campaign: {
      name: `Traffic experiment ${token}`,
      tracking_code: "traffic-canary-001",
      objective: "OUTCOME_TRAFFIC",
      buying_type: "AUCTION",
      initial_status: "PAUSED",
      special_ad_categories: [],
    },
    ad_set: {
      name: `Romania landing-page views ${token}`,
      billing_event: "IMPRESSIONS",
      optimization_goal: "LANDING_PAGE_VIEWS",
      destination_type: "WEBSITE",
      initial_status: "PAUSED",
      targeting: {
        countries: ["RO"],
        age_min: 18,
        age_max: 55,
        gender: "ALL",
        publisher_platforms: ["FACEBOOK", "INSTAGRAM"],
        placements: ["FEED", "STORIES"],
        advantage_audience: false,
        automatic_placements: false,
        custom_audiences: false,
        detailed_targeting: false,
      },
    },
    creatives: Array.from({ length: creativeCount }, (_, index) => {
      const variantId = `variant-${String.fromCharCode(97 + index)}`;
      const creative = {
        variant_id: variantId,
        provider_creative_id: String(7000 + index),
        provider_creative_hash: hash(String(index + 4)),
        ad_name: `${variantId} ${token}`,
        destination_url:
          `https://example.com/canary?utm_source=meta&utm_medium=paid_social` +
          `&utm_campaign=traffic-canary-001&utm_content=${variantId}`,
        creative_review_id: ids[index] ?? ids[0],
        rights_review_id: `20000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
        policy_review_id: `30000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
        reviewed_at: "2026-09-02T10:00:00.000Z",
        review_expires_at: "2026-09-06T10:00:00.000Z",
      };
      return {
        ...creative,
        creative_review_hash: paidAdsCanaryCreativeReviewHash({
          tenant_id: canaryFixtureIds.tenant,
          business_id: canaryFixtureIds.business,
          ...creative,
        }),
      };
    }),
    budget: {
      mode: "LIFETIME_FIXED",
      total_cap_minor: "10000",
      daily_cap_minor: "10000",
      hard_stop_minor: "9500",
      automatic_scaling: false,
      campaign_budget_optimization: false,
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
    },
    schedule: {
      starts_at: "2026-09-03T10:00:00.000Z",
      ends_at: "2026-09-05T10:00:00.000Z",
    },
    monitoring: {
      poll_interval_minutes: 5,
      maximum_heartbeat_age_minutes: 10,
      maximum_consecutive_provider_failures: 1,
      measurement_health_required: true,
      durable_alerting_required: true,
      alert_owner_user_id: canaryFixtureIds.alertOwner,
    },
    stop_policy: {
      budget_cap: true,
      tracking_failure: true,
      approval_revoked_or_expired: true,
      credential_invalid: true,
      provider_identity_drift: true,
      schedule_expired: true,
      manual_kill_switch: true,
      guardrail_harm: true,
      rollback_mode: "PAUSE_EXACT_CAMPAIGN_ONLY",
      deletion_authorized: false,
    },
    authority: {
      human_approval_required: true,
      provider_creation_before_approval: false,
      publish_before_approval: false,
      budget_updates_authorized: false,
      automatic_scaling_authorized: false,
      unrelated_campaign_changes_authorized: false,
      global_lesson_promotion_authorized: false,
    },
  };
}
