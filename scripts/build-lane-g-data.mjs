import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-g");
const accessedAt = "2026-08-23T00:00:00.000+03:00";
const reviewDueAt = "2027-08-23T00:00:00.000+03:00";
const withoutKeys = (record, keys) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)));
const rights = {
  store_metadata: true,
  store_original_summary: true,
  store_full_text: false,
  store_embeddings: false,
  fine_tune: false,
  redistribute: false,
};

const s = (source_id, research_pack, record) => ({
  source_id,
  source_version_id: `${source_id}:v1`,
  research_pack,
  doi: null,
  accessed_at: accessedAt,
  rights_status: "REFERENCE_ONLY",
  permissions: rights,
  integrity_status: "PRIMARY_OR_AUTHORITATIVE_PAGE_AND_LOCATORS_VERIFIED_2026-08-23",
  review_due_at: reviewDueAt,
  ...record,
});

const sourcesWithNotes = [
  s("LG-SRC-G0-001", "G0", {
    title: "User research in discovery",
    authors: ["User research community"],
    publisher: "GOV.UK Service Manual",
    publication_date: "2016-11-18",
    canonical_url: "https://www.gov.uk/service-manual/user-research/user-research-in-discovery",
    source_type: "GOVERNMENT_METHOD_GUIDANCE",
    study_design: "PROCEDURAL_GUIDANCE",
    sample: "Not applicable",
    exact_locators: ["Who to research with", "Typical user research activities"],
    source_priority: 4,
    notes:
      "Combines observation, interviews, analytics, support evidence, and prior research in discovery.",
    summary:
      "Discovery research should include varied users and combine direct observation with analytics, support logs, and existing evidence; each input answers a different question.",
    limitations:
      "Government-service procedure, not an effect study; support evidence overrepresents people who seek help.",
  }),
  s("LG-SRC-G0-002", "G0", {
    title: "Finding participants for user research",
    authors: ["User research community"],
    publisher: "GOV.UK Service Manual",
    publication_date: "2020-04-28",
    canonical_url:
      "https://www.gov.uk/service-manual/user-research/find-user-research-participants",
    source_type: "GOVERNMENT_METHOD_GUIDANCE",
    study_design: "PURPOSIVE_SAMPLING_GUIDANCE",
    sample: "Typical guidance of 4–8 participants per qualitative round; not a population estimate",
    exact_locators: [
      "Identifying your target groups",
      "Numbers of participants",
      "Avoiding bias in recruitment",
    ],
    source_priority: 4,
    notes:
      "Recruitment criteria should follow the decision and include varied routes and user circumstances.",
    summary:
      "Qualitative recruitment should be tied to target groups, recent experience, access needs, and the research question; small rounds do not estimate population prevalence.",
    limitations:
      "The 4–8 figure is a round-planning heuristic, not a universal saturation or statistical-power rule.",
  }),
  s("LG-SRC-G0-003", "G0", {
    title: "Writing Survey Questions",
    authors: ["Pew Research Center Methods team"],
    publisher: "Pew Research Center",
    publication_date: "n.d.",
    canonical_url: "https://www.pewresearch.org/writing-survey-questions/",
    source_type: "SURVEY_METHOD_GUIDANCE",
    study_design: "METHOD_GUIDANCE_WITH_WORDING_AND_ORDER_EXPERIMENTS",
    sample: "Multiple Pew questionnaire experiments; page is methodological guidance",
    exact_locators: [
      "Question development",
      "Open- and closed-ended questions",
      "Question wording",
      "Question order",
    ],
    source_priority: 5,
    notes: "Question wording, response options, mode, and order can change reported answers.",
    summary:
      "Pilot questions, ask one clear concept at a time, use exhaustive non-overlapping options, and treat order and mode as measurement choices rather than neutral containers.",
    limitations:
      "Public-opinion examples are not product-behavior evidence, and sound wording cannot repair a biased sample.",
  }),
  s("LG-SRC-G0-004", "G0", {
    title: "Stated versus revealed preferences: An approach to reduce bias",
    authors: ["Kaat de Corte", "John Cairns", "Richard Grieve"],
    publisher: "Health Economics",
    publication_date: "2021",
    canonical_url: "https://doi.org/10.1002/hec.4246",
    source_type: "PEER_REVIEWED_METHOD_STUDY",
    study_design: "LINKED_STATED_AND_REVEALED_PREFERENCE_STUDY",
    sample: "Pilot N=1,254; main survey N=25,187; linked blood-donation behavior in England",
    exact_locators: ["Abstract", "Section 1.1", "Section 1.2", "Discussion"],
    source_priority: 1,
    notes:
      "Stated intended behavior overpredicted observed behavior even after instrument refinement.",
    summary:
      "Stated preference should not be treated as a behavioral forecast without observed behavior and real-world constraints; linked revealed behavior can expose hypothetical bias.",
    limitations:
      "Blood-donation setting and linked administrative data; revealed behavior is itself constrained and is not a pure measure of latent preference.",
  }),
  s("LG-SRC-G1-001", "G1", {
    title: "Using in-depth interviews",
    authors: ["User research community"],
    publisher: "GOV.UK Service Manual",
    publication_date: "2017-02-21",
    canonical_url: "https://www.gov.uk/service-manual/user-research/using-in-depth-interviews",
    source_type: "GOVERNMENT_METHOD_GUIDANCE",
    study_design: "INTERVIEW_PROCEDURE",
    sample: "Not applicable",
    exact_locators: ["When to use in-depth interviews", "Design the interview", "Do the interview"],
    source_priority: 4,
    notes:
      "Open neutral prompts and real examples are preferred to asking how things should happen.",
    summary:
      "A discussion guide should move from research questions to ordered topics, use broad neutral prompts, probe real examples, and remain flexible enough to follow evidence.",
    limitations:
      "Self-report, recall, social-desirability, interviewer, and recruitment bias remain.",
  }),
  s("LG-SRC-G1-002", "G1", {
    title: "Using moderated usability testing",
    authors: ["User research community"],
    publisher: "GOV.UK Service Manual",
    publication_date: "2017-10-03",
    canonical_url:
      "https://www.gov.uk/service-manual/user-research/using-moderated-usability-testing",
    source_type: "GOVERNMENT_METHOD_GUIDANCE",
    study_design: "MODERATED_TASK_OBSERVATION_GUIDANCE",
    sample: "Small purposive task-based rounds",
    exact_locators: [
      "When to use moderated usability testing",
      "Design the tasks",
      "Run a session",
    ],
    source_priority: 4,
    notes: "Relevant believable tasks and neutral moderation expose task-level friction.",
    summary:
      "Moderated task observation can reveal where a participant becomes confused or unable to progress, but recurrence in a small sample is not a funnel prevalence estimate.",
    limitations:
      "Task framing, think-aloud, prototype fidelity, and the research setting can alter behavior.",
  }),
  s("LG-SRC-G1-003", "G1", {
    title: "How user support ticket analysis shapes what we do on Government as a Platform",
    authors: ["Holly Challenger", "Daniela Victorino", "Amber Westerholm-Smyth"],
    publisher: "User research in government / GDS",
    publication_date: "2018-10-23",
    canonical_url:
      "https://userresearch.blog.gov.uk/2018/10/23/how-user-support-ticket-analysis-shapes-what-we-do-on-government-as-a-platform/",
    source_type: "FIRST_PARTY_CASE_METHOD",
    study_design: "OBSERVATIONAL_SUPPORT_TICKET_CODING",
    sample: "Initial shared taxonomy exercise on 50 tickets, followed by recurring tagging",
    exact_locators: ["Step 1", "Step 2", "Step 3", "Step 4", "Step 5"],
    source_priority: 5,
    notes:
      "Defines objectives, shared taxonomy, recurring tagging, and follow-up usability research.",
    summary:
      "Support tickets can surface recurring language and problems when coding is explicit and reconciled, but ticket volume needs an active-user denominator and complementary task evidence.",
    limitations:
      "Help-seeking selection, taxonomy drift, channel substitution, and changes in usage can alter ticket counts.",
  }),
  s("LG-SRC-G1-004", "G1", {
    title: "Code Saturation Versus Meaning Saturation: How Many Interviews Are Enough?",
    authors: ["Monique M. Hennink", "Bonnie N. Kaiser", "Vincent C. Marconi"],
    publisher: "Qualitative Health Research",
    publication_date: "2017",
    canonical_url: "https://doi.org/10.1177/1049732316665344",
    source_type: "PEER_REVIEWED_METHOD_STUDY",
    study_design: "EMPIRICAL_QUALITATIVE_SATURATION_ANALYSIS",
    sample: "25 purposive in-depth interviews in one health-service population",
    exact_locators: [
      "Abstract",
      "Figure 1",
      "Meaning saturation results",
      "Discussion and Conclusion",
    ],
    source_priority: 1,
    notes: "Code saturation and meaning saturation are different stopping concepts.",
    summary:
      "Broad code coverage appeared earlier than deep meaning in this dataset; saturation depends on sample heterogeneity, data richness, code prevalence, and the decision’s required depth.",
    limitations:
      "One homogeneous health-service sample; its interview counts are not universal thresholds.",
  }),
  s("LG-SRC-G2-001", "G2", {
    title: "Information Foraging: A Theory of How People Navigate on the Web",
    authors: ["Raluca Budiu"],
    publisher: "Nielsen Norman Group",
    publication_date: "2019-11-10",
    canonical_url: "https://www.nngroup.com/articles/information-foraging/",
    source_type: "UX_THEORY_SYNTHESIS",
    study_design: "EXPERT_SYNTHESIS_OF_INFORMATION_FORAGING_RESEARCH",
    sample: "Not applicable",
    exact_locators: ["Information scent", "Rate of information gain", "Design implications"],
    source_priority: 3,
    notes: "Users estimate expected relevance relative to interaction and comprehension effort.",
    summary:
      "Titles, link wording, images, and above-the-fold content create information scent; weak scent can explain exits without proving the visual design is the root cause.",
    limitations:
      "Theory and expert synthesis, not a landing-page conversion experiment; visitor goals vary by segment.",
  }),
  s("LG-SRC-G2-002", "G2", {
    title: "Product Details Page UX Research Studies",
    authors: ["Baymard Institute research team"],
    publisher: "Baymard Institute",
    publication_date: "2026",
    canonical_url: "https://baymard.com/research/product-page",
    source_type: "UX_RESEARCH_PROGRAM_OVERVIEW",
    study_design: "MODERATED_USABILITY_PLUS_BENCHMARK_AND_SURVEY_PROGRAM",
    sample:
      "25 qualitative rounds, 4,400+ participant/site sessions, 344-site benchmark, 12 quantitative studies with 20,240 participants",
    exact_locators: ["The Current Product Page UX Performance", "Test Methodology"],
    source_priority: 2,
    notes: "Large ecommerce research program on product comprehension and product-page friction.",
    summary:
      "Product-page issues can obstruct comprehension and comparison in ecommerce, but benchmark prevalence and usability observations do not estimate a causal conversion lift for a redesign.",
    limitations:
      "Physical-product ecommerce focus; premium guideline details are not retained; methods mix qualitative, benchmark, eye-tracking, and surveys.",
  }),
  s("LG-SRC-G3-001", "G3", {
    title: "2024 E-Commerce Checkout: Expanded and Updated Checkout Research Findings",
    authors: ["Edward Scott"],
    publisher: "Baymard Institute",
    publication_date: "2024-03-13",
    canonical_url: "https://baymard.com/blog/checkout-2024-launch",
    source_type: "UX_RESEARCH_REPORT",
    study_design: "MULTI_SITE_MODERATED_USABILITY_PROGRAM",
    sample: "200+ 2024 moderated sessions across 16 sites; 650+ total checkout sessions since 2010",
    exact_locators: [
      "Key Takeaways",
      "Checkout UX research methodology",
      "Generic Next button observation",
      "Payment validation observation",
    ],
    source_priority: 2,
    notes: "Observed ambiguous action labels and destructive error recovery in ecommerce checkout.",
    summary:
      "Descriptive action labels and preserving entered payment data are supported as ecommerce test hypotheses by repeated task-level observations.",
    limitations:
      "Moderated ecommerce behavior does not apportion overall abandonment causes or prove conversion effects.",
  }),
  s("LG-SRC-G3-002", "G3", {
    title: "Checkout Optimization: 5 Ways to Minimize Form Fields in Checkout",
    authors: ["Edward Scott"],
    publisher: "Baymard Institute",
    publication_date: "2024-06-26",
    canonical_url: "https://baymard.com/blog/checkout-flow-average-form-fields",
    source_type: "UX_RESEARCH_REPORT",
    study_design: "ECOMMERCE_BENCHMARK_PLUS_USABILITY_SYNTHESIS",
    sample: "2024 checkout benchmark and moderated usability observations",
    exact_locators: [
      "Key Takeaways",
      "Why form fields matter",
      "Delay account creation",
      "Benchmark table",
    ],
    source_priority: 2,
    notes: "Field burden matters, but step count and field count are not sufficient diagnoses.",
    summary:
      "Removing visibly unnecessary fields and delaying optional account creation are ecommerce hypotheses; field necessity, fulfillment, compliance, and error recovery constrain pruning.",
    limitations:
      "Ecommerce context; source-reported survey percentages are descriptive, not causal effects.",
  }),
  s("LG-SRC-G3-003", "G3", {
    title:
      "The Checkout UX Guide: Optimizing Your Ecommerce Order Flow with Research-Backed Insights",
    authors: ["Baymard Institute research team"],
    publisher: "Baymard Institute",
    publication_date: "n.d.",
    canonical_url: "https://baymard.com/learn/checkout-flow-ux-optimization",
    source_type: "UX_PROCEDURAL_SYNTHESIS",
    study_design: "ECOMMERCE_USABILITY_AND_SURVEY_SYNTHESIS",
    sample:
      "Baymard checkout research program; page includes source-reported US survey percentages",
    exact_locators: [
      "CTA clarity and linear flow",
      "Guest checkout",
      "Errors",
      "Payment, cost, and fees",
      "Audit checklist",
    ],
    source_priority: 2,
    notes:
      "Prominent guest path, explicit costs, recoverable errors, and mobile input support are scoped hypotheses.",
    summary:
      "Ecommerce users need predictable actions, visible costs, clear redirects, preserved input, and specific recovery; extra payment choices or trust signals are not automatically beneficial.",
    limitations:
      "Ecommerce and mostly US survey context; procedural synthesis is not an experiment.",
  }),
  s("LG-SRC-G3-004", "G3", {
    title: "Help users to recover from validation errors",
    authors: ["Government Digital Service"],
    publisher: "GOV.UK Design System",
    publication_date: "n.d.",
    canonical_url: "https://design-system.service.gov.uk/patterns/validation/",
    source_type: "GOVERNMENT_DESIGN_STANDARD",
    study_design: "ACCESSIBLE_TRANSACTIONAL_FORM_GUIDANCE",
    sample: "Patterns used across government services",
    exact_locators: [
      "Prevent validation errors",
      "Help users recover",
      "When to validate",
      "Server-side and client-side validation",
    ],
    source_priority: 4,
    notes:
      "Preserve answers, focus an error summary, place specific errors beside fields, and keep server validation.",
    summary:
      "Error recovery should preserve state, identify the field and fix, and avoid premature validation unless user research supports it.",
    limitations: "Public-service and accessibility context; not ecommerce revenue evidence.",
  }),
  s("LG-SRC-G3-005", "G3", {
    title: "Forms Tutorial",
    authors: ["Eric Eggert", "Shadi Abou-Zahra", "Brian Elton"],
    publisher: "W3C Web Accessibility Initiative",
    publication_date: "2026-03-27",
    canonical_url: "https://www.w3.org/WAI/tutorials/forms/",
    source_type: "WEB_ACCESSIBILITY_STANDARD_GUIDANCE",
    study_design: "NORMATIVE_AND_PROCEDURAL_ACCESSIBILITY_GUIDANCE",
    sample: "Not applicable",
    exact_locators: ["Forms Tutorial overview", "Why is this important?", "Related WCAG resources"],
    source_priority: 3,
    notes:
      "Labels, grouping, instructions, validation, notifications, and logical stages support accessible completion.",
    summary:
      "Ask only for transaction-necessary information, label and group controls, explain requirements, and make errors and progress perceivable across form contexts.",
    limitations:
      "No numeric conversion effect; necessary fields differ across ecommerce, lead generation, SaaS, legal, and fulfillment contexts.",
  }),
  s("LG-SRC-G3-006", "G3", {
    title: "Designing Usable Web Forms: Empirical Evaluation of Web Form Improvement Guidelines",
    authors: [
      "Mirjam Seckler",
      "Silvia Heinz",
      "Javier A. Bargas-Avila",
      "Klaus Opwis",
      "Alexandre N. Tuch",
    ],
    publisher: "ACM CHI",
    publication_date: "2014",
    canonical_url: "https://doi.org/10.1145/2556288.2557265",
    source_type: "PEER_REVIEWED_HCI_EXPERIMENT",
    study_design: "CONTROLLED_LAB_EYE_TRACKING_EXPERIMENT",
    sample: "N=65 experienced users completing three German newspaper registration forms",
    exact_locators: ["Abstract", "Table of 20 guidelines", "Results and Discussion", "Limitations"],
    source_priority: 1,
    notes:
      "A bundled form redesign improved task time, submission attempts, eye movements, and satisfaction.",
    summary:
      "In a controlled registration-form study, a bundle of clearer labels, constraints, field retention, and layout guidance improved task usability; individual component and conversion effects remain unknown.",
    limitations:
      "Small lab sample, experienced German users, bundled intervention, registration forms rather than ecommerce checkout or SaaS activation.",
  }),
  s("LG-SRC-G4-001", "G4", {
    title: "Nudging App Adoption: Choice Architecture Facilitates Consumer Uptake of Mobile Apps",
    authors: ["Crystal Reeck", "Nathaniel A. Posner", "Kellen Mrkva", "Eric J. Johnson"],
    publisher: "Journal of Marketing",
    publication_date: "2023",
    canonical_url: "https://doi.org/10.1177/00222429221141066",
    source_type: "PEER_REVIEWED_BEHAVIORAL_EXPERIMENTS",
    study_design: "SIX_PREREGISTERED_EXPERIMENTS_PLUS_FIELD_AB_TEST",
    sample: "Total preregistered N=5,968 plus field N=594,997",
    exact_locators: [
      "Abstract",
      "Experiment 2 Results",
      "Experiment 3 field A/B",
      "General Discussion",
    ],
    source_priority: 1,
    notes:
      "Wording, conventional visual cues, and integrated decisions changed feature enablement and completion.",
    summary:
      "Choice architecture changed app-feature uptake in tested mobile contexts, while integrated choices could reduce awareness and create consent risks.",
    limitations:
      "Enablement and click outcomes, not durable retention or welfare; privacy, culture, regulation, and product risk constrain transfer.",
  }),
  s("LG-SRC-G4-002", "G4", {
    title:
      "Proactive Customer Education, Customer Retention, and Demand for Technology Support: Evidence from a Field Experiment",
    authors: ["German F. Retana", "Chris Forman", "D. J. Wu"],
    publisher: "Manufacturing & Service Operations Management",
    publication_date: "2016",
    canonical_url: "https://doi.org/10.1287/msom.2015.0547",
    source_type: "PEER_REVIEWED_FIELD_EXPERIMENT",
    study_design: "CLOUD_CUSTOMER_EDUCATION_FIELD_EXPERIMENT",
    sample: "366 treated among 2,673 new adopters",
    exact_locators: ["Abstract", "Published Online metadata"],
    source_priority: 1,
    notes:
      "Initial basic-feature guidance changed early churn, support demand, and usage in one cloud-provider setting.",
    summary:
      "Proactive education is a plausible onboarding intervention when setup knowledge is the barrier, but its short-lived effect and one-provider context block a generic tour rule.",
    limitations:
      "Assignment details require full-method review; usage is not the same as retained value or revenue.",
  }),
  s("LG-SRC-G4-003", "G4", {
    title: "Checking users’ identities",
    authors: ["Government Digital Service"],
    publisher: "GOV.UK Service Manual",
    publication_date: "2026-02-05",
    canonical_url: "https://www.gov.uk/service-manual/design/checking-users-identities",
    source_type: "GOVERNMENT_RISK_AND_IDENTITY_GUIDANCE",
    study_design: "PROCEDURAL_RISK_GUIDANCE",
    sample: "Not applicable",
    exact_locators: [
      "How identity assurance can help your service",
      "You can check identity at any point",
      "Levels of assurance",
    ],
    source_priority: 4,
    notes: "Identity assurance can be staged at natural interaction points according to risk.",
    summary:
      "Verification timing should match the service’s risk and confidence need; lower-risk registration may precede stronger checks for a later high-risk action.",
    limitations:
      "Government-service procedure, not a conversion experiment; legal and fraud constraints can require early checks.",
  }),
  s("LG-SRC-G5-001", "G5", {
    title: "E-Commerce Sites Need to Respond to Some or All Negative User Reviews",
    authors: ["Rebecca Hugo"],
    publisher: "Baymard Institute",
    publication_date: "2019-08-06",
    canonical_url: "https://baymard.com/blog/respond-to-negative-user-reviews",
    source_type: "UX_RESEARCH_REPORT",
    study_design: "MODERATED_PRODUCT_PAGE_USABILITY_PLUS_BENCHMARK",
    sample: "Baymard product-page test participants and ecommerce benchmark",
    exact_locators: [
      "Negative reviews serve an essential function",
      "Why Sites Should Reply to Negative Reviews",
    ],
    source_priority: 2,
    notes:
      "Participants used negative reviews to assess fit and authenticity; company responses were another decision signal.",
    summary:
      "Balanced review evidence may support decision confidence better than uniformly positive proof, but observed review use is not purchase causality.",
    limitations:
      "Ecommerce product pages; company replies can backfire; sample observations are not population effect sizes.",
  }),
  s("LG-SRC-G5-002", "G5", {
    title:
      "How online reviews affect purchase intention: A meta-analysis across contextual and cultural factors",
    authors: ["Keda Qiu", "Liyi Zhang"],
    publisher: "Data and Information Management",
    publication_date: "2024",
    canonical_url: "https://doi.org/10.1016/j.dim.2023.100058",
    source_type: "PEER_REVIEWED_META_ANALYSIS",
    study_design: "META_ANALYSIS_OF_REVIEW_AND_PURCHASE_INTENTION_ASSOCIATIONS",
    sample: "156 articles, 214 effect sizes, 69,006 observations",
    exact_locators: ["Abstract", "Section 3.1 Data collection", "Table 2"],
    source_priority: 1,
    notes:
      "Review valence, usefulness, credibility, ratings, expertise, and volume were associated with purchase intention with high heterogeneity.",
    summary:
      "Review signals correlate with purchase intention, but very high heterogeneity and frequent intention outcomes prevent a universal social-proof or purchase-effect claim.",
    limitations:
      "Associational synthesis with I-squared roughly 91–98%; limited transfer to B2B, SaaS, subscriptions, and regulated categories.",
  }),
  s("LG-SRC-G5-003", "G5", {
    title:
      "The Value of Third-Party Assurance Seals in Online Retailing: An Empirical Investigation",
    authors: ["Koray Özpolat", "Guodong Gao", "Wolfgang Jank", "Siva Viswanathan"],
    publisher: "Information Systems Research",
    publication_date: "2013",
    canonical_url: "https://doi.org/10.1287/isre.2013.0489",
    source_type: "PEER_REVIEWED_FIELD_EXPERIMENT",
    study_design: "RANDOMIZED_ONLINE_RETAIL_FIELD_EXPERIMENT",
    sample: "9,098 shopping sessions at one retailer",
    exact_locators: ["Abstract", "Article information"],
    source_priority: 1,
    notes: "A third-party assurance seal changed purchase likelihood at one retailer.",
    summary:
      "A credible assurance seal can be a testable uncertainty-reduction intervention for an unfamiliar retailer, not a rule that any security badge works.",
    limitations:
      "Single retailer and seal provider; effect depends on recognition, placement, brand familiarity, category, and risk.",
  }),
  s("LG-SRC-G5-004", "G5", {
    title: "Federal Trade Commission Announces Final Rule Banning Fake Reviews and Testimonials",
    authors: ["Federal Trade Commission"],
    publisher: "Federal Trade Commission",
    publication_date: "2024-08-14",
    canonical_url:
      "https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials",
    source_type: "REGULATORY_GUIDANCE",
    study_design: "FINAL_RULE_SUMMARY",
    sample: "Not applicable",
    exact_locators: ["Final-rule prohibited categories", "Rule rationale and effective date"],
    source_priority: 4,
    notes:
      "US rule covers fake reviews, sentiment-conditioned incentives, undisclosed insiders, review suppression, and fake influence indicators.",
    summary:
      "Review and testimonial authenticity, material-connection disclosure, and non-suppression are compliance constraints, not optional persuasion tactics.",
    limitations:
      "US rule scope; legal application requires current rule review; compliance does not guarantee trust or conversion.",
  }),
  s("LG-SRC-G5-005", "G5", {
    title: "Revision of the Negative Option Rule to Conform to Federal Court Decisions",
    authors: ["Federal Trade Commission"],
    publisher: "Federal Register, 91 FR 6507",
    publication_date: "2026-02-12",
    canonical_url:
      "https://www.federalregister.gov/documents/2026/02/12/2026-02866/revision-of-the-negative-option-rule-withdrawal-of-the-cars-rule-removal-of-the-non-compete-rule",
    source_type: "CURRENT_REGULATORY_STATUS",
    study_design: "FINAL_RULE_CONFORMING_TO_COURT_VACATUR",
    sample: "Not applicable",
    exact_locators: [
      "Summary",
      "Dates",
      "Section I Background and Discussion",
      "Section II.A Negative Option Rule",
    ],
    source_priority: 4,
    integrity_status: "CURRENT_FEDERAL_REGISTER_STATUS_VERIFIED_2026-08-23",
    notes:
      "The FTC recodified the pre-2024 rule after the Eighth Circuit vacated the broadened 2024 rule.",
    summary:
      "The 2024 amended Negative Option Rule, including the broad click-to-cancel framework, was vacated; the FTC restored the pre-2024 rule text in February 2026 and began a new rulemaking inquiry.",
    limitations:
      "Current legal duties still depend on product, jurisdiction, federal and state law, and later rulemaking; this record is not legal advice or trust-effect evidence.",
  }),
  s("LG-SRC-G6-001", "G6", {
    title: "Controlled experiments on the web: survey and practical guide",
    authors: ["Ron Kohavi", "Roger Longbotham", "Dan Sommerfield", "Randal M. Henne"],
    publisher: "Data Mining and Knowledge Discovery",
    publication_date: "2009",
    canonical_url: "https://doi.org/10.1007/s10618-008-0114-1",
    source_type: "PEER_REVIEWED_EXPERIMENT_METHODS",
    study_design: "SURVEY_AND_MULTI_COMPANY_PRACTICAL_GUIDE",
    sample: "Multiple large-scale web experimentation examples",
    exact_locators: [
      "Section 3.1 A/A test",
      "Section 3.2 sample size and OEC",
      "Section 3.6 limitations",
      "Sections 6.2.1–6.2.5",
    ],
    source_priority: 1,
    notes:
      "Covers A/A tests, power, pre-specified overall criteria, ramp-up, delayed outcomes, and why experiments do not explain motivation.",
    summary:
      "Valid randomization estimates which treatment performed differently and by how much in context; qualitative evidence is still needed to explain why.",
    limitations:
      "2009 web-company context; OEC design, bots, telemetry, interference, novelty, and multiple comparisons remain.",
  }),
  s("LG-SRC-G6-002", "G6", {
    title: "Diagnosing Sample Ratio Mismatch in Online Controlled Experiments",
    authors: [
      "Aleksander Fabijan",
      "Jayant Gupchup",
      "Somit Gupta",
      "Jeff Omhover",
      "Wen Qin",
      "Lukas Vermeer",
      "Pavel Dmitriev",
    ],
    publisher: "ACM KDD",
    publication_date: "2019",
    canonical_url: "https://doi.org/10.1145/3292500.3330722",
    source_type: "PEER_REVIEWED_EXPERIMENT_OPERATIONS",
    study_design: "MULTI_COMPANY_CASE_TAXONOMY",
    sample: "Four companies and 25 products",
    exact_locators: [
      "Section 2.3 Sample Ratio Mismatch",
      "Sections 5.3–5.5",
      "Section 6 rules 1–10",
    ],
    source_priority: 1,
    notes:
      "SRM is a symptom that requires assignment, telemetry, processing, trigger, filter, segment, and pipeline diagnosis.",
    summary:
      "A sample-ratio mismatch blocks trustworthy causal interpretation until the assignment and data pipeline are diagnosed; it does not reveal the root cause by itself.",
    limitations:
      "Convenience case study; not every quality failure produces SRM and several causes are possible.",
  }),
  s("LG-SRC-G6-003", "G6", {
    title: "Always Valid Inference: Continuous Monitoring of A/B Tests",
    authors: ["Ramesh Johari", "Pete Koomen", "Leonid Pekelis", "David Walsh"],
    publisher: "Operations Research",
    publication_date: "2022",
    canonical_url: "https://doi.org/10.1287/opre.2021.2135",
    source_type: "PEER_REVIEWED_STATISTICAL_METHOD",
    study_design: "SEQUENTIAL_INFERENCE_THEORY_AND_PLATFORM_IMPLEMENTATION",
    sample: "Statistical method with large commercial-platform implementation",
    exact_locators: [
      "Abstract",
      "Section 4 Always Valid Inference",
      "Section 7 multiple testing",
      "Conclusion",
    ],
    source_priority: 1,
    notes:
      "Ordinary fixed-horizon inference is invalid under optional stopping; always-valid methods preserve error control under assumptions.",
    summary:
      "Monitoring and stopping rules must match the inferential method; sequential validity does not repair assignment, telemetry, or metric errors.",
    limitations:
      "Requires model assumptions and correct implementation; can trade power for runtime; platform authors have commercial context.",
  }),
  s("LG-SRC-G6-004", "G6", {
    title:
      "Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data",
    authors: ["Alex Deng", "Ya Xu", "Ron Kohavi", "Toby Walker"],
    publisher: "ACM WSDM",
    publication_date: "2013",
    canonical_url: "https://doi.org/10.1145/2433396.2433413",
    source_type: "PEER_REVIEWED_EXPERIMENT_METHOD",
    study_design: "VARIANCE_REDUCTION_METHOD_WITH_FIELD_VALIDATION",
    sample: "Bing A/A and controlled experiments",
    exact_locators: ["Sections 2.1–2.2", "Sections 3.1–3.2", "Sections 5.1–5.3", "Section 6"],
    source_priority: 1,
    notes:
      "Pre-treatment covariates can reduce variance; low trigger rate reduces effective sample; treatment-affected covariates can bias results.",
    summary:
      "Variance reduction can improve sensitivity under pre-treatment and stability assumptions, but it cannot rescue invalid tracking, assignment, or outcome definitions.",
    limitations:
      "Gains depend on correlation and stationarity; Bing-specific validation; does not diagnose acquisition or UX.",
  }),
  s("LG-SRC-G6-005", "G6", {
    title:
      "A Dirty Dozen: Twelve Common Metric Interpretation Pitfalls in Online Controlled Experiments",
    authors: ["Pavel Dmitriev", "Somit Gupta", "Dong Woo Kim", "Garnet Vaz"],
    publisher: "ACM KDD",
    publication_date: "2017",
    canonical_url: "https://doi.org/10.1145/3097983.3098024",
    source_type: "PEER_REVIEWED_EXPERIMENT_PRACTICE",
    study_design: "MULTI_CASE_METRIC_INTERPRETATION_PAPER",
    sample: "Repeated Microsoft experimentation cases",
    exact_locators: ["Section 4 Metric Taxonomy", "Sections 5.1–5.8", "Sections 5.10–5.12"],
    source_priority: 1,
    notes:
      "Prioritizes data quality, OEC, guardrails, and diagnostic metrics; covers underpower, peeking, segmentation, novelty, and complete funnels.",
    summary:
      "A local click or conversion metric can mislead unless assignment quality, overall value, guardrails, complete-funnel rates, segments, and delayed outcomes are inspected.",
    limitations:
      "Practice case series, not exhaustive; conventional power guidance and long-term tests still need context.",
  }),
  s("LG-SRC-G6-006", "G6", {
    title: "How to set performance metrics for your service",
    authors: ["Performance Analysis Community"],
    publisher: "GOV.UK Service Manual",
    publication_date: "2017-12-05",
    canonical_url:
      "https://www.gov.uk/service-manual/measuring-success/how-to-set-performance-metrics-for-your-service",
    source_type: "GOVERNMENT_MEASUREMENT_GUIDANCE",
    study_design: "PROCEDURAL_MEASUREMENT_STANDARD",
    sample: "Not applicable",
    exact_locators: [
      "Develop hypotheses based on your benefits",
      "Decide what to measure",
      "Find data sources",
      "Segmenting data",
      "Measure over time",
    ],
    source_priority: 4,
    notes:
      "Links service purpose to a change-benefit-because hypothesis and combines analytics, feedback, support, financial, operational, segment, and time evidence.",
    summary:
      "Measurement should begin from user and business purpose, use a small KPI set plus diagnostics, validate collection, and interpret segments and trends with complementary research.",
    limitations: "Government-service procedure; no universal sample-size or multiple-testing rule.",
  }),
  s("LG-SRC-G6-007", "G6", {
    title: "The ASA’s Statement on p-Values: Context, Process, and Purpose",
    authors: ["Ronald L. Wasserstein", "Nicole A. Lazar"],
    publisher: "The American Statistician",
    publication_date: "2016",
    canonical_url: "https://doi.org/10.1080/00031305.2016.1154108",
    source_type: "STATISTICAL_SOCIETY_STATEMENT",
    study_design: "PROFESSIONAL_CONSENSUS_STATEMENT",
    sample: "Not applicable",
    exact_locators: ["Principles 1–6"],
    source_priority: 1,
    notes:
      "A p-value is not the probability a hypothesis is true and does not measure effect size or importance.",
    summary:
      "A threshold crossing cannot by itself justify a CRO winner; effect, uncertainty, design, costs, guardrails, and transparent reporting remain necessary.",
    limitations:
      "General guidance; does not choose a single replacement method or fix invalid measurement.",
  }),
  s("LG-SRC-G6-008", "G6", {
    title: "RICE: Simple prioritization for product managers",
    authors: ["Sean McBride"],
    publisher: "Intercom",
    publication_date: "2018-01-05",
    canonical_url: "https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/",
    source_type: "PRACTITIONER_HEURISTIC",
    study_design: "FIRST_PARTY_PROCEDURAL_FRAMEWORK",
    sample: "Not applicable",
    exact_locators: [
      "RICE: Four factors",
      "How a RICE score is calculated",
      "How to use RICE scores effectively",
    ],
    source_priority: 6,
    notes:
      "Reach, impact, confidence, and effort structure relative prioritization; impact uses a subjective scale and dependencies can override rank.",
    summary:
      "RICE can make assumptions visible when ordering investigations, but its score is not an effect estimate, probability, or evidence that a test will work.",
    limitations:
      "No published predictive or causal validation; subjective inputs and arbitrary scales.",
  }),
];

const sources = sourcesWithNotes.map((source) => withoutKeys(source, ["summary", "limitations"]));
const sourceNotes = sourcesWithNotes.map((source) => ({
  note_id: source.source_id.replace("SRC", "NOTE"),
  source_id: source.source_id,
  source_version_id: source.source_version_id,
  research_pack: source.research_pack,
  note_type: "ORIGINAL_PARAPHRASE",
  note: source.summary,
  exact_locators: source.exact_locators,
  limitations: source.limitations,
  created_at: accessedAt,
}));

const sourceById = new Map(sourcesWithNotes.map((source) => [source.source_id, source]));
const c = (claim_id, research_pack, source_id, record) => ({
  claim_id,
  research_pack,
  statement: record.statement,
  claim_type: record.claim_type ?? "PROCEDURAL",
  memory_state: record.memory_state ?? "INDUSTRY_CANDIDATE",
  evidence_grade: record.evidence_grade,
  confidence: record.confidence,
  causal_strength: record.causal_strength ?? "NON_CAUSAL_PROCEDURAL",
  applicability: record.applicability,
  conditions: record.conditions,
  exceptions: record.exceptions,
  context: record.context,
  source_ids: [source_id],
  evidence_ids: [claim_id.replace("CLM", "EVD")],
  boundary_conditions: record.boundary_conditions,
  possible_lane_b_support: record.possible_lane_b_support ?? [],
  possible_lane_b_conflict: record.possible_lane_b_conflict ?? [],
  review_status: "NEEDS_HUMAN_EXPERT_REVIEW",
  _evidence_summary: record.evidence_summary,
  _locator: record.locator,
  _limitations: record.limitations,
});

const common = {
  G0: {
    applicability: { stages: ["RESEARCH_PLANNING"], business_types: ["ANY"] },
    context: { why: true, how_much: "METHOD_DEPENDENT", causal_proof: "METHOD_DEPENDENT" },
  },
  G1: {
    applicability: { stages: ["CUSTOMER_DISCOVERY"], business_types: ["ANY"] },
    context: { why: true, how_much: false, causal_proof: false },
  },
  G2: {
    applicability: {
      stages: ["LANDING_PAGE", "PRODUCT_COMPREHENSION"],
      business_types: ["ECOMMERCE", "SAAS", "LEAD_GENERATION"],
    },
    context: { why: true, how_much: false, causal_proof: false },
  },
  G3: {
    applicability: { stages: ["FORM", "CHECKOUT", "SIGNUP"], business_types: ["CONTEXT_SPECIFIC"] },
    context: { why: true, how_much: false, causal_proof: false },
  },
  G4: {
    applicability: {
      stages: ["ONBOARDING", "ACTIVATION"],
      business_types: ["SAAS", "APPS", "DIGITAL_SERVICES"],
    },
    context: { why: true, how_much: "LOCAL_MEASUREMENT", causal_proof: "EXPERIMENT_REQUIRED" },
  },
  G5: {
    applicability: {
      stages: ["DECISION_CONFIDENCE", "PURCHASE"],
      business_types: ["CONTEXT_SPECIFIC"],
    },
    context: { why: true, how_much: "LOCAL_MEASUREMENT", causal_proof: "EXPERIMENT_REQUIRED" },
  },
  G6: {
    applicability: { stages: ["CRO_DIAGNOSIS", "EXPERIMENTATION"], business_types: ["ANY"] },
    context: {
      why: "QUALITATIVE_FOLLOWUP",
      how_much: true,
      causal_proof: "VALID_CONTROLLED_DESIGN",
    },
  },
};
const base = (pack, extra = {}) => ({ ...common[pack], ...extra });

const claimsWithEvidence = [
  c(
    "LG-CLM-G0-001",
    "G0",
    "LG-SRC-G0-001",
    base("G0", {
      statement:
        "A diagnosis should combine direct observation, interviews, analytics, support evidence, and prior research rather than treat any one input as sufficient.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.82,
      conditions: [
        "The inputs refer to comparable user groups, tasks, product versions, and time windows.",
      ],
      exceptions: [
        "A severe accessibility, security, legal, or broken-function issue may be actionable before all inputs are collected.",
      ],
      boundary_conditions: ["Each input keeps its own sampling, measurement, and causal limit."],
      evidence_summary:
        "GOV.UK discovery guidance explicitly combines observation, interviews, analytics, support evidence, and prior research rather than treating them as interchangeable.",
    }),
  ),
  c(
    "LG-CLM-G0-002",
    "G0",
    "LG-SRC-G0-002",
    base("G0", {
      statement:
        "Small purposive qualitative rounds can expose recurring problems but cannot estimate population incidence from participant counts alone.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.8,
      conditions: ["Participants match the relevant user segment and recent task."],
      exceptions: ["A complete census or probability sample uses a different inference path."],
      boundary_conditions: [
        "Four to eight participants is a round heuristic, not a statistical threshold.",
      ],
      evidence_summary:
        "Recruitment guidance ties participant choice to target groups and warns that activity, time, place, and recruitment shape inclusion.",
    }),
  ),
  c(
    "LG-CLM-G0-003",
    "G0",
    "LG-SRC-G0-003",
    base("G0", {
      statement:
        "Survey wording, response options, order, and mode can change answers, so questionnaire design and pretesting are part of measurement validity.",
      claim_type: "FACT",
      memory_state: "FACT",
      evidence_grade: "SURVEY_DESCRIPTIVE",
      confidence: 0.86,
      causal_strength: "DESCRIPTIVE",
      conditions: [
        "The statement is scoped to survey responses and embedded wording or order tests.",
      ],
      exceptions: [
        "Randomizing order distributes some bias but does not remove interpretation problems.",
      ],
      boundary_conditions: ["Sound wording cannot repair sample-frame or nonresponse bias."],
      evidence_summary:
        "Pew’s method page summarizes questionnaire experiments and specific pretesting practices.",
    }),
  ),
  c(
    "LG-CLM-G0-004",
    "G0",
    "LG-SRC-G0-004",
    base("G0", {
      statement:
        "Stated future behavior should remain a hypothesis until checked against recent concrete behavior or revealed outcomes under real constraints.",
      evidence_grade: "REPEATED_OBSERVED_BEHAVIOR",
      confidence: 0.84,
      causal_strength: "ASSOCIATIONAL",
      conditions: ["A comparable revealed-behavior measure exists or can be collected."],
      exceptions: [
        "Observed behavior may reflect constraints rather than unconstrained preference.",
      ],
      boundary_conditions: ["The size of stated–revealed discrepancy is context-specific."],
      evidence_summary:
        "Linked stated and revealed blood-donation data showed persistent overprediction after questionnaire refinement.",
    }),
  ),
  c(
    "LG-CLM-G0-005",
    "G0",
    "LG-SRC-G0-001",
    base("G0", {
      statement:
        "Support, sales, and search-query evidence should be coded as selective observations that localize questions, not as representative proof of customer motivation.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.78,
      conditions: ["The source channel and eligibility to appear in it are recorded."],
      exceptions: [
        "A complete channel corpus can estimate rates within that channel when its denominator is known.",
      ],
      boundary_conditions: [
        "Help-seeking, sales qualification, and search behavior select different populations.",
      ],
      evidence_summary:
        "Discovery guidance treats service and support evidence as one input alongside direct user research and analytics.",
    }),
  ),
  c(
    "LG-CLM-G0-006",
    "G0",
    "LG-SRC-G0-003",
    base("G0", {
      statement:
        "A survey can estimate how selected respondents answer a well-defined question; it does not by itself prove future behavior or a product-change effect.",
      evidence_grade: "SURVEY_DESCRIPTIVE",
      confidence: 0.82,
      causal_strength: "DESCRIPTIVE",
      conditions: ["Sampling, weighting, response options, and mode are documented."],
      exceptions: ["Randomized question treatments can estimate wording effects on responses."],
      boundary_conditions: ["Stated intention and observed conversion are different outcomes."],
      evidence_summary:
        "Pew separates questionnaire design effects from sampling and emphasizes pretesting and clear constructs.",
    }),
  ),
  c(
    "LG-CLM-G0-007",
    "G0",
    "LG-SRC-G0-004",
    base("G0", {
      statement:
        "Triangulation should preserve disagreement between stated preference, observed behavior, analytics, and qualitative explanation instead of averaging them into one truth.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "REPEATED_OBSERVED_BEHAVIOR",
      confidence: 0.72,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["Evidence sources refer to comparable segments, tasks, and time windows."],
      exceptions: [
        "A known measurement defect can justify excluding one input with a recorded reason.",
      ],
      boundary_conditions: [
        "Different methods may be measuring different constructs rather than contradicting each other.",
      ],
      evidence_summary:
        "The stated–revealed study shows why divergent measures need mechanism and constraint analysis.",
    }),
  ),

  c(
    "LG-CLM-G1-001",
    "G1",
    "LG-SRC-G1-001",
    base("G1", {
      statement:
        "Interview questions should begin broadly, use neutral language, and probe specific recent episodes before asking for interpretation or preference.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.86,
      conditions: [
        "The interview seeks language, circumstances, objections, or hypothesis inputs.",
      ],
      exceptions: ["Sensitive topics may require a different order and trained safeguarding."],
      boundary_conditions: ["Moderator tone, status, and follow-up choices can influence answers."],
      evidence_summary:
        "GOV.UK recommends broad neutral prompts, real examples, a tested discussion guide, and flexible follow-up.",
    }),
  ),
  c(
    "LG-CLM-G1-002",
    "G1",
    "LG-SRC-G1-001",
    base("G1", {
      statement:
        "A customer quote is evidence that one participant said something in context, not a universal statement about a segment.",
      evidence_grade: "STRUCTURED_QUALITATIVE",
      confidence: 0.85,
      causal_strength: "DESCRIPTIVE",
      conditions: [
        "The quote retains participant segment, question context, date, and exact recording locator.",
      ],
      exceptions: [
        "Repeated coded evidence can strengthen a theme without becoming a prevalence estimate.",
      ],
      boundary_conditions: ["Quotes are vulnerable to selection, recall, and presentation bias."],
      evidence_summary:
        "Interview guidance frames interviews as deep understanding of specific users rather than population estimation.",
    }),
  ),
  c(
    "LG-CLM-G1-003",
    "G1",
    "LG-SRC-G1-002",
    base("G1", {
      statement:
        "Moderated usability testing is suited to observing where a participant becomes confused, unable, or uncertain while attempting a realistic task.",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.86,
      conditions: ["Tasks are relevant, believable, goal-based, and do not reveal the answer."],
      exceptions: ["Prototype limitations or dummy data can hide real-world dependencies."],
      boundary_conditions: [
        "Observed task failure does not estimate funnel prevalence or conversion impact.",
      ],
      evidence_summary:
        "GOV.UK describes direct task observation and neutral follow-up across alpha, beta, and live services.",
    }),
  ),
  c(
    "LG-CLM-G1-004",
    "G1",
    "LG-SRC-G1-003",
    base("G1", {
      statement:
        "Support-ticket analysis should define an objective and taxonomy, reconcile coding across reviewers, monitor a denominator-aware trend, and trigger complementary user research.",
      evidence_grade: "PASSIVE_BEHAVIORAL",
      confidence: 0.74,
      conditions: [
        "Ticket eligibility, product version, severity, and active-user denominator are available.",
      ],
      exceptions: [
        "Urgent safety or compliance signals can require action before prevalence is estimated.",
      ],
      boundary_conditions: [
        "A ticket decline may reflect lower usage or channel substitution rather than improvement.",
      ],
      evidence_summary:
        "The GDS case documents shared taxonomy work, recurring tagging, trend review, and usability follow-up.",
    }),
  ),
  c(
    "LG-CLM-G1-005",
    "G1",
    "LG-SRC-G1-004",
    base("G1", {
      statement:
        "Research saturation should specify whether the goal is broad code coverage or deep understanding of meaning.",
      evidence_grade: "STRUCTURED_QUALITATIVE",
      confidence: 0.83,
      conditions: [
        "Sampling, codebook, participant heterogeneity, and data richness are documented.",
      ],
      exceptions: [
        "Safety-critical or rare segments may require deliberate continued sampling after common themes repeat.",
      ],
      boundary_conditions: ["One study’s interview count is not a universal stopping rule."],
      evidence_summary:
        "The empirical study found broad codes earlier than rich meaning and identified context-dependent thresholds.",
    }),
  ),
  c(
    "LG-CLM-G1-006",
    "G1",
    "LG-SRC-G0-002",
    base("G1", {
      statement:
        "Win/loss, churn, and lost-customer interviews need explicit selection records because reachable respondents may differ from silent nonrespondents.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.76,
      conditions: ["Outcome status, segment, recency, and contact eligibility are preserved."],
      exceptions: ["A full census attempt can reduce but not eliminate nonresponse bias."],
      boundary_conditions: [
        "Emotion and post-hoc rationalization can change accounts after a decision.",
      ],
      evidence_summary:
        "Participant guidance warns that recruitment route, availability, and repeated participation shape the sample.",
    }),
  ),
  c(
    "LG-CLM-G1-007",
    "G1",
    "LG-SRC-G1-001",
    base("G1", {
      statement:
        "A practical interview sequence is context and recent behavior, then task or decision detail, then obstacles and alternatives, and only then evaluation or hypothetical ideas.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.74,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["The sequence is piloted and adapted for the participant and topic."],
      exceptions: ["Urgent event reconstruction may start with a specific incident."],
      boundary_conditions: [
        "Ordering can prime later answers, so the guide and deviations must be retained.",
      ],
      evidence_summary:
        "GOV.UK recommends a logical topic flow, broad starters, real examples, and follow-up questions.",
    }),
  ),

  c(
    "LG-CLM-G2-001",
    "G2",
    "LG-SRC-G2-001",
    base("G2", {
      statement:
        "Landing-page exits can reflect weak match between visitor intent and the page’s information scent, not only visual design quality.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "EXPERT_HEURISTIC",
      confidence: 0.68,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: [
        "Traffic intent, query, audience, offer, device, and page promise can be segmented.",
      ],
      exceptions: [
        "A severe functional or accessibility defect can be actionable before message research.",
      ],
      boundary_conditions: [
        "Bounce definitions and single-page journeys vary; some successful visits end without another event.",
      ],
      evidence_summary:
        "Information-foraging theory explains navigation as expected relevance relative to extraction effort.",
    }),
  ),
  c(
    "LG-CLM-G2-002",
    "G2",
    "LG-SRC-G2-001",
    base("G2", {
      statement:
        "CTA and link labels should describe the destination or consequence closely enough for the intended user to predict the next step.",
      evidence_grade: "EXPERT_HEURISTIC",
      confidence: 0.72,
      conditions: ["The intended task and next-step consequence are known."],
      exceptions: ["Very familiar low-risk controls can rely on established conventions."],
      boundary_conditions: [
        "Label comprehension must be tested across language, device, and accessibility needs.",
      ],
      evidence_summary:
        "Information-scent cues include link wording and the visible promise of relevant information.",
    }),
  ),
  c(
    "LG-CLM-G2-003",
    "G2",
    "LG-SRC-G2-002",
    base("G2", {
      statement:
        "Product-page comprehension problems can be discovered through task observation and benchmarked patterns, but a page-level redesign still requires a local hypothesis and outcome measure.",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.78,
      conditions: ["The product, user task, page type, and issue locator are comparable."],
      exceptions: [
        "Accessibility violations and broken functionality have independent remediation duties.",
      ],
      boundary_conditions: [
        "Ecommerce product-page evidence does not transfer automatically to SaaS or lead-generation landing pages.",
      ],
      evidence_summary:
        "Baymard reports thousands of observed product-page issues across a large mixed-method ecommerce program.",
    }),
  ),
  c(
    "LG-CLM-G2-004",
    "G2",
    "LG-SRC-G2-002",
    base("G2", {
      statement:
        "Comparison friction is a distinct diagnosis when users understand individual options but cannot evaluate tradeoffs across them.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.7,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["Users face multiple plausible options with meaningful attributes."],
      exceptions: ["A single simple offer may not need a comparison tool."],
      boundary_conditions: [
        "Additional comparison detail can add cognitive load when attributes are not decision-relevant.",
      ],
      evidence_summary:
        "Baymard’s product-page program records comprehension, product-fit, and comparison problems as separate issue classes.",
    }),
  ),
  c(
    "LG-CLM-G2-005",
    "G2",
    "LG-SRC-G2-001",
    base("G2", {
      statement:
        "Message clarity should be tested as comprehension of who the offer is for, what outcome it enables, what commitment follows, and why the next action is relevant.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "EXPERT_HEURISTIC",
      confidence: 0.67,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["Target segment and acquisition promise are explicit."],
      exceptions: [
        "Complex or regulated services may need layered detail rather than one compressed message.",
      ],
      boundary_conditions: [
        "A clear message can reveal product or pricing mismatch rather than solve conversion.",
      ],
      evidence_summary:
        "Information scent depends on the match between cues, expected value, and extraction cost.",
    }),
  ),

  c(
    "LG-CLM-G3-001",
    "G3",
    "LG-SRC-G3-002",
    base("G3", {
      statement:
        "Field necessity and perceived effort are more diagnostic than field count alone; shorter is not a universal form objective.",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.8,
      conditions: [
        "The form’s job, fulfillment, legal, qualification, and downstream data needs are explicit.",
      ],
      exceptions: [
        "Removing a redundant field is still a low-risk candidate when no downstream consumer requires it.",
      ],
      boundary_conditions: [
        "Ecommerce, lead-generation, and SaaS-signup forms optimize different outcomes.",
      ],
      evidence_summary:
        "Baymard distinguishes field burden from step count and notes that error recovery and required information also matter.",
    }),
  ),
  c(
    "LG-CLM-G3-002",
    "G3",
    "LG-SRC-G3-003",
    base("G3", {
      statement:
        "In ecommerce checkout, guest access, visible total cost, shipping expectations, and payment consequences should be investigated before cosmetic optimization.",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.8,
      conditions: ["The journey is an ecommerce purchase with shipping or payment."],
      exceptions: [
        "Regulated, age-restricted, subscription, fraud-sensitive, or membership products can require accounts or checks.",
      ],
      boundary_conditions: [
        "Source-reported abandonment percentages are descriptive and market-specific.",
      ],
      possible_lane_b_conflict: ["LB-CLM-B4-003", "LB-CLM-B4-005"],
      evidence_summary:
        "Baymard synthesizes checkout observations and surveys on guest visibility, costs, redirects, errors, and mobile input.",
    }),
  ),
  c(
    "LG-CLM-G3-003",
    "G3",
    "LG-SRC-G3-004",
    base("G3", {
      statement:
        "Recoverable form errors preserve valid input, identify the affected field, explain how to fix it, and keep server-side validation authoritative.",
      evidence_grade: "REGULATORY_OR_STANDARDS",
      confidence: 0.86,
      conditions: ["A submission can fail validation without creating unsafe state."],
      exceptions: ["Security-sensitive fields may require deliberate non-persistence."],
      boundary_conditions: [
        "Validation timing needs task, device, browser, and assistive-technology testing.",
      ],
      evidence_summary:
        "GOV.UK’s validation pattern requires retained answers, a focused summary, adjacent errors, and server-side checks.",
    }),
  ),
  c(
    "LG-CLM-G3-004",
    "G3",
    "LG-SRC-G3-005",
    base("G3", {
      statement:
        "Programmatic labels, grouped controls, clear instructions, perceivable status, and specific errors are accessibility requirements across form types.",
      claim_type: "FACT",
      memory_state: "FACT",
      evidence_grade: "REGULATORY_OR_STANDARDS",
      confidence: 0.88,
      causal_strength: "REGULATORY_REQUIREMENT",
      conditions: ["The interface collects user input on the web."],
      exceptions: ["Exact implementation can vary while meeting the applicable WCAG criterion."],
      boundary_conditions: [
        "Accessibility conformance does not by itself prove a conversion effect.",
      ],
      evidence_summary:
        "The W3C Forms Tutorial maps these practices to WCAG success criteria and multiple access needs.",
    }),
  ),
  c(
    "LG-CLM-G3-005",
    "G3",
    "LG-SRC-G3-006",
    base("G3", {
      statement:
        "In one controlled registration-form study, a bundled guideline treatment improved completion time, submission attempts, eye movements, and satisfaction.",
      claim_type: "OBSERVATION",
      memory_state: "OBSERVATION",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.76,
      causal_strength: "CAUSAL_CONTEXTUAL",
      conditions: [
        "The claim remains scoped to the tested German newspaper registration tasks and bundled treatment.",
      ],
      exceptions: ["Individual guideline effects and real conversion were not isolated."],
      boundary_conditions: [
        "Do not transfer the measured usability effect to checkout, SaaS activation, or lead quality without testing.",
      ],
      evidence_summary:
        "The CHI study reports controlled eye-tracking and task outcomes for three improved forms.",
    }),
  ),
  c(
    "LG-CLM-G3-006",
    "G3",
    "LG-SRC-G3-001",
    base("G3", {
      statement:
        "Checkout action labels should distinguish navigation from commitment, especially when the next click may place an order or charge a payment method.",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.78,
      conditions: ["The action changes purchase or payment state."],
      exceptions: [
        "A standard label may be sufficient when consequence is universally understood and tested.",
      ],
      boundary_conditions: [
        "Label clarity is a task-comprehension hypothesis, not a guaranteed conversion lift.",
      ],
      evidence_summary:
        "Baymard observed participant uncertainty around a generic forward label in checkout.",
    }),
  ),
  c(
    "LG-CLM-G3-007",
    "G3",
    "LG-SRC-G3-003",
    base("G3", {
      statement:
        "Coupon fields should be evaluated for both discoverability by eligible users and distraction or deal-seeking by ineligible users.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.68,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["Coupon eligibility and redemption behavior can be segmented."],
      exceptions: ["Coupon entry may be contractually central in partner or employee programs."],
      boundary_conditions: [
        "Hiding a field can increase support demand or block legitimate redemption.",
      ],
      evidence_summary:
        "Baymard treats coupon presentation as one checkout friction pattern within a larger task and cost context.",
    }),
  ),
  c(
    "LG-CLM-G3-008",
    "G3",
    "LG-SRC-G3-004",
    base("G3", {
      statement:
        "Validation while typing or on blur should remain a testable timing choice rather than a universal best practice.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "REGULATORY_OR_STANDARDS",
      confidence: 0.72,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: [
        "The team can test error prevention, interruption, accessibility, and completion outcomes.",
      ],
      exceptions: [
        "Immediate safety or format constraints may justify earlier feedback when implemented accessibly.",
      ],
      boundary_conditions: [
        "GOV.UK defaults to submit-time validation while other UX guidance sometimes favors post-field feedback.",
      ],
      evidence_summary:
        "The GOV.UK pattern cautions against blur or typing validation unless research demonstrates a need.",
    }),
  ),

  c(
    "LG-CLM-G4-001",
    "G4",
    "LG-SRC-G4-001",
    base("G4", {
      statement:
        "In tested app-adoption experiments, wording, conventional visual cues, and decision grouping changed feature enablement and completion.",
      claim_type: "OBSERVATION",
      memory_state: "OBSERVATION",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.82,
      causal_strength: "CAUSAL_CONTEXTUAL",
      conditions: [
        "The claim remains scoped to tested mobile app-like contexts and enablement outcomes.",
      ],
      exceptions: [
        "High-risk, regulated, privacy-sensitive, or culturally different contexts may reverse the tradeoff.",
      ],
      boundary_conditions: [
        "Enablement is not durable retention, comprehension, consent quality, or user welfare.",
      ],
      possible_lane_b_support: ["LB-CLM-B4-001", "LB-CLM-B4-002"],
      possible_lane_b_conflict: ["LB-CLM-B4-001"],
      evidence_summary:
        "Six preregistered studies and a large field A/B reported uptake differences across choice-architecture treatments.",
    }),
  ),
  c(
    "LG-CLM-G4-002",
    "G4",
    "LG-SRC-G4-002",
    base("G4", {
      statement:
        "Proactive education is appropriate to investigate when new users fail because setup knowledge or feature understanding is missing.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.75,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: [
        "The product can identify a knowledge barrier and track support, usage, activation, and retained value.",
      ],
      exceptions: [
        "A tour cannot repair a weak product, irrelevant use case, or pricing mismatch.",
      ],
      boundary_conditions: [
        "One cloud-provider intervention was short-lived and does not validate generic tours or checklists.",
      ],
      evidence_summary:
        "A cloud-provider field experiment found early differences in churn, support questions, and usage after basic-feature guidance.",
    }),
  ),
  c(
    "LG-CLM-G4-003",
    "G4",
    "LG-SRC-G4-003",
    base("G4", {
      statement:
        "Identity, permission, and verification requests should be staged according to risk and the natural point where the information becomes necessary.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.8,
      conditions: ["Legal basis, fraud risk, service risk, and assurance level are documented."],
      exceptions: ["High-risk or regulated services may require stronger checks before any use."],
      boundary_conditions: [
        "Delayed verification is a procedural option, not a universal conversion rule.",
      ],
      possible_lane_b_support: ["LB-CLM-B4-003", "LB-CLM-B4-005"],
      evidence_summary:
        "GOV.UK allows identity confidence to build across natural interaction points according to service risk.",
    }),
  ),
  c(
    "LG-CLM-G4-004",
    "G4",
    "LG-SRC-G4-001",
    base("G4", {
      statement:
        "Activation should be defined as a meaningful value-related behavior, not merely account creation, tutorial completion, or feature enablement.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.74,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: [
        "The activation event has a documented relationship to later value that can be checked by cohort.",
      ],
      exceptions: ["A compliance or setup milestone may still be a necessary operational metric."],
      boundary_conditions: [
        "Choice architecture can move shallow enablement without proving downstream benefit.",
      ],
      possible_lane_b_support: ["LB-CLM-B4-002"],
      evidence_summary:
        "The app-adoption experiments measure enablement and completion and explicitly leave longer-term value unresolved.",
    }),
  ),
  c(
    "LG-CLM-G4-005",
    "G4",
    "LG-SRC-G4-002",
    base("G4", {
      statement:
        "Onboarding interventions should measure time-to-value, activation quality, support demand, retention, and revenue rather than declaring success from first-session completion alone.",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.78,
      conditions: ["Cohort outcomes mature long enough to detect downstream tradeoffs."],
      exceptions: [
        "A safety-critical setup completion can be a primary outcome with different guardrails.",
      ],
      boundary_conditions: [
        "Early education effects can decay and usage can diverge from retained value.",
      ],
      possible_lane_b_support: ["LB-CLM-B4-002", "LB-CLM-B4-006"],
      evidence_summary:
        "The cloud education study reports multiple early and eight-month outcomes and notes effect decay.",
    }),
  ),
  c(
    "LG-CLM-G4-006",
    "G4",
    "LG-SRC-G4-001",
    base("G4", {
      statement:
        "Onboarding personalization should be tested against a strong simple baseline and include comprehension, consent, and segment-stability guardrails.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.72,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["Segments are pre-specified and treatment assignment is valid."],
      exceptions: [
        "A mandatory accessibility or risk adaptation can be personalized without a conversion experiment.",
      ],
      boundary_conditions: [
        "More integrated or personalized choice architecture can hide enabled features or overfit transient behavior.",
      ],
      possible_lane_b_support: ["LB-CLM-B4-007", "LB-CLM-B4-008"],
      evidence_summary:
        "App-choice experiments show heterogeneous choice-architecture effects and explicit awareness and ethics limits.",
    }),
  ),

  c(
    "LG-CLM-G5-001",
    "G5",
    "LG-SRC-G5-001",
    base("G5", {
      statement:
        "Participants used negative reviews to assess product fit and the authenticity of positive evidence; removing all negative reviews is therefore an untested trust risk.",
      claim_type: "OBSERVATION",
      memory_state: "OBSERVATION",
      evidence_grade: "MODERATED_USABILITY",
      confidence: 0.76,
      causal_strength: "DESCRIPTIVE",
      conditions: [
        "Reviews are authentic, relevant, and shown in an ecommerce product-evaluation context.",
      ],
      exceptions: [
        "Abusive, fraudulent, irrelevant, or privacy-violating content requires governed moderation.",
      ],
      boundary_conditions: [
        "Observed review use does not prove purchase causality and company responses can backfire.",
      ],
      evidence_summary:
        "Baymard participants sought negative reviews and used company responses as product and retailer signals.",
    }),
  ),
  c(
    "LG-CLM-G5-002",
    "G5",
    "LG-SRC-G5-002",
    base("G5", {
      statement:
        "Review valence, usefulness, credibility, rating, expertise, and volume were associated with purchase intention across a heterogeneous evidence base.",
      claim_type: "FACT",
      memory_state: "FACT",
      evidence_grade: "REPEATED_OBSERVED_BEHAVIOR",
      confidence: 0.74,
      causal_strength: "ASSOCIATIONAL",
      conditions: ["The claim is limited to pooled associations in the reviewed studies."],
      exceptions: [
        "Observed purchase, B2B, SaaS, subscriptions, and regulated decisions may differ.",
      ],
      boundary_conditions: [
        "Very high heterogeneity prevents a universal effect size or more-is-better rule.",
      ],
      evidence_summary:
        "The meta-analysis included 156 articles and reported positive pooled associations with I-squared roughly 91–98%.",
    }),
  ),
  c(
    "LG-CLM-G5-003",
    "G5",
    "LG-SRC-G5-003",
    base("G5", {
      statement:
        "In one online-retail field experiment, a third-party assurance seal increased purchase-conversion likelihood.",
      claim_type: "OBSERVATION",
      memory_state: "OBSERVATION",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.76,
      causal_strength: "CAUSAL_CONTEXTUAL",
      conditions: [
        "The seal, retailer, placement, and customer familiarity resemble the tested setting.",
      ],
      exceptions: ["Unknown, irrelevant, or excessive badges may add clutter or suspicion."],
      boundary_conditions: [
        "One retailer and seal provider do not validate universal security messaging.",
      ],
      evidence_summary:
        "A randomized field experiment covered 9,098 shopping sessions at one retailer.",
    }),
  ),
  c(
    "LG-CLM-G5-004",
    "G5",
    "LG-SRC-G5-004",
    base("G5", {
      statement:
        "Fake reviews, sentiment-conditioned incentives, undisclosed insider testimonials, review suppression, and fake influence indicators violate the cited US FTC rule.",
      claim_type: "FACT",
      memory_state: "FACT",
      evidence_grade: "REGULATORY_OR_STANDARDS",
      confidence: 0.89,
      causal_strength: "REGULATORY_REQUIREMENT",
      conditions: ["The conduct falls within the current rule’s US scope."],
      exceptions: ["Exact application and non-US duties require current legal review."],
      boundary_conditions: ["Compliance is mandatory but does not guarantee trust or conversion."],
      evidence_summary:
        "The FTC final-rule summary lists the prohibited review and testimonial categories.",
    }),
  ),
  c(
    "LG-CLM-G5-005",
    "G5",
    "LG-SRC-G5-005",
    base("G5", {
      statement:
        "The FTC’s broadened 2024 Negative Option Rule was vacated, and the agency restored the pre-2024 federal rule text in February 2026.",
      claim_type: "FACT",
      memory_state: "FACT",
      evidence_grade: "REGULATORY_OR_STANDARDS",
      confidence: 0.89,
      causal_strength: "REGULATORY_REQUIREMENT",
      conditions: [
        "The statement is limited to the cited US federal rulemaking status as checked on 2026-08-23.",
      ],
      exceptions: [
        "Other federal statutes, state laws, contracts, and later rulemaking may impose separate subscription duties.",
      ],
      boundary_conditions: [
        "Do not cite the vacated 2024 click-to-cancel provisions as current federal law; obtain current jurisdiction-specific legal review.",
      ],
      possible_lane_b_support: ["LB-CLM-B4-015"],
      evidence_summary:
        "The February 2026 Federal Register final rule states that the court vacated the 2024 amendments and recodifies the earlier rule text.",
    }),
  ),
  c(
    "LG-CLM-G5-006",
    "G5",
    "LG-SRC-G5-002",
    base("G5", {
      statement:
        "Social proof should match the user’s decision risk, product category, segment, and evidence need instead of maximizing proof quantity.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "REPEATED_OBSERVED_BEHAVIOR",
      confidence: 0.7,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["The proof is authentic and relevant to the claim and target user."],
      exceptions: [
        "Regulated claims may require specified substantiation rather than customer testimony.",
      ],
      boundary_conditions: [
        "High heterogeneity and intention outcomes limit transfer across low-price, high-risk, B2B, subscription, and regulated contexts.",
      ],
      evidence_summary:
        "The meta-analysis reports different review-factor associations and substantial cultural and product moderators.",
    }),
  ),
  c(
    "LG-CLM-G5-007",
    "G5",
    "LG-SRC-G5-003",
    base("G5", {
      statement:
        "Trust signals are most plausible to test when uncertainty is localized and the signal’s issuer, meaning, and relevance are understood by the segment.",
      claim_type: "HYPOTHESIS",
      memory_state: "HYPOTHESIS",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.72,
      causal_strength: "HYPOTHESIS_GENERATING",
      conditions: ["Qualitative evidence indicates uncertainty that the signal could resolve."],
      exceptions: [
        "Mandatory security and privacy disclosures should not wait for a conversion hypothesis.",
      ],
      boundary_conditions: [
        "Brand familiarity, purchase risk, category, placement, and seal credibility can change the response.",
      ],
      evidence_summary:
        "The assurance-seal field study is contextual evidence for uncertainty reduction, not a generic badge rule.",
    }),
  ),

  c(
    "LG-CLM-G6-001",
    "G6",
    "LG-SRC-G6-001",
    base("G6", {
      statement:
        "A valid randomized online experiment can estimate a tested treatment’s causal effect for its assigned population, outcome, and time window.",
      claim_type: "FACT",
      memory_state: "FACT",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.88,
      causal_strength: "CAUSAL_CONTEXTUAL",
      conditions: ["Assignment, exposure, telemetry, analysis, and outcome definitions are valid."],
      exceptions: [
        "Interference, attrition, sample-ratio mismatch, instrumentation defects, or protocol changes can invalidate inference.",
      ],
      boundary_conditions: [
        "The experiment identifies which treatment differed and by how much, not the participant’s motivation.",
      ],
      possible_lane_b_support: ["LB-CLM-B0-002"],
      evidence_summary:
        "The peer-reviewed guide defines randomized web experiments and their inferential and operational requirements.",
    }),
  ),
  c(
    "LG-CLM-G6-002",
    "G6",
    "LG-SRC-G6-002",
    base("G6", {
      statement:
        "A sample-ratio mismatch is a measurement-integrity warning that blocks causal interpretation until assignment, telemetry, processing, triggering, and filtering are diagnosed.",
      evidence_grade: "REPEATED_OBSERVED_BEHAVIOR",
      confidence: 0.86,
      conditions: [
        "Observed allocation materially differs from configured allocation beyond chance under the stated check.",
      ],
      exceptions: ["The mismatch does not identify its own root cause or direction of bias."],
      boundary_conditions: [
        "Not every tracking or selection defect produces a sample-ratio mismatch.",
      ],
      evidence_summary:
        "The KDD taxonomy documents lifecycle failure modes and multi-company diagnostic rules.",
    }),
  ),
  c(
    "LG-CLM-G6-003",
    "G6",
    "LG-SRC-G6-003",
    base("G6", {
      statement:
        "Experiment monitoring and stopping must use a pre-specified fixed-horizon rule or a valid sequential method; ordinary p-values are not safe under optional stopping.",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.88,
      conditions: [
        "The inferential method’s assumptions and decision rule are implemented as specified.",
      ],
      exceptions: [
        "Safety stopping can override efficacy inference and should be recorded separately.",
      ],
      boundary_conditions: [
        "Sequential validity does not fix bad metrics, assignment, or telemetry.",
      ],
      evidence_summary:
        "Always-valid p-values and intervals preserve error control at data-dependent stopping times under their assumptions.",
    }),
  ),
  c(
    "LG-CLM-G6-004",
    "G6",
    "LG-SRC-G6-004",
    base("G6", {
      statement:
        "Traffic sufficiency depends on effect size, variance, trigger rate, allocation, and valid exposure, not raw visitor count alone.",
      evidence_grade: "CONTROLLED_BEHAVIORAL",
      confidence: 0.84,
      conditions: [
        "The primary estimand and minimum decision-relevant effect are defined before sizing.",
      ],
      exceptions: [
        "A severe harm or instrumentation defect can stop a test before the planned sample.",
      ],
      boundary_conditions: [
        "Variance reduction helps only under pre-treatment and stability assumptions and cannot rescue invalid data.",
      ],
      possible_lane_b_support: ["LB-CLM-B1-001"],
      evidence_summary:
        "CUPED research explains effective sample under triggering and validated pre-experiment variance reduction in Bing experiments.",
    }),
  ),
  c(
    "LG-CLM-G6-005",
    "G6",
    "LG-SRC-G6-005",
    base("G6", {
      statement:
        "Before recommending a CRO test, verify data quality, localize the complete funnel by segment, define a primary overall-value metric, and specify guardrails and delayed outcomes.",
      evidence_grade: "REPEATED_OBSERVED_BEHAVIOR",
      confidence: 0.84,
      conditions: ["Events, denominators, segment definitions, and cohort windows are stable."],
      exceptions: [
        "Mandatory accessibility, legal, security, or broken-function fixes do not require a conversion experiment.",
      ],
      boundary_conditions: [
        "Local metric movement can diverge from retention, satisfaction, revenue, or margin.",
      ],
      possible_lane_b_support: ["LB-CLM-B0-004", "LB-CLM-B1-003", "LB-CLM-B4-015"],
      evidence_summary:
        "The Dirty Dozen paper orders data quality, OEC, guardrails, diagnostics, full funnels, and delayed outcomes.",
    }),
  ),
  c(
    "LG-CLM-G6-006",
    "G6",
    "LG-SRC-G6-006",
    base("G6", {
      statement:
        "A diagnostic hypothesis should state the proposed change, expected user or business benefit, and why the observed evidence makes that relationship plausible.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.8,
      conditions: [
        "The hypothesis includes a metric, segment, time window, and disconfirmation condition before launch.",
      ],
      exceptions: ["Exploratory qualitative research can precede a fully testable hypothesis."],
      boundary_conditions: [
        "A well-written hypothesis is not evidence that the mechanism is true.",
      ],
      evidence_summary:
        "GOV.UK’s measurement guidance uses a change-benefit-because form before selecting metrics.",
    }),
  ),
  c(
    "LG-CLM-G6-007",
    "G6",
    "LG-SRC-G6-007",
    base("G6", {
      statement:
        "Statistical significance alone is insufficient to select a CRO winner or justify scale.",
      evidence_grade: "AUTHORITATIVE_METHOD_GUIDANCE",
      confidence: 0.89,
      conditions: ["A decision uses inferential statistics."],
      exceptions: [
        "A pre-registered threshold can be one input alongside effect, uncertainty, costs, and guardrails.",
      ],
      boundary_conditions: [
        "Business importance, attribution quality, and downstream harm are separate from a p-value.",
      ],
      possible_lane_b_support: ["LB-CLM-B0-004"],
      evidence_summary:
        "The ASA statement separates p-values from effect magnitude, importance, and hypothesis truth.",
    }),
  ),
  c(
    "LG-CLM-G6-008",
    "G6",
    "LG-SRC-G6-008",
    base("G6", {
      statement:
        "RICE, ICE, PIE, and similar scores may structure prioritization assumptions but are not effect estimates, probabilities, or causal evidence.",
      evidence_grade: "EXPERT_HEURISTIC",
      confidence: 0.78,
      conditions: [
        "Inputs, scales, dependencies, risk, and evidence quality remain visible for human review.",
      ],
      exceptions: [
        "A deterministic score can still provide a consistent queue when its limitations are accepted.",
      ],
      boundary_conditions: [
        "Subjective impact and confidence inputs can create pseudo-precision and must be revisited after evidence changes.",
      ],
      evidence_summary:
        "Intercom describes RICE’s subjective impact scale and explicitly allows dependencies and table stakes to override rank.",
    }),
  ),
];

const claims = claimsWithEvidence.map((claim) =>
  withoutKeys(claim, ["_evidence_summary", "_locator", "_limitations"]),
);
const evidence = claimsWithEvidence.map((claim) => {
  const source = sourceById.get(claim.source_ids[0]);
  return {
    evidence_id: claim.evidence_ids[0],
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    relationship: "SUPPORTS",
    exact_locator: claim._locator ?? source.exact_locators[0],
    evidence_summary: claim._evidence_summary,
    observed_or_inferred: ["FACT", "OBSERVATION"].includes(claim.claim_type)
      ? "SOURCE_PARAPHRASE"
      : "ORIGINAL_SCOPED_SYNTHESIS",
    causal_strength: claim.causal_strength,
    methodological_limitations: [claim._limitations ?? source.limitations],
    rights_check_passed: true,
    verification_status: "PRIMARY_OR_AUTHORITATIVE_SOURCE_AND_LOCATOR_VERIFIED",
  };
});

const methods = [
  {
    method_id: "LG-MTH-001",
    method: "Customer or problem interviews",
    best_for: ["Language, circumstances, objections, motivations, alternatives, and hypotheses"],
    weak_for: ["Population rates, price elasticity, future behavior, and causal effects"],
    sample_requirements:
      "Purposive participants from the relevant segment and recent behavior; continue rounds until the required depth is reached.",
    common_biases: [
      "Recall",
      "social desirability",
      "leading questions",
      "interviewer influence",
      "selection",
      "post-hoc rationalization",
    ],
    execution_notes: [
      "Begin broad",
      "probe a recent specific episode",
      "separate observation from interpretation",
      "retain guide and exact notes",
    ],
    output_type: "CODED_QUALITATIVE_OBSERVATIONS_AND_HYPOTHESES",
    causal_strength: "HYPOTHESIS_GENERATING",
    recommended_followup: [
      "Observed task research",
      "segment analytics",
      "survey or controlled experiment depending on the question",
    ],
  },
  {
    method_id: "LG-MTH-002",
    method: "Lost-customer, churn, and win/loss interviews",
    best_for: [
      "Decision narratives, objections, switching context, and language from outcome-defined groups",
    ],
    weak_for: ["Population prevalence, causal attribution, and price-response curves"],
    sample_requirements:
      "Outcome status, segment, recency, eligibility, response rate, and silent nonrespondents must be recorded.",
    common_biases: [
      "Nonresponse",
      "post-hoc rationalization",
      "emotion",
      "sales framing",
      "survivorship",
    ],
    execution_notes: [
      "Ask about the decision timeline and alternatives",
      "compare outcome groups without treating them as randomized",
    ],
    output_type: "SEGMENTED_DECISION_THEMES_AND_HYPOTHESES",
    causal_strength: "HYPOTHESIS_GENERATING",
    recommended_followup: [
      "Cohort comparison",
      "behavioral logs",
      "offer or pricing experiment when ethical and feasible",
    ],
  },
  {
    method_id: "LG-MTH-003",
    method: "Moderated usability testing",
    best_for: ["Task-level confusion, inability, uncertainty, comprehension, and error recovery"],
    weak_for: ["Population incidence and conversion-effect estimation"],
    sample_requirements:
      "Small purposive rounds with realistic tasks, relevant users, and deliberate inclusion of high-risk or accessibility segments.",
    common_biases: [
      "Task framing",
      "think-aloud reactivity",
      "prototype fidelity",
      "moderator influence",
      "convenience recruitment",
    ],
    execution_notes: [
      "Use believable goals",
      "avoid hinting",
      "stay mostly quiet",
      "record observable behavior separately from participant explanation",
    ],
    output_type: "TASK_OBSERVATIONS_AND_FRICTION_HYPOTHESES",
    causal_strength: "HYPOTHESIS_GENERATING",
    recommended_followup: [
      "Telemetry prevalence check",
      "accessibility audit",
      "controlled change when business effect is uncertain",
    ],
  },
  {
    method_id: "LG-MTH-004",
    method: "Unmoderated task testing or usability benchmarking",
    best_for: [
      "Task success, time, error rate, and comparison across stable versions at larger sample",
    ],
    weak_for: ["Deep motivation and unprompted context"],
    sample_requirements:
      "Tasks, success criteria, device mix, recruitment, exclusions, and benchmark comparability must be pre-specified.",
    common_biases: [
      "Artificial tasks",
      "self-selection",
      "device mismatch",
      "bots",
      "learning effects",
    ],
    execution_notes: [
      "Use relevant tasks",
      "retain task wording",
      "combine outcomes with selective qualitative follow-up",
    ],
    output_type: "TASK_PERFORMANCE_DISTRIBUTIONS",
    causal_strength: "DESCRIPTIVE_ONLY",
    recommended_followup: [
      "Moderated sessions for WHY",
      "randomized interface experiment for causal effect",
    ],
  },
  {
    method_id: "LG-MTH-005",
    method: "Surveys",
    best_for: [
      "Structured self-report, awareness, recall, attitudes, reasons, and rates within a defensible sample frame",
    ],
    weak_for: ["Future behavior and product-change causality"],
    sample_requirements:
      "Define population, frame, mode, response rate, weighting, instrument pretest, and uncertainty; sample size follows the estimand and precision need.",
    common_biases: [
      "Wording",
      "order",
      "nonresponse",
      "coverage",
      "acquiescence",
      "social desirability",
      "hypothetical bias",
    ],
    execution_notes: [
      "Ask one clear concept",
      "pilot response categories",
      "randomize order where useful",
      "do not equate intention with behavior",
    ],
    output_type: "WEIGHTED_OR_UNWEIGHTED_SELF_REPORT_ESTIMATES",
    causal_strength: "DESCRIPTIVE_ONLY",
    recommended_followup: [
      "Revealed behavior",
      "qualitative explanation",
      "randomized intervention",
    ],
  },
  {
    method_id: "LG-MTH-006",
    method: "Session recordings",
    best_for: [
      "Repeated visible interaction sequences, error paths, rage clicks, and candidate friction",
    ],
    weak_for: [
      "Motivation, off-screen context, prevalence without sampling rules, and causal effect",
    ],
    sample_requirements:
      "Define eligible sessions, consent/privacy, sampling, device and segment coverage, event window, and review protocol.",
    common_biases: [
      "Selective recording",
      "observer interpretation",
      "missing intent",
      "privacy redaction",
      "survivorship",
    ],
    execution_notes: [
      "Code observable actions only",
      "link to telemetry",
      "never infer motive from cursor movement",
    ],
    output_type: "PASSIVE_BEHAVIORAL_OBSERVATIONS",
    causal_strength: "DESCRIPTIVE_ONLY",
    recommended_followup: [
      "Moderated usability or interview",
      "funnel segmentation",
      "controlled test",
    ],
  },
  {
    method_id: "LG-MTH-007",
    method: "Heatmaps",
    best_for: [
      "Aggregate attention or interaction distribution as a candidate localization signal",
    ],
    weak_for: ["Motivation, comprehension, causality, and individual journeys"],
    sample_requirements:
      "Stable page version, device-specific sample, known event definition, bot filtering, and enough observations for the displayed aggregation.",
    common_biases: [
      "Aggregation hides segments",
      "cursor is not attention",
      "scroll is not reading",
      "dynamic layouts",
      "sampling",
    ],
    execution_notes: [
      "Treat as passive observation",
      "segment by device and source",
      "pair with tasks or recordings",
    ],
    output_type: "AGGREGATED_PASSIVE_BEHAVIOR_MAP",
    causal_strength: "NONE",
    recommended_followup: [
      "Task observation",
      "content comprehension interview",
      "controlled test",
    ],
  },
  {
    method_id: "LG-MTH-008",
    method: "Funnel and behavioral analytics",
    best_for: ["Where, when, and for which segments progression changes"],
    weak_for: ["Why a user acted and causal attribution without a valid comparison"],
    sample_requirements:
      "Stable event definitions, complete denominators, identity and deduplication rules, time windows, segment coverage, missingness, and quality checks.",
    common_biases: [
      "Broken events",
      "survivorship",
      "Simpson’s paradox",
      "channel mix",
      "changing definitions",
      "bot traffic",
    ],
    execution_notes: [
      "Validate events first",
      "inspect conditional and unconditional rates",
      "segment acquisition and cohorts",
      "include downstream outcomes",
    ],
    output_type: "BEHAVIORAL_RATES_AND_COHORT_PATTERNS",
    causal_strength: "DESCRIPTIVE_ONLY",
    recommended_followup: [
      "Qualitative research for WHY",
      "controlled experiment for causal effect",
    ],
  },
  {
    method_id: "LG-MTH-009",
    method: "Support-ticket and service-desk analysis",
    best_for: ["Recurring help-seeking problems, language, severity, and hypothesis localization"],
    weak_for: ["All-user prevalence and causal proof"],
    sample_requirements:
      "Define corpus, active-user or transaction denominator, taxonomy, coder agreement, severity, channel, and product version.",
    common_biases: [
      "Help-seeking selection",
      "taxonomy drift",
      "channel substitution",
      "duplicate tickets",
      "agent framing",
    ],
    execution_notes: [
      "Pilot and reconcile coding",
      "track rates not only counts",
      "separate problem from proposed fix",
    ],
    output_type: "CODED_SUPPORT_OBSERVATIONS_AND_TRENDS",
    causal_strength: "DESCRIPTIVE_ONLY",
    recommended_followup: [
      "Usability test",
      "funnel analysis",
      "post-change controlled or interrupted comparison",
    ],
  },
  {
    method_id: "LG-MTH-010",
    method: "Sales-call and CRM evidence",
    best_for: [
      "Objection language, qualification breakdown, decision roles, alternatives, and hypothesis discovery",
    ],
    weak_for: ["All-market prevalence, unbiased willingness to pay, and marketing causality"],
    sample_requirements:
      "Define eligible calls, stage, rep, outcome, segment, recording consent, coding guide, and coverage of lost and silent opportunities.",
    common_biases: [
      "Rep selection",
      "sales leading",
      "CRM missingness",
      "survivorship",
      "strategic statements",
      "outcome leakage",
    ],
    execution_notes: [
      "Code verbatim evidence separately from rep interpretation",
      "compare win, loss, stalled, and disqualified groups",
    ],
    output_type: "CODED_COMMERCIAL_OBJECTIONS_AND_HYPOTHESES",
    causal_strength: "HYPOTHESIS_GENERATING",
    recommended_followup: [
      "Customer interview",
      "pipeline analytics",
      "pricing or offer experiment when supported",
    ],
  },
  {
    method_id: "LG-MTH-011",
    method: "Search-query, review, and language mining",
    best_for: [
      "Problem vocabulary, comparison criteria, unmet questions, objection and support themes",
    ],
    weak_for: ["Population prevalence, intent certainty, and causal effect"],
    sample_requirements:
      "Define source, eligibility, time window, product version, deduplication, segment proxies, and coding approach.",
    common_biases: [
      "Platform selection",
      "extreme-review bias",
      "unknown identity",
      "SEO contamination",
      "seasonality",
    ],
    execution_notes: [
      "Retain exact source and locator",
      "separate query behavior from inferred intent",
      "preserve negative and contradictory themes",
    ],
    output_type: "LANGUAGE_THEMES_AND_BEHAVIORAL_OBSERVATIONS",
    causal_strength: "HYPOTHESIS_GENERATING",
    recommended_followup: [
      "Interview or usability task",
      "analytics segmentation",
      "controlled message test",
    ],
  },
  {
    method_id: "LG-MTH-012",
    method: "Randomized controlled online experiment",
    best_for: [
      "Estimating the causal effect of a defined treatment on pre-specified outcomes in the assigned population",
    ],
    weak_for: ["Explaining motivation, repairing broken tracking, and universal transfer"],
    sample_requirements:
      "Pre-register estimand, MDE, power or sequential rule, assignment, exposure, OEC, guardrails, segments, duration, and stopping; pass A/A and integrity checks.",
    common_biases: [
      "SRM",
      "peeking",
      "multiple testing",
      "interference",
      "attrition",
      "novelty",
      "trigger bias",
      "metric gaming",
    ],
    execution_notes: [
      "Ramp safely",
      "retain immutable pre-test record",
      "measure full funnel and delayed outcomes",
      "report uncertainty and nulls",
    ],
    output_type: "CONTEXTUAL_CAUSAL_EFFECT_ESTIMATE",
    causal_strength: "CONTEXTUAL_CAUSAL",
    recommended_followup: [
      "Qualitative research for mechanism",
      "replication",
      "retention and margin maturation",
    ],
  },
];

const relationships = [
  [
    "LG-REL-001",
    "LG-CLM-G0-001",
    "LG-CLM-G6-001",
    "SEQUENCES",
    "Qualitative discovery forms hypotheses; a valid controlled experiment estimates the tested causal effect.",
    ["LG-SRC-G0-001", "LG-SRC-G6-001"],
  ],
  [
    "LG-REL-002",
    "LG-CLM-G0-004",
    "LG-CLM-G1-001",
    "QUALIFIES",
    "Interview future intent should be checked against recent concrete behavior.",
    ["LG-SRC-G0-004", "LG-SRC-G1-001"],
  ],
  [
    "LG-REL-003",
    "LG-CLM-G1-003",
    "LG-CLM-G6-005",
    "SEQUENCES",
    "Observed task friction must be localized in reliable funnel data before effect testing.",
    ["LG-SRC-G1-002", "LG-SRC-G6-005"],
  ],
  [
    "LG-REL-004",
    "LG-CLM-G1-004",
    "LG-CLM-G0-005",
    "QUALIFIES",
    "Support patterns are selective channel evidence rather than customer-population truth.",
    ["LG-SRC-G1-003", "LG-SRC-G0-001"],
  ],
  [
    "LG-REL-005",
    "LG-CLM-G2-001",
    "LG-CLM-G6-005",
    "SEQUENCES",
    "Segment intent and acquisition before attributing exits to landing-page UX.",
    ["LG-SRC-G2-001", "LG-SRC-G6-005"],
  ],
  [
    "LG-REL-006",
    "LG-CLM-G2-005",
    "LG-CLM-G5-006",
    "QUALIFIES",
    "Clear messaging can surface a trust, product, or pricing mismatch rather than resolve it.",
    ["LG-SRC-G2-001", "LG-SRC-G5-002"],
  ],
  [
    "LG-REL-007",
    "LG-CLM-G3-001",
    "LG-CLM-G3-004",
    "QUALIFIES",
    "Field minimization must preserve accessibility, legal, fulfillment, and downstream needs.",
    ["LG-SRC-G3-002", "LG-SRC-G3-005"],
  ],
  [
    "LG-REL-008",
    "LG-CLM-G3-002",
    "LG-CLM-G6-005",
    "QUALIFIES",
    "Checkout UX hypotheses follow segmentation of traffic, cost, product, and measurement causes.",
    ["LG-SRC-G3-003", "LG-SRC-G6-005"],
  ],
  [
    "LG-REL-009",
    "LG-CLM-G3-003",
    "LG-CLM-G3-008",
    "QUALIFIES",
    "Specific recoverable errors are stable guidance; exact validation timing is context-dependent.",
    ["LG-SRC-G3-004"],
  ],
  [
    "LG-REL-010",
    "LG-CLM-G4-001",
    "LG-CLM-G4-004",
    "QUALIFIES",
    "Feature enablement can move without establishing a meaningful activation event.",
    ["LG-SRC-G4-001"],
  ],
  [
    "LG-REL-011",
    "LG-CLM-G4-002",
    "LG-CLM-G4-005",
    "QUALIFIES",
    "Early education outcomes require downstream maturation and decay checks.",
    ["LG-SRC-G4-002"],
  ],
  [
    "LG-REL-012",
    "LG-CLM-G5-001",
    "LG-CLM-G5-006",
    "QUALIFIES",
    "Balanced review evidence may inform fit; social-proof quantity has no universal optimum.",
    ["LG-SRC-G5-001", "LG-SRC-G5-002"],
  ],
  [
    "LG-REL-013",
    "LG-CLM-G5-003",
    "LG-CLM-G5-007",
    "QUALIFIES",
    "One assurance-seal effect supports a localized trust hypothesis, not badge proliferation.",
    ["LG-SRC-G5-003"],
  ],
  [
    "LG-REL-014",
    "LG-CLM-G6-002",
    "LG-CLM-G6-001",
    "QUALIFIES",
    "Sample-ratio mismatch blocks the otherwise valid randomized inference.",
    ["LG-SRC-G6-002", "LG-SRC-G6-001"],
  ],
  [
    "LG-REL-015",
    "LG-CLM-G6-003",
    "LG-CLM-G6-007",
    "QUALIFIES",
    "A valid stopping method is necessary but not sufficient for a useful business decision.",
    ["LG-SRC-G6-003", "LG-SRC-G6-007"],
  ],
  [
    "LG-REL-016",
    "LG-CLM-G6-008",
    "LG-CLM-G6-006",
    "QUALIFIES",
    "A prioritization score can order hypotheses only after the hypothesis and evidence boundary are explicit.",
    ["LG-SRC-G6-008", "LG-SRC-G6-006"],
  ],
].map(([relationship_id, from_claim_id, to_claim_id, relationship, scope, source_ids]) => ({
  relationship_id,
  from_claim_id,
  to_claim_id,
  relationship,
  scope,
  source_ids,
  preserved_for_retrieval: true,
}));

const counterRows = [
  [
    "LG-CTR-001",
    "LG-CLM-G0-002",
    "LG-SRC-G1-004",
    "Qualitative participant count as universal threshold",
    "Code coverage and meaning depth appeared at different points in one dataset.",
    "Remove fixed-count claims and state the desired saturation level.",
    "Sample heterogeneity, topic complexity, data richness, and rare segments alter the stopping decision.",
  ],
  [
    "LG-CTR-002",
    "LG-CLM-G0-004",
    "LG-SRC-G0-004",
    "Revealed behavior as pure preference",
    "Observed action also reflects constraints and may not equal latent preference.",
    "Use recent behavior plus constraint and context evidence.",
    "Stated evidence remains useful for language and mechanisms but not a forecast.",
  ],
  [
    "LG-CTR-003",
    "LG-CLM-G1-004",
    "LG-SRC-G1-003",
    "Ticket decline as proof of improvement",
    "Volume can fall through lower usage or channel substitution.",
    "Require an active-user denominator, severity, completion, and alternative-channel checks.",
    "Support-contact propensity differs across segments and versions.",
  ],
  [
    "LG-CTR-004",
    "LG-CLM-G2-001",
    "LG-SRC-G2-001",
    "Bounce attributed to page design",
    "Information scent depends on visitor goal and acquisition promise as well as page cues.",
    "Segment traffic and test task comprehension before redesign.",
    "A successful one-page answer can also end without a second event.",
  ],
  [
    "LG-CTR-005",
    "LG-CLM-G3-001",
    "LG-SRC-G3-006",
    "Shortest form as universal winner",
    "A bundled usable-form treatment included labels, constraints, recovery, and layout rather than field removal alone.",
    "Optimize necessary effort and downstream quality, not raw field count.",
    "Compliance, fulfillment, qualification, and activation needs differ by form context.",
  ],
  [
    "LG-CTR-006",
    "LG-CLM-G3-002",
    "LG-SRC-G3-003",
    "Checkout abandonment attributed only to checkout UX",
    "Cost, payment, account, product, traffic, and expectation causes can coexist.",
    "Segment reasons and funnel evidence before selecting the intervention.",
    "Ecommerce survey rates do not transfer to SaaS signup or lead generation.",
  ],
  [
    "LG-CTR-007",
    "LG-CLM-G3-008",
    "LG-SRC-G3-004",
    "Inline validation always helps",
    "Premature blur or typing feedback can interrupt users and create false errors.",
    "Test timing while preserving specific accessible recovery and server validation.",
    "Long or safety-sensitive fields can justify different feedback timing.",
  ],
  [
    "LG-CTR-008",
    "LG-CLM-G4-001",
    "LG-SRC-G4-001",
    "Default or integrated onboarding as universal benefit",
    "Integration can reduce awareness of enabled features and create consent concerns.",
    "Measure comprehension, consent, opt-out, harm, and downstream value.",
    "High-risk, privacy-sensitive, regulated, and culturally different contexts constrain transfer.",
  ],
  [
    "LG-CTR-009",
    "LG-CLM-G4-005",
    "LG-SRC-G4-002",
    "Early usage as durable retention",
    "The education intervention’s effects decayed and usage is not retained value.",
    "Wait for retention, revenue, support, and cohort-quality outcomes.",
    "One provider and intervention cannot validate generic tours.",
  ],
  [
    "LG-CTR-010",
    "LG-CLM-G5-002",
    "LG-SRC-G5-002",
    "More reviews always improve decisions",
    "Pooled relationships were heterogeneous and often used purchase intention.",
    "Match proof type and credibility to risk, category, and segment.",
    "Volume, valence, credibility, culture, and product type are not interchangeable.",
  ],
  [
    "LG-CTR-011",
    "LG-CLM-G5-003",
    "LG-SRC-G5-003",
    "Any badge increases trust",
    "The controlled result involved one recognized third-party seal and one retailer.",
    "Test the understood signal against a no-signal baseline in the local context.",
    "Unknown brands, regulated services, low-risk impulse purchases, and familiar brands may respond differently.",
  ],
  [
    "LG-CTR-012",
    "LG-CLM-G5-005",
    "LG-SRC-G5-005",
    "The 2024 click-to-cancel framework treated as current federal law",
    "A federal court vacated the broadened 2024 rule and the FTC restored the pre-2024 text in February 2026.",
    "Require a current jurisdiction-specific legal check while retaining consent, clarity, and cancellation harm as trust hypotheses and guardrails.",
    "Federal and state subscription duties can differ and later rulemaking can supersede this record.",
  ],
  [
    "LG-CTR-013",
    "LG-CLM-G6-001",
    "LG-SRC-G6-002",
    "Randomization label as sufficient validity",
    "SRM, post-treatment filtering, telemetry, or trigger defects can bias randomized comparisons.",
    "Run integrity checks and diagnose the full experiment pipeline.",
    "A valid assignment can still produce invalid analyzed data.",
  ],
  [
    "LG-CTR-014",
    "LG-CLM-G6-003",
    "LG-SRC-G6-003",
    "Ordinary p-values under continuous peeking",
    "Fixed-horizon inference loses its error guarantee under optional stopping.",
    "Pre-specify stopping or use a validated sequential method.",
    "Sequential methods still require valid outcomes, assignment, and multiplicity handling.",
  ],
  [
    "LG-CTR-015",
    "LG-CLM-G6-004",
    "LG-SRC-G6-004",
    "CUPED as substitute for traffic or tracking quality",
    "Variance reduction needs pre-treatment correlated covariates and cannot repair SRM or missing events.",
    "Validate exposure and measurement before using sensitivity improvements.",
    "Low trigger rate can make raw visitors a misleading sample-size measure.",
  ],
  [
    "LG-CTR-016",
    "LG-CLM-G6-008",
    "LG-SRC-G6-008",
    "Priority score as evidence",
    "RICE uses subjective impact and confidence inputs and allows dependencies to override rank.",
    "Use the score only to order explicit hypotheses after risk and evidence checks.",
    "No published causal or predictive validation supports the score as a conversion forecast.",
  ],
].map(
  ([
    counterevidence_id,
    claim_id,
    source_id,
    challenge,
    finding,
    impact_on_claim,
    boundary_condition,
  ]) => ({
    counterevidence_id,
    claim_id,
    source_id,
    evidence_id: claim_id.replace("CLM", "EVD"),
    challenge,
    finding,
    impact_on_claim,
    boundary_condition,
    verification_status: "SOURCE_LIMIT_AND_TRANSFER_BOUNDARY_VERIFIED",
  }),
);

const writeJsonl = (file, records) =>
  writeFile(
    path.join(output, file),
    `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
    "utf8",
  );

await mkdir(output, { recursive: true });
await Promise.all([
  writeJsonl("sources.jsonl", sources),
  writeJsonl("source_notes.jsonl", sourceNotes),
  writeJsonl("claims.jsonl", claims),
  writeJsonl("evidence.jsonl", evidence),
  writeJsonl("research_methods.jsonl", methods),
  writeJsonl("relationships.jsonl", relationships),
  writeJsonl("counterevidence.jsonl", counterRows),
]);

console.log(
  `Lane G evidence data written: ${sources.length} sources, ${claims.length} claims, ${methods.length} methods.`,
);
