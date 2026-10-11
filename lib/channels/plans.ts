import { blankPlan } from "@/lib/execution/demo";
import { planSchema, type Plan } from "@/lib/execution/contracts";
import { platformGuidesCheckedAt, recipesFor, type ChannelPortal, type RecipeId } from "./catalog";
import type { ChannelSetup } from "./contracts";

export function setupDecisionId(channelId: string) {
  return `channel-setup:${channelId}`;
}
export function workflowDecisionId(channelId: string, recipeId: string) {
  return `channel-workflow:${channelId}:${recipeId}`;
}

type BusinessContext = { name: string; website_url: string | null };
export function channelSetupPlan(
  business: BusinessContext,
  channel: ChannelPortal,
  account: string,
  setup: ChannelSetup,
  previous?: Plan,
): Plan {
  return planSchema.parse({
    ...(previous ?? blankPlan("authenticated")),
    channelSetup: setup,
    title: `${channel.name}: account and tools setup`,
    objective: `Prepare ${channel.name} for ${business.name} and record outstanding access requirements.`,
    rationale:
      "Owner-requested channel preparation. Setup progress is operator reported and is not proof of provider access.",
    channel: channel.name,
    mediaLane: channel.lane,
    account,
    destination: business.website_url ?? "",
    decisionId: setupDecisionId(channel.id),
    primaryMetric:
      "Account identity, content or measurement preparation, app setup and access requirements reviewed",
    guardrails:
      "No passwords, API keys, student information, public posting, messages, paid AI or ad spending. Checklist completion does not connect an account.",
    prerequisites: channel.connectionRequirement,
    prerequisitesResolved: false,
    evidenceState: "unknown",
    measurementHealth: "unknown",
    unknowns:
      "Account ownership, platform authorization, live connector configuration and platform access approval are not verified by this checklist.",
    stopConditions:
      "Stop on missing account permission, an unreviewed claim, missing rights or any spending request.",
    evidence: [
      {
        id: `platform-guide:${channel.id}`,
        title: channel.source.title,
        source: channel.source.url,
        detail:
          "Official setup reference. This is platform documentation, not evidence that this business has connected an account.",
        recordedAt: platformGuidesCheckedAt,
      },
    ],
    scope: {
      ...blankPlan("authenticated").scope,
      currency: "XXX",
      dataset: `${business.name} channel setup`,
      units: "Operator-reported setup checks",
      limitations: "No verified connection, performance, revenue or publishing result.",
    },
    budget: blankPlan("authenticated").budget,
  });
}

export function channelWorkflowPlan(
  business: BusinessContext,
  channel: ChannelPortal,
  recipeId: RecipeId,
  setupPlan?: Plan,
): Plan {
  const recipe = recipesFor(channel).find((candidate) => candidate.id === recipeId);
  if (!recipe) throw new Error("This workflow is not available for this channel.");
  const isMeasurement = recipeId === "measurement";
  const isCampaign = recipeId === "campaign";
  const objective = isMeasurement
    ? "Define a trustworthy first observation from this account, with its source and measurement period."
    : isCampaign
      ? "Prepare one reviewable campaign concept tied to a verified offer and real conversion."
      : "Prepare one useful piece of content that demonstrates a verified product feature.";
  return planSchema.parse({
    ...blankPlan("authenticated"),
    title: `${channel.name}: ${isMeasurement ? "first results check" : isCampaign ? "first campaign preparation" : "first content preparation"}`,
    objective: `${business.name}: ${objective}`,
    rationale:
      "Owner-requested preparation workflow. The channel's suitability and performance remain hypotheses until tested.",
    channel: channel.name,
    mediaLane: channel.lane,
    account: setupPlan?.account ?? "",
    destination: business.website_url ?? "",
    decisionId: workflowDecisionId(channel.id, recipeId),
    primaryMetric: isMeasurement
      ? "A source-linked observation with period, sample and limitations"
      : "One complete draft reviewed for claim accuracy, rights, destination and account readiness",
    prerequisites: [
      recipe.detail,
      "Verify the business evidence before choosing a feature or offer.",
      channel.connectionRequirement,
    ].join("\n"),
    guardrails:
      "Preparation only. No posting, messages, ad launch, paid generation or spending. No invented testimonials, learning outcomes, account access or metrics. Use no student data.",
    stopConditions:
      "Stop if the claim lacks evidence, rights are missing, the account is unverified, or any paid/external action is requested without its own approval.",
    unknowns:
      "Channel effectiveness, audience response, permissions, baseline and conversion quality remain unverified.",
    tracking: isMeasurement
      ? "Record the official export URL or file reference, account identity, metric definition, time zone and date range. Keep reach, engagement, signups and paid revenue separate."
      : "Before publishing, record the reviewed asset, destination and intended metric. Only attach actual platform results after a verified publication.",
    assignment: isMeasurement
      ? "Use an operator-provided export or an authorized read-only connector; neither is connected by this draft."
      : isCampaign
        ? "Prepare audience or keywords, exclusions, conversion, claims, creative brief and a proposed stopping rule. The advertising cap stays at zero."
        : "Choose one verified product feature. Draft a hook, demonstration, caption and CTA. Use the fixed creative stack: SVG, Remotion and approved OpenAI Images only when a separate budget is authorized.",
    evidence: setupPlan
      ? [
          {
            id: `setup:${channel.id}`,
            title: "Saved channel preparation",
            source: `channel-setup:${channel.id}`,
            detail: "Operator-reported setup only; no provider authorization is inferred.",
            recordedAt: "",
          },
        ]
      : [],
    scope: {
      ...blankPlan("authenticated").scope,
      currency: "XXX",
      dataset: `${business.name} ${channel.name} preparation`,
      units: "Reviewed preparation outputs",
      limitations: "A draft is not an automation run, publication, campaign or measured outcome.",
    },
  });
}
