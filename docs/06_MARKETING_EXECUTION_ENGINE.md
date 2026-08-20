# Marketing Execution Engine

## Purpose

The execution engine converts approved, measurable strategy into traceable channel actions and creative variants. Its output is not content volume; it is controlled learning and improved business outcomes.

## Organic channels

- TikTok;
- Instagram Reels;
- YouTube Shorts;
- carousels;
- long-form video;
- Reddit;
- communities;
- LinkedIn;
- X;
- SEO;
- GEO;
- blogs;
- creator partnerships;
- email;
- referral and lifecycle campaigns.

## Paid channels

- Meta Ads;
- Google Search;
- Google Performance Max;
- TikTok Ads;
- YouTube Ads;
- retargeting;
- creator sponsorships;
- paid content amplification.

Channel breadth is a long-term direction. The first closed loop should use one paid and one organic integration selected for the launch category, measurement quality, permissions, and learning speed.

## Execution lifecycle

```text
approved experiment
→ validated channel and creative contract
→ asset generation and policy review
→ human preview when required
→ scheduled or limited launch
→ delivery, cost, and event ingestion
→ guardrail monitoring
→ stop, continue, or scale decision
→ causal review and memory update
```

Each step records tenant, experiment, variant, prompt, model, policy, asset, integration, approval, and deployment versions.

## Creative engine

Use three video-generation modes:

1. **Code-generated motion graphics through Remotion:** repeatable layouts, typography, charts, UI sequences, and brand-safe variants.
2. **Asset composition:** screenshots, product footage, images, voice, captions, and interface recordings assembled into structured templates.
3. **Generative video:** premium scenes used only where they add substantial value and pass quality, rights, and cost checks.

The creative engine should produce:

- UGC-style videos;
- product demos;
- motion graphics;
- educational videos;
- ad variants;
- static advertisements;
- carousels;
- landing pages;
- emails;
- articles;
- creator briefs.

## Structured creative variables

Every creative should be stored as variables rather than only a final file. Example:

```json
{
  "audience": "exam candidates",
  "problem": "unclear study plan",
  "hook_type": "problem_first",
  "format": "motion_graphics",
  "duration_seconds": 14,
  "offer": "free diagnostic",
  "cta": "take_the_test"
}
```

Production records should also include brand version, script, proof, claim classification, visual template, source assets, aspect ratio, language, caption style, audio rights, generator and model version, render cost, reviewer, and approval state.

Structured variables make experiments interpretable. If a winner differs in hook, audience, format, offer, and CTA simultaneously, the outcome supports the package but cannot prove which individual variable caused the difference.

## Campaign and budget reasoning

Before launch, calculate:

- objective and primary outcome;
- maximum approved spend and daily cap;
- expected learning value;
- break-even CAC or equivalent economic limit;
- audience and placement constraints;
- control and treatment allocation;
- minimum and maximum run conditions;
- scale, pause, and emergency-stop rules.

Budget changes above the tenant’s approval threshold require human approval. Automatic scaling must have a bounded step size, stable downstream measurements, a cooling period, and rollback behavior.

## Channel adapters

Each integration should expose a typed, narrow adapter for:

- capability discovery;
- draft creation;
- preview;
- approval;
- publish or launch;
- pause and rollback;
- cost and delivery ingestion;
- status reconciliation;
- error and rate-limit handling.

Provider-specific data maps to canonical internal contracts so the Growth Orchestrator does not depend directly on each external API.

## Quality and policy controls

- Verify product claims and evidence before publication.
- Route regulated, sensitive, comparative, or reputationally risky claims to human review.
- Respect platform policies, brand constraints, consent, licenses, and creator rights.
- Prevent duplicate, conflicting, or accidental cross-channel launches.
- Detect broken tracking before increasing spend.
- Retain previews, approvals, final assets, and delivery receipts for audit.

## Outcome standard

The engine must optimize business results, not simply content volume. A creative variant is useful when it improves a declared objective or produces decision-quality evidence within acceptable cost and risk. Views and engagement are secondary unless they are the customer’s actual objective and do not conflict with downstream quality.

