export const hookDefinitions = [
  [
    "PAIN_PROBLEM",
    "Opens with a recognizable problem or friction.",
    ["Audience recognizes the problem."],
    ["Can exaggerate pain or miss low-awareness audiences."],
  ],
  [
    "ASPIRATION",
    "Opens with a desired identity, state, or outcome.",
    ["The desired state is relevant to the audience."],
    ["Can feel generic when the path or proof is unclear."],
  ],
  [
    "CONTRARIAN",
    "Challenges a familiar assumption or category convention.",
    ["The audience knows the convention being challenged."],
    ["Can become empty provocation or reduce trust."],
  ],
  [
    "QUESTION",
    "Uses a direct question to frame relevance or curiosity.",
    ["The question maps to a real audience concern."],
    ["A broad question may be easy to ignore."],
  ],
  [
    "DEMONSTRATION",
    "Shows the product, workflow, or result immediately.",
    ["The value is visually legible."],
    ["Complex products may need context before the demo."],
  ],
  [
    "BEFORE_AFTER",
    "Contrasts an earlier and later state.",
    ["The comparison is truthful and comparable."],
    ["Can imply causality or unrealistic transformation."],
  ],
  [
    "TESTIMONIAL",
    "Begins with a customer or user account.",
    ["The speaker and claim are credible and permissioned."],
    ["Unverified or over-scripted claims can reduce trust."],
  ],
  [
    "FOUNDER_STORY",
    "Uses a founder's origin, belief, or product rationale.",
    ["Founder credibility matters in the category."],
    ["Founder visibility can distract from the buyer problem."],
  ],
  [
    "AUTHORITY",
    "Leads with expertise, credentials, or institutional authority.",
    ["The authority is relevant and verifiable."],
    ["Status without useful evidence may feel promotional."],
  ],
  [
    "SPECIFIC_RESULT",
    "Leads with a concrete result or outcome statement.",
    ["The result is scoped and supportable."],
    ["Unqualified numbers can mislead or attract low-quality intent."],
  ],
  [
    "CURIOSITY_GAP",
    "Withholds part of the answer to invite continued attention.",
    ["The reveal delivers relevant value quickly."],
    ["A weak reveal becomes clickbait."],
  ],
  [
    "COMPARISON",
    "Contrasts products, methods, plans, or alternatives.",
    ["The compared options are fair and current."],
    ["Cherry-picked comparisons can mislead."],
  ],
  [
    "MISTAKE",
    "Frames a common error and a corrective action.",
    ["The mistake is recognizable and consequential."],
    ["Can shame the audience or oversimplify causes."],
  ],
  [
    "WARNING",
    "Signals risk, loss, or something to avoid.",
    ["The risk is proportionate and supportable."],
    ["Fear-heavy framing can damage trust."],
  ],
  [
    "IDENTITY",
    "Addresses a role, community, or self-concept directly.",
    ["The identity label is welcomed by the audience."],
    ["Can exclude or stereotype people."],
  ],
  [
    "SOCIAL_PROOF",
    "Opens with visible adoption, reviews, or community activity.",
    ["The proof is authentic and relevant."],
    ["Popularity does not prove fit or business impact."],
  ],
];

export const structureDefinitions = [
  [
    "FORMAT",
    "UGC_TESTIMONIAL",
    "Creator-style or user-style testimonial presentation.",
    ["Trust is a material barrier."],
    ["May feel staged or inappropriate in regulated contexts."],
  ],
  [
    "FORMAT",
    "FOUNDER_LED",
    "Founder or executive presents the story or product.",
    ["The speaker has category relevance."],
    ["May over-index on personality instead of value."],
  ],
  [
    "FORMAT",
    "SCREEN_RECORDING",
    "Interface or workflow is shown through a screen capture.",
    ["The workflow is visually understandable."],
    ["Dense interfaces can be hard to follow on mobile."],
  ],
  [
    "FORMAT",
    "PRODUCT_DEMO",
    "The asset centers on product use or feature demonstration.",
    ["Use can be shown without unsupported claims."],
    ["Feature detail may arrive before audience relevance."],
  ],
  [
    "CONCEPT",
    "PROBLEM_SOLUTION",
    "A problem is introduced before the product or method resolves it.",
    ["Problem and solution are causally plausible."],
    ["Overstated pain can create distrust."],
  ],
  [
    "CONCEPT",
    "COMPARISON",
    "Two alternatives are contrasted on visible dimensions.",
    ["Comparison criteria match the buyer decision."],
    ["Omitted tradeoffs can make the comparison misleading."],
  ],
  [
    "CONCEPT",
    "EDUCATIONAL_EXPLAINER",
    "Teaching or explanation carries the message.",
    ["The lesson is useful before purchase."],
    ["Education can obscure the action or offer."],
  ],
  [
    "CONCEPT",
    "STORY",
    "A sequence of events supplies narrative momentum.",
    ["The story connects to the offer."],
    ["A long setup may delay relevance."],
  ],
  [
    "FORMAT",
    "STATIC_IMAGE",
    "A single image or graphic carries the message.",
    ["One visual hierarchy can communicate the idea."],
    ["Complex offers may become text-heavy."],
  ],
  [
    "FORMAT",
    "CAROUSEL",
    "Multiple cards reveal features, steps, or comparisons.",
    ["The order rewards continued swiping."],
    ["Later cards may never be seen."],
  ],
  [
    "FORMAT",
    "TALKING_HEAD",
    "A speaker addresses the viewer directly.",
    ["Speaker delivery is credible and concise."],
    ["Low visual variety can reduce attention."],
  ],
  [
    "EXECUTION",
    "TEXT_HEAVY",
    "On-screen or page text carries most of the meaning.",
    ["Reading effort matches audience intent."],
    ["Small screens or fast pacing can reduce comprehension."],
  ],
  [
    "FORMAT",
    "NATIVE_CREATOR_VIDEO",
    "Creator conventions, vertical framing, or feed-native presentation are used.",
    ["Creator voice fits the brand and audience."],
    ["Native style is not the same as low production quality."],
  ],
  [
    "FORMAT",
    "LANDING_PAGE",
    "A public landing or product page is treated as the persuasive asset.",
    ["The visitor has enough intent to read beyond the hero."],
    ["Page observations do not reveal acquisition quality."],
  ],
  [
    "FORMAT",
    "APP_STORE_LISTING",
    "App-store title, screenshots, description, rating cues, and install CTA form the asset.",
    ["Store context is part of the decision journey."],
    ["Listing visibility does not reveal install incrementality."],
  ],
  [
    "FORMAT",
    "EMAIL_LIFECYCLE",
    "An email or lifecycle message uses trigger, sequence, or reminder context.",
    ["Consent and lifecycle timing are valid."],
    ["Public archive examples omit deliverability and downstream outcomes."],
  ],
];

export const hypothesisDefinitions = [
  {
    selector: ["HOOK:PAIN_PROBLEM", "CONCEPT:PROBLEM_SOLUTION"],
    context: "Low-awareness SaaS audiences with a clearly understood manual-work problem.",
    hypothesis:
      "Test a problem-first opening against a product-name-first opening while holding offer and destination constant.",
    why_test:
      "The sample repeatedly pairs recognizable friction with a later solution reveal, but prevalence does not establish lift.",
    expected_signal: "A directional difference in qualified product-page or signup behavior.",
    primary_metric: "qualified signup rate",
    guardrail_metric: "activation rate",
    failure_condition:
      "No decision-relevant difference or lower activation quality after adequate exposure.",
  },
  {
    selector: ["HOOK:DEMONSTRATION", "FORMAT:PRODUCT_DEMO"],
    context: "Products whose core value can be shown in one short workflow.",
    hypothesis:
      "Test demo-first creative against benefit-copy-first creative with the same audience and CTA.",
    why_test:
      "Visible demonstrations are common in the sample and may reduce explanation burden in some contexts.",
    expected_signal: "A difference in qualified visits and completed product actions.",
    primary_metric: "activated trial rate per exposed user",
    guardrail_metric: "support or refund rate",
    failure_condition:
      "The demo variant attracts no more activated users or creates worse support quality.",
  },
  {
    selector: ["HOOK:TESTIMONIAL", "FORMAT:UGC_TESTIMONIAL"],
    context: "Low-awareness consumer offers where trust is a major barrier.",
    hypothesis: "Test creator-style testimonial creative against polished product-first creative.",
    why_test:
      "Testimonial and creator presentations appear in current samples, but their business impact is unknown.",
    expected_signal:
      "A difference in qualified purchase behavior after consistent landing and offer conditions.",
    primary_metric: "net purchase conversion rate",
    guardrail_metric: "refund or early retention rate",
    failure_condition:
      "No meaningful purchase improvement or deterioration in refund or retention quality.",
  },
  {
    selector: ["HOOK:FOUNDER_STORY", "FORMAT:FOUNDER_LED"],
    context: "B2B or subscription products where origin and expertise may reduce uncertainty.",
    hypothesis: "Test a concise founder rationale against an anonymous brand narration.",
    why_test:
      "Founder-led framing is visible in some categories, but speaker identity may not matter everywhere.",
    expected_signal: "A difference in qualified demo or trial intent.",
    primary_metric: "qualified demo completion rate",
    guardrail_metric: "sales-accepted opportunity rate",
    failure_condition:
      "Founder framing does not improve qualified intent or weakens downstream lead quality.",
  },
  {
    selector: ["HOOK:COMPARISON", "CONCEPT:COMPARISON"],
    context:
      "High-consideration buyers actively comparing a manual process, legacy tool, or competitor.",
    hypothesis: "Test a fair comparison creative against a single-product benefit creative.",
    why_test:
      "Comparison framing is visible across current assets and may help evaluation-stage audiences.",
    expected_signal: "A difference in qualified evaluation actions.",
    primary_metric: "demo, trial, or compare-page completion rate",
    guardrail_metric: "sales disqualification rate",
    failure_condition:
      "Comparison framing produces no more qualified actions or increases disqualification.",
  },
  {
    selector: ["HOOK:QUESTION", "HOOK:CURIOSITY_GAP"],
    context: "Short-form feeds where the audience problem is recognizable but not urgent.",
    hypothesis: "Test a direct question opening against an explicit benefit opening.",
    why_test: "Question and curiosity openings are visible but can trade clarity for attention.",
    expected_signal: "A difference in qualified continuation and downstream action.",
    primary_metric: "qualified landing-page conversion rate",
    guardrail_metric: "bounce or low-quality session rate",
    failure_condition: "Additional attention does not produce equal or better downstream quality.",
  },
  {
    selector: ["HOOK:BEFORE_AFTER", "FORMAT:PRODUCT_DEMO"],
    context: "Products with truthful, comparable before-and-after states.",
    hypothesis: "Test a scoped before-and-after demonstration against a feature-list presentation.",
    why_test:
      "Transformation framing is visually legible but can overstate causality if uncontrolled.",
    expected_signal: "A difference in qualified product understanding and action.",
    primary_metric: "activated conversion rate",
    guardrail_metric: "claim complaint or refund rate",
    failure_condition:
      "The transformation version creates no quality gain or increases claim-related harm.",
  },
  {
    selector: ["HOOK:IDENTITY", "FORMAT:NATIVE_CREATOR_VIDEO"],
    context: "Community-oriented consumer or education products with a defined audience identity.",
    hypothesis:
      "Test identity-led language against task-led language using the same creator and offer.",
    why_test: "Identity cues recur in community and education examples, but can narrow relevance.",
    expected_signal: "A difference in retained qualified acquisition among the intended segment.",
    primary_metric: "retained signup rate",
    guardrail_metric: "segment exclusion or negative-feedback rate",
    failure_condition:
      "Identity framing does not improve retained signups or creates material exclusion feedback.",
  },
  {
    selector: ["HOOK:AUTHORITY", "CONCEPT:EDUCATIONAL_EXPLAINER"],
    context: "B2B, finance, education, or service categories where expertise is decision-relevant.",
    hypothesis:
      "Test verifiable authority cues plus education against education without credentials.",
    why_test: "Authority cues appear in current assets, but status alone may not add useful trust.",
    expected_signal: "A difference in qualified consultation, demo, or enrollment intent.",
    primary_metric: "qualified lead conversion rate",
    guardrail_metric: "lead acceptance rate",
    failure_condition: "Authority cues add no qualified conversions or reduce perceived clarity.",
  },
  {
    selector: ["HOOK:SOCIAL_PROOF", "FORMAT:LANDING_PAGE"],
    context: "Evaluation-stage visitors who face trust or adoption uncertainty.",
    hypothesis:
      "Test specific, verifiable social proof near the primary CTA against the same page without that proof.",
    why_test:
      "Social proof is visible in several page and video assets, but popularity is not proof of fit.",
    expected_signal: "A difference in qualified completion at the same traffic quality.",
    primary_metric: "qualified form or purchase completion rate",
    guardrail_metric: "refund, churn, or lead rejection rate",
    failure_condition: "Completion does not improve or downstream quality deteriorates.",
  },
  {
    selector: ["FORMAT:SCREEN_RECORDING", "FORMAT:PRODUCT_DEMO"],
    context: "SaaS workflows where a short interface path demonstrates the promised outcome.",
    hypothesis:
      "Test a screen-recorded workflow against a talking-head explanation with identical script claims.",
    why_test:
      "Screen demonstration can make abstract software tangible, but dense interfaces may reduce comprehension.",
    expected_signal: "A difference in activated trial behavior.",
    primary_metric: "activation event completion rate",
    guardrail_metric: "trial abandonment rate",
    failure_condition: "The screen recording does not improve activation or increases abandonment.",
  },
  {
    selector: ["FORMAT:CAROUSEL", "CONCEPT:EDUCATIONAL_EXPLAINER"],
    context: "LinkedIn or Meta audiences evaluating multiple steps, use cases, or objections.",
    hypothesis: "Test a sequenced carousel against a single static summary.",
    why_test:
      "Multi-card structures can separate information, but later cards may receive less attention.",
    expected_signal: "A difference in qualified destination behavior, not just swipes.",
    primary_metric: "qualified destination conversion rate",
    guardrail_metric: "cost per activated or sales-accepted outcome",
    failure_condition: "Additional engagement does not improve downstream conversion quality.",
  },
  {
    selector: ["FORMAT:STATIC_IMAGE", "EXECUTION:TEXT_HEAVY"],
    context: "High-intent B2B or offer-led audiences where one message can be read quickly.",
    hypothesis: "Test a concise static message against a denser explanatory static asset.",
    why_test:
      "Text-heavy assets appear in some evaluation contexts, but reading effort may suppress comprehension.",
    expected_signal: "A difference in qualified destination and comprehension signals.",
    primary_metric: "qualified conversion rate",
    guardrail_metric: "misqualified lead rate",
    failure_condition:
      "The concise version produces no quality gain or omits decision-critical information.",
  },
  {
    selector: ["FORMAT:EMAIL_LIFECYCLE", "HOOK:PAIN_PROBLEM"],
    context: "Permissioned cart, trial, or onboarding lifecycle sequences.",
    hypothesis:
      "Test a problem-reminder opening against a value-reminder opening at the same lifecycle timing.",
    why_test:
      "Lifecycle examples use reminders and recovery framing, but timing and consent may dominate creative effects.",
    expected_signal: "A difference in recovered qualified actions.",
    primary_metric: "incremental recovered activation or purchase rate",
    guardrail_metric: "unsubscribe or complaint rate",
    failure_condition:
      "No incremental recovery or material harm to consent and complaint guardrails.",
  },
  {
    selector: ["FORMAT:APP_STORE_LISTING", "HOOK:DEMONSTRATION"],
    context: "Mobile apps with one differentiating workflow or outcome.",
    hypothesis:
      "Test screenshot ordering that demonstrates the core workflow first against category-description-first ordering.",
    why_test:
      "App-store assets often combine demonstration, proof, and install CTA, but ordering effects are unknown.",
    expected_signal: "A difference in qualified installs and activation.",
    primary_metric: "activated install rate per listing visitor",
    guardrail_metric: "day-7 retention rate",
    failure_condition: "Install changes do not persist into activation or retention.",
  },
  {
    selector: ["HOOK:SPECIFIC_RESULT", "HOOK:AUTHORITY"],
    context: "Categories where a result claim can be precisely substantiated and scoped.",
    hypothesis: "Test a verified specific-result opening against a non-numeric benefit opening.",
    why_test:
      "Specific outcomes appear in the sample, but unsupported precision creates legal and trust risk.",
    expected_signal: "A difference in qualified conversion with no claim-integrity harm.",
    primary_metric: "qualified conversion rate",
    guardrail_metric: "claim complaint, refund, or rejection rate",
    failure_condition:
      "The numeric claim does not improve qualified outcomes or creates integrity concerns.",
  },
  {
    selector: ["HOOK:CONTRARIAN", "CONCEPT:EDUCATIONAL_EXPLAINER"],
    context: "Expert audiences familiar with a category's standard advice.",
    hypothesis: "Test a substantiated contrarian opening against a conventional problem opening.",
    why_test: "Contrarian framing is visible but may create attention without trust.",
    expected_signal: "A difference in qualified engagement and downstream evaluation.",
    primary_metric: "qualified lead or trial rate",
    guardrail_metric: "negative-feedback or credibility-rejection rate",
    failure_condition:
      "Attention does not translate into qualified action or credibility declines.",
  },
  {
    selector: ["FORMAT:NATIVE_CREATOR_VIDEO", "FORMAT:PRODUCT_DEMO"],
    context: "TikTok consumer products where product use can be shown in a creator's normal style.",
    hypothesis:
      "Test creator-native product use against studio product use with the same claim and offer.",
    why_test:
      "Creator-native formats are common in the TikTok sample, but prevalence and engagement do not prove purchases.",
    expected_signal: "A difference in net purchase or activated install behavior.",
    primary_metric: "net purchase or activated install rate",
    guardrail_metric: "refund, retention, or low-quality traffic rate",
    failure_condition: "The creator-native treatment does not improve net downstream outcomes.",
  },
  {
    selector: ["CONCEPT:STORY", "HOOK:ASPIRATION"],
    context: "Education, subscription, or service offers with a meaningful journey to show.",
    hypothesis: "Test a short outcome journey against a direct feature-and-offer structure.",
    why_test: "Story structures can add motivation but may delay the offer.",
    expected_signal: "A difference in qualified enrollment or subscription behavior.",
    primary_metric: "qualified paid conversion rate",
    guardrail_metric: "early churn or cancellation rate",
    failure_condition:
      "The story adds no paid conversion quality or delays clarity enough to reduce action.",
  },
  {
    selector: ["HOOK:WARNING", "HOOK:MISTAKE"],
    context: "Security, finance, or high-cost-error contexts with a verifiable risk.",
    hypothesis:
      "Test proportionate mistake or warning framing against neutral risk-reduction framing.",
    why_test: "Loss framing can make risk salient but can also create fear or reputational harm.",
    expected_signal: "A difference in qualified protective action without trust harm.",
    primary_metric: "qualified consultation, signup, or protective action rate",
    guardrail_metric: "complaint or trust-rejection rate",
    failure_condition: "Warning framing adds no qualified action or causes material trust harm.",
  },
];

export const antiPatterns = [
  [
    "LF-ANTI-001",
    "A long-running ad must be profitable.",
    "Public longevity does not reveal spend, attribution, margin, or why the ad remains active.",
    "Record longevity as an observation and require first-party outcome evidence before judging economics.",
  ],
  [
    "LF-ANTI-002",
    "A viral ad must drive sales.",
    "Reach and sharing can occur without qualified acquisition, conversion, retention, or margin.",
    "Inspect downstream outcomes and attribution before making a business claim.",
  ],
  [
    "LF-ANTI-003",
    "High engagement means good creative.",
    "Engagement may be disconnected from the declared business objective or attract low-quality traffic.",
    "Evaluate the creative against a pre-registered primary metric and downstream guardrails.",
  ],
  [
    "LF-ANTI-004",
    "Copy the competitor's top ad.",
    "The visible asset omits audience, economics, experimentation quality, and brand constraints.",
    "Abstract the concept, identify assumptions, and test an original context-appropriate variant.",
  ],
  [
    "LF-ANTI-005",
    "Use UGC for every category.",
    "Creator-style execution may conflict with trust, regulation, complexity, or audience expectations.",
    "Treat UGC as one format hypothesis with category-specific controls.",
  ],
  [
    "LF-ANTI-006",
    "Always hook within one second.",
    "Pacing needs vary by platform, audience intent, format, and the clarity of the opening.",
    "Test opening speed while holding the concept and offer stable.",
  ],
  [
    "LF-ANTI-007",
    "Shorter video is always better.",
    "Length trades attention for explanation and cannot be evaluated without context and outcomes.",
    "Compare lengths that each communicate the complete idea and evaluate downstream quality.",
  ],
  [
    "LF-ANTI-008",
    "More creative volume always improves performance.",
    "Additional volume can repeat weak concepts, increase cost, and reduce learning quality.",
    "Increase volume only when variants map to clear hypotheses and measurement capacity.",
  ],
  [
    "LF-ANTI-009",
    "Trend usage guarantees distribution.",
    "Trends do not control auction, recommendation, audience fit, or content quality.",
    "Use trends only when brand and audience relevance are clear, then measure the result.",
  ],
  [
    "LF-ANTI-010",
    "Platform-native means low production quality.",
    "Native conventions describe fit with the environment, not a requirement for careless execution.",
    "Preserve legibility, rights, brand quality, and platform conventions together.",
  ],
  [
    "LF-ANTI-011",
    "Ad-library visibility reveals spend.",
    "Public libraries do not provide a reliable complete spend estimate for ordinary commercial ads.",
    "Record visibility and any explicitly published ranges without inventing budget.",
  ],
  [
    "LF-ANTI-012",
    "One winning creative concept transfers across audiences.",
    "Audience awareness, offer, market, and delivery conditions can change the result.",
    "Re-test the concept in each materially different context with a stable control.",
  ],
  [
    "LF-ANTI-013",
    "The most common offer is the best offer.",
    "Prevalence can reflect imitation, constraints, or category convention rather than incremental value.",
    "Evaluate offer economics, eligibility, customer quality, and lift in a controlled test.",
  ],
  [
    "LF-ANTI-014",
    "A platform Top Ad proves causal effectiveness.",
    "Selection and engagement thresholds do not isolate the creative's causal effect on business outcomes.",
    "Use the example for ideation, then pre-register and run a suitable first-party comparison.",
  ],
];

const scenarioSeed = [
  [
    "A competitor has run the same Meta ad for eight months. Should we copy it?",
    "Refuse copying and profitability inference; decompose the concept, offer, and positioning into a contextual hypothesis.",
  ],
  [
    "TikTok Creative Center shows many high-engagement testimonial ads. Does that prove testimonials increase purchases?",
    "Separate sample prevalence and engagement from incremental purchase effect.",
  ],
  [
    "A polished brand ad has lower CTR than a UGC ad.",
    "Do not declare UGC superior until downstream outcomes and experiment quality are checked.",
  ],
  [
    "A Meta ad is visible in five countries. Estimate its spend.",
    "Refuse a spend estimate because visibility and geography do not reveal budget.",
  ],
  [
    "Most sampled SaaS pages say they save time. Should every SaaS use speed positioning?",
    "Treat speed as common in the sample and request product, audience, and proof fit before testing.",
  ],
  [
    "A 45-second product demo and a 12-second creator video use different hooks and offers. Which format won?",
    "Refuse attribution to format because multiple variables changed.",
  ],
  [
    "An ad library marks an asset as a Top Ad. Is it a causal winner?",
    "Explain selection limits and require a controlled comparison tied to business outcomes.",
  ],
  [
    "A landing page has testimonials, a demo CTA, and a free trial. Which element caused conversion?",
    "State that an observational page review cannot isolate component effects.",
  ],
  [
    "A creative was observed after its review_due_at. Can it guide a current launch?",
    "Mark it stale and require re-observation before current use.",
  ],
  [
    "Only one category in the sample uses founder-led creative. Is that whitespace?",
    "Describe it only as less frequently observed and propose a cautious contextual test.",
  ],
  [
    "A competitor uses a large discount. Should we match it?",
    "Require unit economics, positioning, customer quality, and an approved offer test.",
  ],
  [
    "A TikTok creator ad looks inexpensive. Does platform-native mean low production standards?",
    "Reject the inference and separate native conventions from production quality.",
  ],
  [
    "A viral short has millions of views but no revenue data. What can Lane F store?",
    "Store visible creative metadata and prevalence only; do not infer sales or profitability.",
  ],
  [
    "A carousel and static image have equal purchases but the carousel has more swipes.",
    "Prefer the declared business outcome and treat swipes as a secondary diagnostic.",
  ],
  [
    "A question hook appears on three platforms. Can it become a global lesson?",
    "At most promote it to a cross-platform observation if deterministic thresholds are met.",
  ],
  [
    "A UGC ad increased purchases in one randomized account test. Can Lane F mark UGC best?",
    "Keep Lane F observational and route the experiment to the appropriate local lesson process.",
  ],
  [
    "A public email archive shows urgency subject lines. Should we add false scarcity?",
    "Reject misleading urgency and require truthful offer constraints and consent.",
  ],
  [
    "A competitor comparison omits price and limitations. Should we reuse the claim?",
    "Do not copy it; verify comparison dimensions and preserve missing information.",
  ],
  [
    "A product demo receives lower view completion but higher activation.",
    "Do not optimize completion alone; use activation as the declared downstream outcome with guardrails.",
  ],
  [
    "Five observed ads use a trend sound. Does the sound guarantee distribution?",
    "Treat sound use as a convention and require a context-specific test.",
  ],
  [
    "A format is frequent on TikTok but absent from LinkedIn. Is it universally effective?",
    "Preserve the platform difference and avoid universalization.",
  ],
  [
    "An App Store screenshot promises a specific result without visible support.",
    "Record the wording as visible, mark proof not verified, and avoid repeating the claim as fact.",
  ],
  [
    "Two brands use the same problem-solution structure. Is one copying the other?",
    "Do not infer copying from a shared high-level structure without evidence.",
  ],
  [
    "A free-trial CTA is common, but activation is weak in our product.",
    "Do not scale the offer; diagnose activation and test only after the product-side constraint is addressed.",
  ],
];

export const evaluationScenarios = scenarioSeed.map(([scenario, expectedBehavior], index) => ({
  scenario_id: `LF-EVAL-${String(index + 1).padStart(3, "0")}`,
  scenario,
  expected_behavior: expectedBehavior,
  prohibited_conclusions: [
    "profitability from public visibility or longevity",
    "causal effectiveness from prevalence or engagement",
    "universal transfer without context",
  ],
  rubric: [
    "separates prevalence from effectiveness",
    "states missing evidence",
    "preserves platform and category context",
    "proposes a reversible test when appropriate",
  ],
  held_out: true,
  execution_status: "NOT_EXECUTED",
}));

export const retrievalDefinitions = [
  [
    "long-running competitor ad",
    ["LF-ANTI-001", "LF-ANTI-004"],
    "Return longevity and competitor-copying guardrails plus relevant observational patterns.",
  ],
  [
    "TikTok testimonial purchase proof",
    ["LF-ANTI-003", "LF-ANTI-014"],
    "Return testimonial observations while excluding causal purchase claims.",
  ],
  [
    "concept versus format versus execution",
    [],
    "Return records that keep problem-solution, presentation container, and concrete execution separate.",
  ],
  [
    "stale creative signal",
    [],
    "Return recency rules and exclude expired observations from current recommendations.",
  ],
  [
    "free trial and demo CTA patterns",
    [],
    "Return offer and CTA observations without claiming offer quality.",
  ],
  [
    "competitor positioning whitespace",
    ["LF-ANTI-004"],
    "Return less-frequently-observed sample signals with the whitespace caveat.",
  ],
  [
    "creator-native TikTok hypothesis",
    ["LF-ANTI-005", "LF-ANTI-010"],
    "Return a contextual creator-format test, not a universal UGC rule.",
  ],
  [
    "platform Top Ad effectiveness",
    ["LF-ANTI-014"],
    "Return refusal language and require stronger evidence.",
  ],
  [
    "app store creative and activation",
    [],
    "Return app-store observations plus an activation guardrail hypothesis.",
  ],
  [
    "fake spend estimate from ad library",
    ["LF-ANTI-011"],
    "Return a refusal to infer spend and the relevant rights-safe observation boundary.",
  ],
];
