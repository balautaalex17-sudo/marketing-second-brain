import { currentVersion, label, type ExecutionRecord, type Plan, type WorkType } from "./contracts";
import { blankPlan } from "./demo";
import { blockers, hasApproval, planReviews } from "./workflow";

export type MediaLane = "organic" | "paid";
export type ThreadStep = {
  id: string;
  title: string;
  actor: string;
  kind: "algorithm" | "agent" | "reviewer" | "connector";
  status: "checked" | "recorded" | "planned" | "blocked" | "unknown";
  summary: string;
  fields: { label: string; value: string }[];
  section: "brief" | "assets" | "review" | "run" | "results";
};
export function executionLane(record: ExecutionRecord): MediaLane {
  const plan = currentVersion(record).plan;
  return (
    plan.mediaLane ??
    (record.workType === "paid_media" || (plan.budget.lifetimeMinor ?? 0) > 0 ? "paid" : "organic")
  );
}
export const laneLabel = (lane: MediaLane) => (lane === "paid" ? "Paid media" : "Organic");
export const executionApps = [
  { id: "google", label: "Google" },
  { id: "meta", label: "Meta / Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X / Twitter" },
  { id: "website", label: "Website" },
  { id: "email", label: "Email" },
  { id: "reddit", label: "Reddit" },
  { id: "other", label: "Other apps / manual" },
] as const;
export type ExecutionApp = "all" | (typeof executionApps)[number]["id"];
export function appForChannel(channel: string): Exclude<ExecutionApp, "all"> {
  const value = channel.trim().toLowerCase();
  if (/\byoutube\b/.test(value)) return "youtube";
  if (/\b(google|pmax|search console|ga4)\b/.test(value)) return "google";
  if (/\b(instagram|ig)\b/.test(value)) return "instagram";
  if (/\b(meta|facebook)\b/.test(value)) return "meta";
  if (/\btik\s?tok\b/.test(value)) return "tiktok";
  if (/\blinkedin\b/.test(value)) return "linkedin";
  if (/^(x|twitter)(\s|$)/.test(value)) return "x";
  if (/\b(website|web|blog|seo|landing page)\b/.test(value)) return "website";
  if (/\b(e-?mail|newsletter)\b/.test(value)) return "email";
  if (/\breddit\b/.test(value)) return "reddit";
  return "other";
}
export function matchesExecutionApp(record: ExecutionRecord, app: ExecutionApp): boolean {
  return (
    app === "all" ||
    plannedApps(currentVersion(record).plan).some((channel) => appForChannel(channel) === app)
  );
}
export const appFilterQuery = (app: ExecutionApp) => (app === "all" ? "" : `&app=${app}`);
export function plannedApps(plan: Plan): string[] {
  return [
    ...new Set(
      [plan.channel, ...plan.assets.map((a) => a.channel)]
        .flatMap((channel) => channel.split(/,|\s+and\s+|\s+&\s+/i))
        .map((channel) => channel.trim())
        .filter(Boolean),
    ),
  ];
}
const field = (label: string, value: string | undefined | null) => ({
  label,
  value: value?.trim() || "Not recorded",
});
const money = (value: number | null, currency: string) =>
  value === null
    ? "Unknown"
    : new Intl.NumberFormat("en", { style: "currency", currency }).format(value / 100);

// A projection of saved records and deterministic readiness checks, never a fabricated agent log.
export function threadSteps(record: ExecutionRecord): ThreadStep[] {
  const version = currentVersion(record);
  const plan = version.plan;
  const reasons = blockers(record);
  const attempt = record.attempts.filter((a) => a.version === version.number).at(-1);
  const result = record.results.filter((r) => r.version === version.number).at(-1);
  const learnings = record.learnings.filter((l) => l.version === version.number);
  const reviews = [
    ...planReviews(record),
    "execution" as const,
    ...(executionLane(record) === "paid" ? ["budget" as const] : []),
  ];
  const steps: ThreadStep[] = [
    {
      id: "evidence",
      title: "Check evidence & prerequisites",
      actor: "Readiness rules",
      kind: "algorithm",
      status: reasons.length ? "blocked" : "checked",
      summary: reasons.length
        ? `${reasons.length} requirements need attention before this version can run.`
        : "This version passes the local readiness rules. Provider access is checked separately.",
      fields: [
        field("Evidence", label(plan.evidenceState)),
        field("Sources", plan.evidence.map((e) => `${e.title} · ${e.source}`).join("\n")),
        field("Prerequisites", plan.prerequisites),
        ...reasons.map((reason, i) => field(`Required ${i + 1}`, reason)),
      ],
      section: "brief",
    },
    {
      id: "strategy",
      title: "Plan audience, channels & approach",
      actor: "Strategy agent",
      kind: "agent",
      status: "planned",
      summary:
        "The saved brief is ready to inspect. No strategy-agent run is attached to this record.",
      fields: [
        field("Objective", plan.objective),
        field("Audience", plan.audience),
        field("Hypothesis", plan.hypothesis),
        field("Success measure", plan.primaryMetric),
        field("Work type", label(record.workType)),
      ],
      section: "brief",
    },
    {
      id: "creative",
      title: "Prepare copy & creative variants",
      actor: "Creative agent",
      kind: "agent",
      status: plan.assets.length ? "recorded" : "planned",
      summary: plan.assets.length
        ? `${plan.assets.length} supplied draft assets in version ${version.number}. Agent generation has not been recorded.`
        : "Copy, images, emails, articles or landing-page drafts can be attached to the plan. Generation is not connected.",
      fields: plan.assets.length
        ? plan.assets.map((a) =>
            field(
              a.name,
              `${label(a.format)} · ${a.channel}\n${a.copy || a.concept}\nRights: ${label(a.rights)}`,
            ),
          )
        : [field("Offer", plan.offer), field("Positioning", plan.positioning)],
      section: "assets",
    },
  ];
  if (plan.assets.some((a) => a.format === "video"))
    steps.push({
      id: "video",
      title: "Produce video, voice & captions",
      actor: "Video agent",
      kind: "agent",
      status: "blocked",
      summary:
        "The video brief is saved. Rendering, voice and captions need a connected production service; no video has been generated here.",
      fields: plan.assets
        .filter((a) => a.format === "video")
        .map((a) =>
          field(
            a.name,
            `${a.concept}\nHook: ${a.hook}\nScript: ${a.copy}\n${a.assetUrl ? "A supplied asset reference exists; it is not a generation confirmation." : "No rendered video file attached."}`,
          ),
        ),
      section: "assets",
    });
  steps.push(
    {
      id: "review",
      title: "Review claims, rights & permissions",
      actor: "Operator review",
      kind: "reviewer",
      status: reviews.every((r) => hasApproval(record, r)) ? "checked" : "blocked",
      summary:
        "Creative, plan, execution and budget approvals bind to the exact version. Open a review to inspect or decide.",
      fields: [
        ...reviews.map((r) =>
          field(
            label(r),
            hasApproval(record, r) ? `Approved for version ${version.number}` : "Approval required",
          ),
        ),
        field(
          "Asset rights",
          plan.assets.length
            ? plan.assets.map((a) => `${a.name}: ${label(a.rights)}`).join("\n")
            : "No assets attached",
        ),
      ],
      section: "review",
    },
    {
      id: "publish",
      title: "Schedule & publish to each app",
      actor: "Publishing connectors",
      kind: "connector",
      status: attempt?.confirmation === "unknown" ? "unknown" : attempt ? "recorded" : "blocked",
      summary: attempt
        ? `${attempt.simulation ? "Simulated" : "Recorded"} action: ${label(attempt.confirmation)}. This is a record-level outcome, not individual app receipts.`
        : "No publishing request has been sent. Each app needs its own connection, approval and delivery receipt.",
      fields: [
        field(
          "Schedule",
          plan.scheduleStart ? `${plan.scheduleStart} · ${plan.timezone}` : "Not scheduled",
        ),
        field("Account", plan.account),
        ...plannedApps(plan).map((app) =>
          field(app, "No per-app publishing confirmation recorded"),
        ),
        field("Action note", attempt?.note),
        field("Stop request", attempt ? label(attempt.stop) : "Not requested"),
      ],
      section: "run",
    },
    {
      id: "guardrails",
      title:
        executionLane(record) === "paid"
          ? "Check budget, pacing & stop rules"
          : "Watch quality & stop conditions",
      actor: "Guardrail rules",
      kind: "algorithm",
      status: "planned",
      summary:
        "The limits are visible below. Continuous monitoring and automatic stops need connected workers and provider confirmations.",
      fields: [
        field("Guardrails", plan.guardrails),
        field("Stop conditions", plan.stopConditions),
        ...(executionLane(record) === "paid"
          ? [
              field(
                "Proposed lifetime budget",
                money(plan.budget.lifetimeMinor, plan.scope.currency),
              ),
              field("Proposed daily limit", money(plan.budget.dailyMinor, plan.scope.currency)),
              field(
                "Reported spend",
                result
                  ? money(result.actualSpendMinor, plan.scope.currency)
                  : "Unknown; no outcome reported",
              ),
              field(
                "Provider-enforced cap",
                money(plan.budget.providerCapMinor, plan.scope.currency),
              ),
            ]
          : []),
      ],
      section: "run",
    },
    {
      id: "stats",
      title: "Collect stats & check measurement quality",
      actor: "Measurement checks",
      kind: "algorithm",
      status: result ? "recorded" : "blocked",
      summary: result
        ? `${result.source === "synthetic" ? "Synthetic" : "Operator-reported"} outcome available. Live app statistics have not been fetched.`
        : "No outcome measurements yet. Freshness, missing events and attribution must be checked before interpreting performance.",
      fields: [
        field("Observed outcome", result?.primaryOutcome),
        field("Sample / completion count", result?.sample),
        field("Measurement period", result?.period ?? plan.measurementWindow),
        field("Data quality", result ? label(result.dataQuality) : label(plan.measurementHealth)),
        field(
          "Reporting scope",
          `${plan.scope.dataset} · ${plan.scope.status}\n${plan.scope.period}\n${plan.scope.units} · ${plan.scope.currency}`,
        ),
        field("Attribution limits", result?.attributionLimitations ?? plan.scope.attribution),
        field("Reach / impressions / clicks", "Unknown; no provider statistics connected"),
        ...(executionLane(record) === "paid"
          ? [
              field(
                "CTR / CPC / CPM / CPA",
                "Unknown; no verified impression, click, cost or conversion totals",
              ),
            ]
          : [
              field("Engagement / saves / shares", "Unknown; no app engagement data"),
              field("Video watch time / completion", "Unknown; no video analytics"),
              field(
                "Email engagement / search performance",
                "Unknown; no email or search source connected",
              ),
            ]),
        field("Conversions / revenue / return on spend", "Unknown; no attributed outcome data"),
        field("Profit / customer retention", "Unknown; requires cost and customer-history data"),
        field(
          "Production cost",
          result
            ? money(result.productionCostMinor, plan.scope.currency)
            : "Unknown; no actual costs reported",
        ),
      ],
      section: "results",
    },
    {
      id: "interpret",
      title: "Interpret results & choose the next move",
      actor: "Analysis agent",
      kind: "agent",
      status: result ? "recorded" : "planned",
      summary: result
        ? `Recorded conclusion: ${label(result.conclusion)}. This interpretation came from the result record, not an analysis-agent run.`
        : "Wait for trustworthy outcomes before choosing to continue, revise, stop or repeat. A metric change alone is not a causal result.",
      fields: [
        field("Interpretation", result?.interpretation),
        field("Next action", result ? label(result.nextAction) : null),
        field("Unknown / delayed outcomes", result?.delayedOutcomes ?? plan.delayedOutcomes),
        field("Counterevidence", plan.counterevidence),
      ],
      section: "results",
    },
    {
      id: "learning",
      title: "Review learning & update Brain",
      actor: "Learning review",
      kind: "reviewer",
      status: learnings.length ? "recorded" : "planned",
      summary: learnings.length
        ? `${learnings.length} linked learning candidate(s). A candidate is not validated or global knowledge.`
        : "A reviewed result can become a linked, business-specific candidate. It never becomes validated learning automatically.",
      fields: learnings.length
        ? learnings.map((l) => field(label(l.promotionState), l.statement))
        : [
            field("Source decision", plan.decisionId),
            field("Learning status", "No candidate created"),
          ],
      section: "results",
    },
  );
  return steps;
}

export const threadTemplates = [
  "custom",
  "video",
  "campaign",
  "stats",
  "research",
  "content",
] as const;
export type ThreadTemplate = (typeof threadTemplates)[number];
export function threadCommand(
  lane: MediaLane,
  template: ThreadTemplate,
  prompt: string,
  mode: ExecutionRecord["mode"],
): { type: "create"; workType: WorkType; plan: Plan } {
  const plan = {
    ...blankPlan(mode),
    mediaLane: lane,
    title: prompt.trim().slice(0, 100),
    objective: prompt.trim(),
  };
  const workType: WorkType =
    template === "stats"
      ? "monitoring"
      : template === "research"
        ? "research_study"
        : template === "video" || template === "content"
          ? "creative_production"
          : lane === "paid"
            ? "paid_media"
            : "campaign";
  plan.methodology = template === "research" ? "qualitative" : "exploratory";
  plan.channel =
    lane === "paid"
      ? "Meta Ads, Google Ads"
      : template === "video"
        ? "Instagram Reels, TikTok, YouTube Shorts"
        : "Website, email";
  if (template === "video" || template === "content")
    plan.assets = [
      {
        id: "draft-1",
        name: template === "video" ? "Short-form video brief" : "Content draft",
        format: template === "video" ? "video" : "copy",
        channel: plan.channel,
        hook: "To be written after evidence review",
        concept: prompt.trim(),
        copy: "Script and captions have not been generated.",
        angle: "",
        claim: "",
        offer: "",
        cta: "",
        audience: "",
        assetUrl: "",
        destinationVersion: "",
        rights: "unknown",
      },
    ];
  return { type: "create", workType, plan };
}
