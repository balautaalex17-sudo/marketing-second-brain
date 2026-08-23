import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-c");
const accessedAt = "2026-08-23";

const referenceOnlyPermissions = {
  store_metadata: true,
  store_original_summary: true,
  store_full_text: false,
  store_embeddings: false,
  fine_tune: false,
  redistribute: false,
};

const source = ({
  source_id,
  title,
  publisher,
  authors,
  publication_date,
  canonical_url,
  source_type,
  access_status,
  source_quality,
  exact_locators,
  original_summary,
  limitations,
}) => ({
  source_id,
  title,
  publisher,
  authors,
  publication_date,
  canonical_url,
  accessed_at: accessedAt,
  source_type,
  access_status,
  source_quality,
  exact_locators,
  rights_status: "REFERENCE_ONLY",
  permissions: { ...referenceOnlyPermissions },
  original_summary,
  limitations,
  review_status: "CURATOR_REVIEWED_CANDIDATE",
});

const outcome = ({
  outcome_id,
  outcome_type,
  metric,
  reported_value,
  unit,
  timeframe,
  source_id,
  exact_locator,
  interpretation,
}) => ({
  outcome_id,
  outcome_type,
  metric,
  reported_value,
  unit,
  timeframe,
  source_id,
  exact_locator,
  status: "SOURCE_REPORTED",
  interpretation,
});

const notReported = (outcome_type) => ({
  outcome_id: `NOT_REPORTED_${outcome_type}`,
  outcome_type,
  metric: "NOT_REPORTED",
  reported_value: "NOT_REPORTED",
  unit: "NOT_REPORTED",
  timeframe: "NOT_REPORTED",
  source_id: "NOT_REPORTED",
  exact_locator: "NOT_REPORTED",
  status: "NOT_REPORTED",
  interpretation: "The reviewed public material did not report this outcome class.",
});

const transferability = ({
  likely_transferable_to,
  not_transferable_to,
  depends_on,
  brand_scale_dependency,
  budget_dependency,
  market_dependency,
  channel_dependency,
  data_dependency,
  confidence,
  warnings,
}) => ({
  likely_transferable_to,
  not_transferable_to,
  depends_on,
  brand_scale_dependency,
  budget_dependency,
  market_dependency,
  channel_dependency,
  data_dependency,
  confidence,
  warnings,
});

const caseRecord = (record) => ({
  ...record,
  reported_outcomes: [
    ...record.business_outcomes,
    ...record.behavioral_outcomes,
    ...record.brand_outcomes,
    ...record.media_outcomes,
  ]
    .filter((item) => item.status === "SOURCE_REPORTED")
    .map((item) => item.outcome_id),
  rights_status: "REFERENCE_ONLY",
});

const sources = [
  source({
    source_id: "LC-SRC-001",
    title: "Consumer Heterogeneity and Paid Search Effectiveness: A Large-Scale Field Experiment",
    publisher: "National Bureau of Economic Research",
    authors: ["Thomas Blake", "Chris Nosko", "Steven Tadelis"],
    publication_date: "2014-05",
    canonical_url: "https://www.nber.org/papers/w20171",
    source_type: "ACADEMIC_WORKING_PAPER_WITH_PUBLISHED_SUCCESSOR",
    access_status: "PUBLIC_METADATA_AND_MIRRORED_FULL_TEXT_REVIEWED",
    source_quality: "PRIMARY_FIELD_EXPERIMENT",
    exact_locators: [
      "Abstract and introduction",
      "Section 3 and Table 1",
      "Section 4.1 and Tables 2-4",
      "Section 4.2 and Figures 4-5",
    ],
    original_summary:
      "A large eBay geo experiment compared paid-search exposure with matched and held-out markets, separating attributed sales from incremental sales and segmenting response by prior customer activity.",
    limitations:
      "Short-run search outcomes do not identify long-run brand effects or competitor-defense value; some proprietary values were suppressed or imputed.",
  }),
  source({
    source_id: "LC-SRC-002",
    title:
      "From Attribution to Causality in Digital Advertising: Blackout Experiments and Incrementality-Adjusted Profitability at Dropbox",
    publisher: "IEEE Access",
    authors: ["Varun Chivukula", "Ling Jin", "Julia Zhan"],
    publication_date: "2026-01",
    canonical_url: "https://doi.org/10.1109/ACCESS.2026.3670337",
    source_type: "PEER_REVIEWED_APPLIED_CASE",
    access_status: "PUBLIC_CC_BY_FULL_TEXT_REVIEWED",
    source_quality: "PRIMARY_MATCHED_BLACKOUT_EXPERIMENT",
    exact_locators: [
      "Abstract",
      "Mobile U.S. blackout figure and caption",
      "SEM U.S. blackout figure and caption",
      "Incrementality-adjusted profitability figure",
    ],
    original_summary:
      "Dropbox used month-long U.S. channel blackouts, matched international controls, and three causal estimators to revise performance-marketing profitability and reallocate spend.",
    limitations:
      "International controls are matched rather than randomized, blackout effects can be contaminated by geography, and several portfolio impacts are model-derived.",
  }),
  source({
    source_id: "LC-SRC-003",
    title:
      "Large Language Models and Creative Content Design: A Case Study of Email Marketing at Wine Access",
    publisher: "Quantitative Marketing and Economics",
    authors: ["Jean-Pierre Dubé", "Ariel Xu"],
    publication_date: "2026-01-13",
    canonical_url: "https://link.springer.com/article/10.1007/s11129-025-09303-9",
    source_type: "PEER_REVIEWED_RANDOMIZED_FIELD_EXPERIMENT",
    access_status: "PUBLIC_FULL_TEXT_REVIEWED",
    source_quality: "PRIMARY_RANDOMIZED_FIELD_EXPERIMENT",
    exact_locators: [
      "Abstract, paragraphs describing three RCTs",
      "Section 3.4, first email marketing experiment",
      "Section 3.7, consumer data",
      "Results discussion on purchase incidence, revenue, and gross profit",
    ],
    original_summary:
      "Wine Access randomized regular customers to no-email, human-copy, AI-copy, and hybrid-copy policies, then measured purchases, revenue, and gross profit rather than relying on opens alone.",
    limitations:
      "The first experiment lasted two weeks, later experiments changed the hybrid implementation, and the results concern daily wine emails for opted-in customers.",
  }),
  source({
    source_id: "LC-SRC-004",
    title: "Design and Evaluation of Personalized Free Trials",
    publisher: "arXiv",
    authors: ["Hema Yoganarasimhan", "Ebrahim Barzegary", "Abhishek Pani"],
    publication_date: "2020-06-24",
    canonical_url: "https://arxiv.org/abs/2006.13420",
    source_type: "ACADEMIC_WORKING_PAPER",
    access_status: "PUBLIC_FULL_TEXT_REVIEWED",
    source_quality: "PRIMARY_RANDOMIZED_FIELD_EXPERIMENT",
    exact_locators: ["Abstract", "Section 3.2 and Table 1", "Section 6 conclusion"],
    original_summary:
      "A large anonymized SaaS provider randomly assigned new users to 7-, 14-, or 30-day trials and followed subscription and longer-run customer outcomes.",
    limitations:
      "The company is anonymized, the paper was reviewed as a working paper, and some monetary values were transformed to protect confidential data.",
  }),
  source({
    source_id: "LC-SRC-005",
    title:
      "Direct Mail to Prospects and Email to Current Customers? Modeling and Field-Testing Multichannel Marketing",
    publisher: "Journal of the Academy of Marketing Science",
    authors: ["Albert Valenti", "Shuba Srinivasan", "Gokhan Yildirim", "Koen Pauwels"],
    publication_date: "2023-08-05",
    canonical_url: "https://link.springer.com/article/10.1007/s11747-023-00962-2",
    source_type: "PEER_REVIEWED_RANDOMIZED_FIELD_EXPERIMENT",
    access_status: "PUBLIC_FULL_TEXT_REVIEWED",
    source_quality: "PRIMARY_RANDOMIZED_FIELD_EXPERIMENT_AND_ECONOMETRIC_ANALYSIS",
    exact_locators: [
      "Abstract",
      "Field experiment design",
      "Figure 1 and experiment results",
      "Revenue lift calculations and conclusion",
    ],
    original_summary:
      "An international beauty retailer tested no marketing, email, direct mail, and both channels across customer-value segments, comparing experimental lift with model-based reallocation.",
    limitations:
      "The retailer is not explicitly named, only one country received the randomized validation, and some projected reallocation gains remain model-based.",
  }),
  source({
    source_id: "LC-SRC-006",
    title: "How We Stopped at Nothing to Deliver a Great Payback for Laithwaites",
    publisher: "Institute of Practitioners in Advertising",
    authors: ["adam&eveDDB", "Medialab Group"],
    publication_date: "2024",
    canonical_url:
      "https://ipa.co.uk/knowledge/case-studies/how-we-stopped-at-nothing-to-deliver-a-great-payback-for-laithwaites/",
    source_type: "IPA_PUBLIC_CASE_SUMMARY",
    access_status: "PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED",
    source_quality: "AWARD_CASE_WITH_REGIONAL_COMPARISON",
    exact_locators: [
      "Public case summary",
      "Regional test and control description",
      "Revenue return result",
    ],
    original_summary:
      "Laithwaites ran brand advertising in test regions across television, BVOD, radio, and social, comparing commercial performance with control regions before wider modeling.",
    limitations:
      "The full paper is paid and was not reviewed; matching, uncertainty, budget, profit assumptions, and model specifications are not disclosed in the public summary.",
  }),
  source({
    source_id: "LC-SRC-007",
    title: "The Importance of Mid-Funnel Marketing",
    publisher: "Think with Google",
    authors: ["Danish Bagadia", "Eleonore Quint"],
    publication_date: "2021-06",
    canonical_url:
      "https://business.google.com/us/think/consumer-insights/mid-funnel-marketing-brand-performance/",
    source_type: "FIRST_PARTY_PLATFORM_CASE_REPORT",
    access_status: "PUBLIC_FULL_PAGE_REVIEWED",
    source_quality: "VENDOR_REPORTED_CONVERSION_LIFT_CASE",
    exact_locators: [
      "In-house data analyses",
      "Mid-funnel tests",
      "Source notes for September-December 2020",
    ],
    original_summary:
      "Google Store combined multi-touch analysis with Conversion Lift studies across 14 European markets to compare mid-funnel video and display activity with a counterfactual estimate.",
    limitations:
      "Google reports on its own products and advertising stack; randomization, sample sizes, confidence intervals, offer changes, and full test mechanics are not disclosed.",
  }),
  source({
    source_id: "LC-SRC-008",
    title: "NIVEA Clear-Up Case Study",
    publisher: "VIOOH",
    authors: ["VIOOH"],
    publication_date: "NOT_REPORTED",
    canonical_url: "https://blog.viooh.com/case-study/nivea",
    source_type: "VENDOR_CASE_REPORT",
    access_status: "PUBLIC_FULL_PAGE_REVIEWED",
    source_quality: "VENDOR_REPORTED_TEST_CONTROL_CASE",
    exact_locators: ["About this campaign", "Challenge", "Results"],
    original_summary:
      "NIVEA compared mobile-only activity with mobile plus programmatic out-of-home activity in South Africa and reported retail sales and consideration changes.",
    limitations:
      "The source omits test dates, sample, markets within South Africa, retailer data source, randomization, uncertainty, budget, and concurrent pricing or distribution changes.",
  }),
  source({
    source_id: "LC-SRC-009",
    title: "Concierge Car Wash: How Handcrafted Text Messages Turned a Business Around",
    publisher: "Institute of Practitioners in Advertising",
    authors: ["AFFINITY"],
    publication_date: "2024",
    canonical_url:
      "https://ipa.co.uk/knowledge/case-studies/concierge-car-wash-how-handcrafted-text-messages-turned-a-business-around/",
    source_type: "IPA_PUBLIC_CASE_SUMMARY",
    access_status: "PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED",
    source_quality: "AWARD_CASE_PUBLIC_SUMMARY",
    exact_locators: [
      "Public case summary",
      "Business problem and intervention",
      "Reported revenue result",
    ],
    original_summary:
      "Concierge Car Wash used segmented, quirky text messages and added-value offers to win back inactive customers after COVID without broadly cutting prices.",
    limitations:
      "The full paper is paid and was not reviewed; the summary omits dates, absolute revenue, control design, uncertainty, database coverage, and long-run retention.",
  }),
  source({
    source_id: "LC-SRC-010",
    title: "How We Used Behavior-Based Onboarding to Improve PLG Conversion",
    publisher: "Heap",
    authors: ["Kevin Moyer"],
    publication_date: "2021-05-07",
    canonical_url:
      "https://www.heap.io/blog/how-we-used-behavior-based-onboarding-to-improve-plg-conversion",
    source_type: "TRANSPARENT_COMPANY_POSTMORTEM",
    access_status: "PUBLIC_FULL_PAGE_REVIEWED",
    source_quality: "FIRST_PARTY_OBSERVATIONAL_CASE",
    exact_locators: [
      "What's the goal?",
      "Setting baselines",
      "Behavior-based emails vs time-based emails",
      "The results",
    ],
    original_summary:
      "Heap replaced time-based onboarding emails with messages triggered by product behavior and reported a higher activation-proxy conversion among recipients who opened the email.",
    limitations:
      "No randomized holdout, sample, absolute baseline, revenue result, uncertainty, or adjustment for the higher intent of email openers is reported.",
  }),
  source({
    source_id: "LC-SRC-011",
    title: "Xero: How a Healthy Brand Created a Healthy Business",
    publisher: "Institute of Practitioners in Advertising",
    authors: ["december19", "House 337"],
    publication_date: "2024",
    canonical_url:
      "https://ipa.co.uk/knowledge/case-studies/xero-how-a-healthy-brand-created-a-healthy-business/",
    source_type: "IPA_PUBLIC_CASE_SUMMARY",
    access_status: "PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED",
    source_quality: "AWARD_CASE_PUBLIC_SUMMARY",
    exact_locators: [
      "Public case summary",
      "Problem and broad-reach intervention",
      "Estimated long-term gross profit result",
    ],
    original_summary:
      "Xero used broad-reach, humorous, distinctly New Zealand brand advertising in the UK and reported awareness, trust, commercial-goal, and modeled gross-profit improvements.",
    limitations:
      "The full paper is paid and was not reviewed; the public summary omits the campaign period, spend, econometric specification, uncertainty, and exact business outcomes beyond modeled return.",
  }),
  source({
    source_id: "LC-SRC-012",
    title: "Procell: Beware of Your Battery Changer",
    publisher: "Institute of Practitioners in Advertising",
    authors: ["VML"],
    publication_date: "2024",
    canonical_url:
      "https://ipa.co.uk/knowledge/case-studies/procell-beware-of-your-battery-changer",
    source_type: "IPA_PUBLIC_CASE_SUMMARY",
    access_status: "PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED",
    source_quality: "AWARD_CASE_PUBLIC_SUMMARY",
    exact_locators: [
      "Public case summary",
      "Business problem and audience",
      "Revenue and market-share result",
    ],
    original_summary:
      "Duracell's B2B Procell brand reframed battery value from purchase price to labor replacement cost for enterprise procurement audiences and reported revenue and share growth.",
    limitations:
      "The full paper is paid and was not reviewed; the summary omits period, media, spend, control, attribution method, uncertainty, and alternative operational changes.",
  }),
  source({
    source_id: "LC-SRC-013",
    title: "Tesco: How Advertising Gave a Loyalty Programme the Power to Drive Growth",
    publisher: "Institute of Practitioners in Advertising",
    authors: ["BBH", "EssenceMediacom"],
    publication_date: "2024",
    canonical_url:
      "https://ipa.co.uk/knowledge/case-studies/tesco-how-advertising-gave-a-loyalty-programme-the-power-to-drive-growth/",
    source_type: "IPA_PUBLIC_CASE_SUMMARY",
    access_status: "PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED",
    source_quality: "AWARD_CASE_PUBLIC_SUMMARY",
    exact_locators: [
      "Public case summary",
      "Clubcard Prices and advertising description",
      "2020-2023 reported results",
    ],
    original_summary:
      "Tesco combined Clubcard member pricing with mass and data-driven communication and reported new members, net sales inflow, and profit return over 2020-2023.",
    limitations:
      "The full paper is paid and was not reviewed; the summary does not disclose baseline membership, spend, counterfactual, model, uncertainty, or separation of the price benefit from advertising.",
  }),
  source({
    source_id: "LC-SRC-014",
    title: "Domino's Pizza 2010 Annual Report",
    publisher: "Domino's Pizza, Inc.",
    authors: ["Domino's Pizza, Inc."],
    publication_date: "2011",
    canonical_url: "https://ir.dominos.com/static-files/9a709686-fd64-451a-86b5-8ce23511a49a",
    source_type: "COMPANY_ANNUAL_REPORT",
    access_status: "PUBLIC_FULL_REPORT_REVIEWED",
    source_quality: "PRIMARY_FINANCIAL_REPORTING",
    exact_locators: [
      "Shareholder letter",
      "Inspired New Pizza campaign discussion",
      "Domestic same-store sales table",
    ],
    original_summary:
      "Domino's reports its new pizza recipe and candid launch advertising together with 2010 U.S. same-store sales growth and increased store traffic.",
    limitations:
      "The annual report verifies outcomes and management's interpretation but cannot isolate the advertising effect from the new product recipe, price, publicity, or other operating changes.",
  }),
  source({
    source_id: "LC-SRC-015",
    title: "Domino's Pizza: Pizza Turnaround Case Study",
    publisher: "Advertising Research Foundation David Ogilvy Awards",
    authors: ["Domino's Pizza", "Crispin Porter + Bogusky"],
    publication_date: "2011",
    canonical_url:
      "https://thearf-org-unified-admin.s3.amazonaws.com/ARF%20Ogilvy%20Award%20Case%20Studies/2011%20ARF%20David%20Ogilvy%20Award%20CS/2011_Domino%27s%20Pizza_Case%20Study.pdf",
    source_type: "AWARD_CASE_REPORT",
    access_status: "PUBLIC_FULL_REPORT_REVIEWED",
    source_quality: "PRIMARY_CAMPAIGN_REPORT_WITH_SELF_ATTRIBUTION",
    exact_locators: [
      "Business situation and campaign objectives",
      "Campaign description",
      "Business results",
    ],
    original_summary:
      "The award case explains the self-critical creative strategy used to launch Domino's reformulated pizza and connects it with same-store sales and trial.",
    limitations:
      "The case is selected for success, has no holdout, and bundles product reformulation with communication and earned media.",
  }),
  source({
    source_id: "LC-SRC-016",
    title: "J.C. Penney Form 10-Q for the Quarter Ended April 28, 2012",
    publisher: "U.S. Securities and Exchange Commission",
    authors: ["J. C. Penney Company, Inc."],
    publication_date: "2012",
    canonical_url:
      "https://www.sec.gov/Archives/edgar/data/1166126/000116612612000051/jcp-20120428x10q.htm",
    source_type: "REGULATORY_FINANCIAL_FILING",
    access_status: "PUBLIC_FULL_FILING_REVIEWED",
    source_quality: "PRIMARY_FINANCIAL_REPORTING",
    exact_locators: [
      "Transformational Strategy",
      "Results of operations table",
      "Sales, traffic, conversion, and restructuring discussion",
    ],
    original_summary:
      "J.C. Penney's filing documents the Fair and Square pricing launch, simultaneous business transformation, and sharp sales, traffic, conversion, margin, and earnings declines.",
    limitations:
      "The filing verifies the outcome but the all-store before-and-after change cannot identify the separate effect of pricing communication, merchandise, store redesign, inventory, or management actions.",
  }),
  source({
    source_id: "LC-SRC-017",
    title: "The Search for Growth: How H&M Transformed Their Business by Going Digital Native",
    publisher: "Institute of Practitioners in Advertising",
    authors: ["Digitas", "H&M"],
    publication_date: "2024",
    canonical_url:
      "https://ipa.co.uk/knowledge/case-studies/the-search-for-growth-how-hm-transformed-their-business-by-going-digital-native",
    source_type: "IPA_PUBLIC_CASE_SUMMARY",
    access_status: "PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED",
    source_quality: "AWARD_CASE_PUBLIC_SUMMARY",
    exact_locators: [
      "Public case summary",
      "Search and website intervention",
      "Five-year incremental revenue and profit-return estimate",
    ],
    original_summary:
      "H&M combined search optimization, website changes, new internal processes, and automated page creation across markets, reporting modeled incremental revenue and profit return.",
    limitations:
      "The full paper is paid and was not reviewed; the summary omits attribution method, spend, countries, uncertainty, negative outcomes, and separation of website/product changes from search work.",
  }),
];

const cases = [
  caseRecord({
    case_id: "LC-CASE-001",
    title: "eBay Paid Search Incrementality Experiment",
    brand: "eBay",
    industry: "E-commerce marketplace",
    business_model: "Two-sided marketplace",
    market: "United States with a Germany brand-search follow-up",
    period: "March-July 2012; Germany follow-up January 2013",
    source_ids: ["LC-SRC-001"],
    objective:
      "Estimate the causal sales return from brand and non-brand paid search instead of relying on click attribution.",
    business_problem:
      "Observed paid-search sales and conventional regressions credited demand that may have occurred through organic search or direct navigation.",
    baseline:
      "Paid search was active nationally; observational estimates implied very high returns before controlled suppression tests.",
    intervention:
      "Suspend brand advertising by engine and non-brand bidding in selected U.S. designated market areas while retaining comparison markets.",
    channel_mix: ["Paid search", "Organic search", "Direct navigation"],
    audience: "Searchers segmented by prior eBay purchase frequency and recency.",
    creative_strategy: "NOT_REPORTED",
    budget: "Actual test spend NOT_REPORTED; the paper imputed annual U.S. spend for ROI analysis.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-001-A",
        outcome_type: "BUSINESS",
        metric: "Incremental sales lift from the full non-brand paid-search regime",
        reported_value: "0.66",
        unit: "PERCENT",
        timeframe: "60-day U.S. geo experiment",
        source_id: "LC-SRC-001",
        exact_locator: "Section 4.1, Figure 3 and Table 2 discussion",
        interpretation: "The estimated average effect was small and statistically insignificant.",
      }),
      outcome({
        outcome_id: "LC-OUT-001-B",
        outcome_type: "BUSINESS",
        metric: "Best-estimate average paid-search ROI",
        reported_value: "-63",
        unit: "PERCENT",
        timeframe: "Experiment-based short-run return",
        source_id: "LC-SRC-001",
        exact_locator: "Table 4 and associated discussion",
        interpretation: "The estimate contrasts with strongly positive conventional attribution.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-001-C",
        outcome_type: "BEHAVIOR",
        metric: "Brand-search traffic retained through natural search",
        reported_value: "99.5",
        unit: "PERCENT",
        timeframe: "Brand-search suppression test",
        source_id: "LC-SRC-001",
        exact_locator: "Section 3 brand-keyword experiments",
        interpretation:
          "Most paid brand-search clicks substituted to organic rather than disappearing.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [
      outcome({
        outcome_id: "LC-OUT-001-D",
        outcome_type: "MEDIA",
        metric: "Conventional observational ROI before experiment",
        reported_value: ">4000",
        unit: "PERCENT",
        timeframe: "Pre-experiment observational estimate",
        source_id: "LC-SRC-001",
        exact_locator: "ROI comparison discussion and Table 4",
        interpretation: "This is an attributed estimate, not incremental effectiveness proof.",
      }),
    ],
    measurement_method:
      "Geo suppression tests with difference-in-differences, fixed effects, and instrumental-variable estimates.",
    attribution_method: "STRONG",
    comparison_or_control:
      "Matched test and control DMAs plus cross-engine brand-search comparisons.",
    alternative_explanations: [
      "Geo classification error and travel can attenuate measured effects.",
      "Organic and direct substitution explains much of the gap between attributed and incremental sales.",
      "Competitor bidding defense and long-run brand effects were not identified.",
    ],
    limitations: [
      "Short experimental windows.",
      "High existing brand awareness and organic ranking.",
      "Some proprietary sales and spend values were suppressed or imputed.",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "NOT_REPORTED",
      distribution_change: "NOT_REPORTED",
      macro_category_change: "Controlled partly through contemporaneous geo comparisons.",
      existing_brand_strength: "HIGH and central to organic substitution.",
      high_intent_selection: "YES; searchers, especially frequent users, already had high intent.",
      incrementality_status: "Experimentally estimated for short-run sales and traffic.",
      control_or_comparison: "YES",
      negative_outcomes_omitted: "No; null and negative average returns were reported.",
      survivorship_bias:
        "LOWER than award cases but publication and company-selection bias remain possible.",
      smaller_business_fit: "LOW without strong organic ranking and enough geo volume.",
      category_transfer: "Depends on search intent, brand familiarity, and organic substitution.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Established marketplaces",
        "Large retailers with strong organic search presence",
      ],
      not_transferable_to: [
        "New brands",
        "Small firms without test volume",
        "Long-run brand-effect decisions",
      ],
      depends_on: ["Brand strength", "Organic rank", "Keyword intent", "Geo isolation"],
      brand_scale_dependency: "HIGH",
      budget_dependency: "HIGH",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "HIGH",
      confidence: "HIGH",
      warnings: [
        "Do not generalize the near-zero average effect to unknown brands with weak organic presence.",
        "The experiment does not resolve long-run brand or competitor-defense effects.",
      ],
    }),
    evidence_grade: "A_STRONG_CAUSAL",
    confidence: "HIGH",
    exact_locators: [{ source_id: "LC-SRC-001", locator: "Sections 3-4, Tables 1-4, Figures 3-5" }],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: ["Incrementality versus attribution", "Customer-intent heterogeneity"],
    possible_lane_b_conflict: ["Any universal rule that branded paid search never works"],
  }),
  caseRecord({
    case_id: "LC-CASE-002",
    title: "Dropbox Advertising Blackout and Spend Reallocation",
    brand: "Dropbox",
    industry: "Cloud software",
    business_model: "B2C and B2B subscription SaaS",
    market: "United States with matched international controls",
    period: "April 2025 blackouts; portfolio decisions reported for FY2025",
    source_ids: ["LC-SRC-002"],
    objective:
      "Replace last-touch performance signals with causal incrementality and profitability estimates.",
    business_problem:
      "Attributed SEM and mobile conversions could overstate net-new annual recurring revenue and distort budget allocation.",
    baseline: "Pre-blackout performance-marketing allocation and attributed LTV:CAC.",
    intervention:
      "Pause U.S. SEM and mobile app advertising for one month, estimate counterfactual outcomes, and reallocate low-incrementality spend.",
    channel_mix: ["Search engine marketing", "Mobile app advertising", "Organic search"],
    audience: "Dropbox prospects and trial starters in the tested geographies.",
    creative_strategy: "NOT_REPORTED",
    budget: "Approximately $25 million later reallocated; test-channel spend NOT_REPORTED.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-002-A",
        outcome_type: "BUSINESS",
        metric: "Performance-marketing spend reallocated",
        reported_value: "25",
        unit: "USD_MILLIONS",
        timeframe: "FY2025 portfolio action",
        source_id: "LC-SRC-002",
        exact_locator: "Abstract",
        interpretation:
          "This is a management action informed by experiments, not itself an experimental outcome.",
      }),
      outcome({
        outcome_id: "LC-OUT-002-B",
        outcome_type: "BUSINESS",
        metric: "Portfolio incrementality-adjusted LTV:CAC improvement",
        reported_value: "+53",
        unit: "PERCENT",
        timeframe: "Versus pre-blackout baseline",
        source_id: "LC-SRC-002",
        exact_locator: "Abstract and profitability figure",
        interpretation:
          "The portfolio improvement is model-assisted and follows budget reallocation.",
      }),
      outcome({
        outcome_id: "LC-OUT-002-C",
        outcome_type: "BUSINESS",
        metric: "Modeled full-year net-new annual recurring revenue impact",
        reported_value: "Approximately -8",
        unit: "USD_MILLIONS",
        timeframe: "Modeled FY2025 impact",
        source_id: "LC-SRC-002",
        exact_locator: "Abstract",
        interpretation: "The value is modeled, not an observed randomized portfolio result.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-002-D",
        outcome_type: "BEHAVIOR",
        metric: "Mobile trial-start effect during blackout",
        reported_value: "Approximately -5; 95% credible interval -7.9 to -1.8",
        unit: "PERCENT",
        timeframe: "One-month U.S. mobile blackout",
        source_id: "LC-SRC-002",
        exact_locator: "Mobile U.S. blackout figure and caption",
        interpretation:
          "The detectable decline was materially smaller than click attribution implied.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [
      outcome({
        outcome_id: "LC-OUT-002-E",
        outcome_type: "MEDIA",
        metric: "SEM substitution into organic search",
        reported_value: "SUBSTANTIAL; exact share varies by analysis",
        unit: "QUALITATIVE_REPORTED_RESULT",
        timeframe: "SEM blackout",
        source_id: "LC-SRC-002",
        exact_locator: "Abstract and SEM blackout discussion",
        interpretation: "Attributed SEM conversions included demand captured by organic search.",
      }),
    ],
    measurement_method:
      "Matched blackout comparisons triangulated with difference-in-differences, Bayesian structural time series, and augmented synthetic control.",
    attribution_method: "STRONG",
    comparison_or_control:
      "U.S. blackout series compared with matched international controls and pre-period behavior.",
    alternative_explanations: [
      "International controls may not share every U.S. shock.",
      "Geo spillover, seasonality, and channel substitution can affect estimates.",
      "Portfolio profitability after reallocation is partly modeled rather than randomized.",
    ],
    limitations: [
      "Matched rather than randomized countries",
      "One-month blackout",
      "Company-authored applied study",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "NOT_REPORTED",
      distribution_change: "NOT_APPLICABLE_TO_DIGITAL_SUBSCRIPTION",
      macro_category_change: "Addressed with matched controls but not eliminated.",
      existing_brand_strength: "HIGH",
      high_intent_selection:
        "YES for SEM and app traffic; blackout estimates reduce but do not erase channel-selection concerns.",
      incrementality_status: "Estimated with matched blackout designs and triangulated models.",
      control_or_comparison: "YES",
      negative_outcomes_omitted:
        "Revenue trade-off was reported; broader guardrails are not fully visible.",
      survivorship_bias: "Possible because a successful measurement program was published.",
      smaller_business_fit: "LOW for the exact design and data stack.",
      category_transfer:
        "Requires subscription economics, sufficient geo volume, and channel substitution data.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Large subscription businesses",
        "Advertisers with sufficient geo volume and annual recurring revenue data",
      ],
      not_transferable_to: [
        "Small advertisers",
        "Businesses without matched markets",
        "Businesses optimizing only short-term clicks",
      ],
      depends_on: [
        "Geo comparability",
        "Revenue instrumentation",
        "Channel substitution",
        "Sufficient test duration",
      ],
      brand_scale_dependency: "HIGH",
      budget_dependency: "HIGH",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "HIGH",
      warnings: [
        "Matched international controls are not equivalent to random assignment.",
        "The $25 million reallocation scale is not a template for smaller advertisers.",
      ],
    }),
    evidence_grade: "A_STRONG_CAUSAL",
    confidence: "HIGH",
    exact_locators: [
      { source_id: "LC-SRC-002", locator: "Abstract and blackout/profitability figures" },
    ],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: [
      "Incrementality-adjusted CAC",
      "Triangulation across causal estimators",
    ],
    possible_lane_b_conflict: ["Simple last-touch attribution as sufficient evidence"],
  }),
  caseRecord({
    case_id: "LC-CASE-003",
    title: "Wine Access Email Copy Randomized Field Experiments",
    brand: "Wine Access",
    industry: "Wine e-commerce",
    business_model: "Direct-to-consumer e-commerce and membership",
    market: "United States",
    period: "January 2024, September-October 2024, and February-March 2025 experiments",
    source_ids: ["LC-SRC-003"],
    objective:
      "Test whether daily promotional email and AI-assisted copy policies change purchases, revenue, and gross profit.",
    business_problem:
      "The company needed to compare human, AI, and hybrid email production without mistaking cheaper content production for effective marketing.",
    baseline:
      "Human-written daily newsletter copy; the first experiment also included a no-email control.",
    intervention:
      "Randomly assign opted-in customers to no email, human copy, AI copy, or hybrid copy while holding promoted wines and tasting notes constant.",
    channel_mix: ["Lifecycle email"],
    audience: "Approximately 27,500 regular opted-in customers in the first experiment.",
    creative_strategy:
      "Human-, AI-, or hybrid-written daily promotional wine copy using the same product inputs.",
    budget:
      "Annual writing-team cost and AI license costs were reported; media cost NOT_APPLICABLE.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-003-A",
        outcome_type: "BUSINESS",
        metric: "Purchase incidence, revenue, and gross profit versus no-email control",
        reported_value: "Nearly double across all three email treatment cells",
        unit: "RELATIVE_REPORTED_RESULT",
        timeframe: "First two-week RCT",
        source_id: "LC-SRC-003",
        exact_locator: "Results summary and Section 3.4",
        interpretation: "Email had a causal short-run effect in this opted-in customer population.",
      }),
      outcome({
        outcome_id: "LC-OUT-003-B",
        outcome_type: "BUSINESS",
        metric: "Gross-profit difference between human and AI cells",
        reported_value: "NOT_STATISTICALLY_SIGNIFICANT_AT_PREREGISTERED_LEVEL",
        unit: "STATISTICAL_COMPARISON",
        timeframe: "Across three field experiments",
        source_id: "LC-SRC-003",
        exact_locator: "Results summary",
        interpretation:
          "The study did not establish that AI copy generated more gross profit than human copy.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-003-C",
        outcome_type: "BEHAVIOR",
        metric: "Customer purchase probability",
        reported_value: "Statistically significant increase for email cells versus no email",
        unit: "DIRECTIONAL_REPORTED_RESULT",
        timeframe: "First two-week RCT",
        source_id: "LC-SRC-003",
        exact_locator: "Results summary and customer outcome definition",
        interpretation: "Purchase behavior, not only opens or clicks, was measured.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Preregistered customer-level randomized controlled field experiments with purchase, revenue, and gross-profit outcomes.",
    attribution_method: "STRONG",
    comparison_or_control:
      "Random no-email, human, AI, and hybrid cells in the first RCT; later tests compared copy-production cells.",
    alternative_explanations: [
      "The first RCT establishes the email effect but not a lasting retention effect.",
      "Later experiments changed hybrid editors and model technology.",
      "Results may depend on frequent, editorial-style wine offers to opted-in customers.",
    ],
    limitations: [
      "Two-week experiment windows",
      "One category and company",
      "Later preregistration occurred after one experiment began",
    ],
    counter_analysis: {
      product_change:
        "Promoted wines differed across experiment waves but were held constant across cells within each wave.",
      pricing_change:
        "Same promoted products and inputs across cells within each wave; specific discount equivalence NOT_REPORTED.",
      distribution_change: "NOT_REPORTED",
      macro_category_change: "Random assignment protects within-wave comparisons.",
      existing_brand_strength: "Established among the opted-in sample.",
      high_intent_selection:
        "YES; regular opted-in customers, but randomization balances intent across cells.",
      incrementality_status: "Randomized for short-run purchases and profit.",
      control_or_comparison: "YES",
      negative_outcomes_omitted: "Null AI-versus-human profit differences were reported.",
      survivorship_bias:
        "Publication bias remains possible, but multiple waves and null comparisons were disclosed.",
      smaller_business_fit: "MEDIUM if it has several thousand customers per cell.",
      category_transfer:
        "Depends on email cadence, product storytelling, margins, and subscriber expectations.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Opt-in e-commerce email programs",
        "Businesses able to randomize at customer level",
      ],
      not_transferable_to: ["Cold outbound", "Low-volume lists", "Long-run brand claims"],
      depends_on: ["List size", "Offer cadence", "Product margins", "Stable random assignment"],
      brand_scale_dependency: "MEDIUM",
      budget_dependency: "LOW",
      market_dependency: "MEDIUM",
      channel_dependency: "HIGH",
      data_dependency: "HIGH",
      confidence: "HIGH",
      warnings: [
        "AI copy parity in this case does not mean AI copy is universally equal to human work.",
      ],
    }),
    evidence_grade: "A_STRONG_CAUSAL",
    confidence: "HIGH",
    exact_locators: [{ source_id: "LC-SRC-003", locator: "Results summary and Sections 3.4-3.7" }],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: [
      "Randomized lifecycle testing",
      "Business outcomes over media proxies",
    ],
    possible_lane_b_conflict: ["Any global claim of AI creative superiority"],
  }),
  caseRecord({
    case_id: "LC-CASE-004",
    title: "Personalized SaaS Free-Trial Duration Experiment",
    brand: "ANONYMIZED_LEADING_SAAS_PROVIDER",
    industry: "Software as a service",
    business_model: "Subscription SaaS with free trials",
    market: "Australia/New Zealand, France, Germany, Japan, United Kingdom, and United States",
    period: "December 1, 2015-January 6, 2016 with two-year follow-up",
    source_ids: ["LC-SRC-004"],
    objective:
      "Estimate how trial duration affects subscription and longer-run customer value, then evaluate personalization policies.",
    business_problem: "A uniform 30-day trial may delay urgency or mismatch users' time-to-value.",
    baseline:
      "The firm's standard 30-day unlimited trial had a reported 14.67% subscription rate in the experiment.",
    intervention:
      "Randomly assign new trial starters to 7-, 14-, or 30-day trials across four popular products.",
    channel_mix: ["In-product free-trial policy", "Lifecycle conversion"],
    audience: "337,724 new trial starters across six major geographies.",
    creative_strategy: "NOT_APPLICABLE",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-004-A",
        outcome_type: "BUSINESS",
        metric: "Subscriptions under a uniform 7-day policy versus 30-day baseline",
        reported_value: "+5.59",
        unit: "PERCENT_RELATIVE",
        timeframe: "Experimental conversion window",
        source_id: "LC-SRC-004",
        exact_locator: "Abstract",
        interpretation: "The effect applies to the anonymized firm's tested products and users.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-004-B",
        outcome_type: "BEHAVIOR",
        metric: "Raw subscription rate by assigned trial length",
        reported_value: "7-day 15.36; 14-day 14.96; 30-day 14.67",
        unit: "PERCENT",
        timeframe: "Experiment",
        source_id: "LC-SRC-004",
        exact_locator: "Section 3.2, Table 1",
        interpretation: "Random assignment supports a causal comparison within this product suite.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Large customer-level randomized field experiment with subscription, usage, retention, and profitability follow-up.",
    attribution_method: "STRONG",
    comparison_or_control:
      "The standard 30-day arm and a 14-day arm served as randomized comparisons.",
    alternative_explanations: [
      "Trial effects may vary by product, user skill, job role, and time-to-value.",
      "The leading provider's market position and product familiarity may affect urgency.",
      "Personalized-policy gains rely on model evaluation beyond the simple randomized arm averages.",
    ],
    limitations: ["Anonymized company", "Working-paper status", "Protected monetary values"],
    counter_analysis: {
      product_change:
        "Trial duration changed; product functionality was otherwise described as unlimited.",
      pricing_change: "Subscription price change NOT_REPORTED.",
      distribution_change: "NOT_APPLICABLE",
      macro_category_change: "Random assignment protects the concurrent comparison.",
      existing_brand_strength: "HIGH; described as a leading provider.",
      high_intent_selection: "YES; only users who started a trial, balanced by random assignment.",
      incrementality_status: "Randomized for trial-policy effects.",
      control_or_comparison: "YES",
      negative_outcomes_omitted:
        "Detailed subgroup and long-run trade-offs require full-paper review.",
      survivorship_bias: "Publication bias possible.",
      smaller_business_fit:
        "MEDIUM for simple tests; LOW for complex personalized policy modeling without volume.",
      category_transfer:
        "Depends on time-to-value, auto-renewal, product complexity, and trial intent.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Subscription SaaS with measurable activation",
        "Products that can randomize trial policy",
      ],
      not_transferable_to: [
        "Non-subscription businesses",
        "Paid-media decisions",
        "Low-volume launches",
      ],
      depends_on: [
        "Time-to-value",
        "Trial economics",
        "Product complexity",
        "Retention after conversion",
      ],
      brand_scale_dependency: "MEDIUM",
      budget_dependency: "LOW",
      market_dependency: "MEDIUM",
      channel_dependency: "HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "HIGH",
      warnings: [
        "Do not turn a 7-day winner at one SaaS provider into a universal trial-length rule.",
      ],
    }),
    evidence_grade: "A_STRONG_CAUSAL",
    confidence: "HIGH",
    exact_locators: [
      { source_id: "LC-SRC-004", locator: "Abstract, Section 3.2, Table 1, Section 6" },
    ],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: ["Free-trial heterogeneity", "Retention guardrails after conversion"],
    possible_lane_b_conflict: ["Any fixed global trial-duration recommendation"],
  }),
  caseRecord({
    case_id: "LC-CASE-005",
    title: "Beauty Retailer Email and Direct-Mail Allocation Experiment",
    brand: "ANONYMIZED_INTERNATIONAL_BEAUTY_RETAILER",
    industry: "Beauty retail",
    business_model: "Multichannel retail",
    market: "Italy randomized validation; six-country model evidence",
    period: "July-November 2017 field experiment",
    source_ids: ["LC-SRC-005"],
    objective:
      "Allocate email and direct mail by customer-value segment using sales rather than response-rate assumptions.",
    business_problem:
      "Managers tended to send expensive direct mail to high-value customers without knowing which segments were incrementally responsive.",
    baseline: "The retailer's business-as-usual customer-segment allocation.",
    intervention:
      "Randomly assign contactable customers to no marketing, email only, direct mail only, or both, stratified by six value segments.",
    channel_mix: ["Email", "Direct mail", "Online sales", "Offline sales"],
    audience:
      "Approximately 122,000 contactable customers in Italy, including prospects, dormant users, and value segments.",
    creative_strategy: "NOT_REPORTED",
    budget: "Total email and direct-mail volume held constant for the reallocation comparison.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-005-A",
        outcome_type: "BUSINESS",
        metric: "Revenue lift from experiment-informed reallocation versus business as usual",
        reported_value: "+6.5",
        unit: "PERCENT",
        timeframe: "Field experiment and reallocation calculation",
        source_id: "LC-SRC-005",
        exact_locator: "Revenue lift calculations, field-experiment result",
        interpretation:
          "The reallocation estimate uses experimental response estimates while holding costs constant.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-005-B",
        outcome_type: "BEHAVIOR",
        metric: "Direct-mail response among prospects",
        reported_value: "Positive and statistically significant; elasticity 0.132",
        unit: "ELASTICITY",
        timeframe: "Randomized field experiment",
        source_id: "LC-SRC-005",
        exact_locator: "Figure 1 and experiment results",
        interpretation:
          "Email was not effective for any segment in the randomized experiment, despite some observational estimates.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Stratified randomized field experiment plus multi-country hierarchical models and robustness checks.",
    attribution_method: "STRONG",
    comparison_or_control:
      "No-marketing, email-only, direct-mail-only, and combined randomized cells.",
    alternative_explanations: [
      "Only customers contactable through both channels entered the field experiment.",
      "The six-country model and one-country experiment answer different transfer questions.",
      "Projected chainwide gains require stable segment response and implementation costs.",
    ],
    limitations: [
      "Anonymized retailer",
      "Randomized validation in one country",
      "Some gains remain model-based",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "NOT_REPORTED",
      distribution_change: "NOT_REPORTED",
      macro_category_change: "Randomization protects the Italy comparison.",
      existing_brand_strength: "Established international retailer.",
      high_intent_selection:
        "Contactability selection exists; randomization balances eligible customers.",
      incrementality_status: "Randomized for eligible Italy customers; modeled elsewhere.",
      control_or_comparison: "YES",
      negative_outcomes_omitted: "No; the experimental null for email by segment was reported.",
      survivorship_bias: "Publication bias possible.",
      smaller_business_fit: "LOW without enough customer volume and offline transaction matching.",
      category_transfer:
        "Depends on customer segments, mail costs, channel preferences, and repeat purchase.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Multichannel retailers with customer-level sales",
        "CRM teams able to run holdouts",
      ],
      not_transferable_to: [
        "Low-volume businesses",
        "Purely digital products",
        "Untargeted mass mail",
      ],
      depends_on: [
        "Contact permissions",
        "Segment response",
        "Mail cost",
        "Online-offline matching",
      ],
      brand_scale_dependency: "HIGH",
      budget_dependency: "MEDIUM",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "HIGH",
      warnings: [
        "A segment that responds to direct mail in Italian beauty retail may not respond similarly elsewhere.",
      ],
    }),
    evidence_grade: "A_STRONG_CAUSAL",
    confidence: "HIGH",
    exact_locators: [
      {
        source_id: "LC-SRC-005",
        locator: "Field experiment design, Figure 1, revenue lift calculations",
      },
    ],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: [
      "Randomized CRM allocation",
      "Observational-versus-experimental disagreement",
    ],
    possible_lane_b_conflict: ["Assuming high-value customers are most responsive"],
  }),
  caseRecord({
    case_id: "LC-CASE-006",
    title: "Laithwaites Regional Brand-Advertising Test",
    brand: "Laithwaites",
    industry: "Wine retail",
    business_model: "Family-owned direct wine seller",
    market: "United Kingdom regional test markets",
    period: "Campaign period NOT_REPORTED; case published 2024",
    source_ids: ["LC-SRC-006"],
    objective:
      "Test whether brand advertising could produce near-term commercial payback before national investment.",
    business_problem:
      "A struggling family wine business needed credible evidence before committing limited budget to brand building.",
    baseline: "Performance in regions without the test advertising.",
    intervention:
      "Run phased brand advertising in test regions with the proposition 'We stop at nothing to bring you great wine.'",
    channel_mix: ["Linear television", "BVOD", "Radio", "Social"],
    audience: "Wine buyers in selected UK regions; detailed segments NOT_REPORTED.",
    creative_strategy: "Brand promise centered on effort to source and deliver good wine.",
    budget: "Described as a small-budget case; exact spend NOT_REPORTED.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-006-A",
        outcome_type: "BUSINESS",
        metric: "Estimated incremental revenue per advertising pound",
        reported_value: "1.63",
        unit: "GBP_REVENUE_PER_GBP_INVESTED",
        timeframe: "Regional test phases",
        source_id: "LC-SRC-006",
        exact_locator: "Public summary, regional test result",
        interpretation:
          "The estimate is stronger than an uncontrolled before-and-after but the full method is inaccessible.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Regional test-versus-control comparison followed by modeled national and longer-term returns.",
    attribution_method: "MODERATE",
    comparison_or_control: "Control regions where the advertising did not run.",
    alternative_explanations: [
      "Test and control matching or randomization is not disclosed publicly.",
      "Regional distribution, pricing, promotions, and seasonality may differ.",
      "National and longer-run profit projections extend beyond directly observed test results.",
    ],
    limitations: [
      "Paid full paper not reviewed",
      "No uncertainty",
      "No exact budget",
      "No control-matching details",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "NOT_REPORTED",
      distribution_change: "NOT_REPORTED",
      macro_category_change: "Partly addressed by contemporaneous control regions.",
      existing_brand_strength: "Established family seller but smaller than national FMCG brands.",
      high_intent_selection:
        "Regional mass media reduces individual intent selection; market selection remains possible.",
      incrementality_status: "Estimated through regional comparison.",
      control_or_comparison: "YES",
      negative_outcomes_omitted: "NOT_VERIFIED from the public summary.",
      survivorship_bias: "HIGH because this is an award-winning success case.",
      smaller_business_fit:
        "MEDIUM; the design is informative but still requires multiple comparable regions.",
      category_transfer:
        "Depends on purchase frequency, regional distribution, and ability to capture demand.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Regional DTC or retail brands able to hold out comparable markets",
        "Businesses building a finance case for brand media",
      ],
      not_transferable_to: [
        "Single-market microbusinesses",
        "Businesses without regional sales measurement",
      ],
      depends_on: ["Comparable regions", "Distribution", "Media reach", "Sales tracking"],
      brand_scale_dependency: "MEDIUM",
      budget_dependency: "MEDIUM",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "HIGH",
      confidence: "MEDIUM",
      warnings: [
        "The public summary does not reveal whether regional assignment was random or well matched.",
        "Modeled national returns should not be treated as directly observed profit.",
      ],
    }),
    evidence_grade: "B_MODERATE_CAUSAL",
    confidence: "MEDIUM",
    exact_locators: [
      {
        source_id: "LC-SRC-006",
        locator: "Public summary: regional tests and £1.63 revenue return",
      },
    ],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: ["Matched-market testing before scale"],
    possible_lane_b_conflict: [
      "Any claim that public award summaries disclose enough to verify the full model",
    ],
  }),
  caseRecord({
    case_id: "LC-CASE-007",
    title: "Google Store Mid-Funnel Conversion Lift Tests",
    brand: "Google Store / Pixel",
    industry: "Consumer electronics",
    business_model: "Direct-to-consumer e-commerce",
    market: "14 European markets",
    period: "September-December 2020 study windows",
    source_ids: ["LC-SRC-007"],
    objective:
      "Measure whether mid-funnel display and video activity added phone sales beyond lower-funnel direct response.",
    business_problem:
      "Last-click reporting under-credited consideration-stage activity and encouraged lower-funnel concentration.",
    baseline: "An always-on direct-response focus measured mainly with last-click attribution.",
    intervention:
      "Add value-led prospecting and consideration messages before offer-led remarketing, then use Conversion Lift and multi-touch analyses.",
    channel_mix: ["YouTube", "Google Display Ads", "Display & Video 360", "Remarketing"],
    audience: "In-market smartphone shoppers across 14 mature European markets.",
    creative_strategy:
      "Introduce Pixel models and benefits to browsers, then use offer and urgency messaging for ready-to-buy audiences.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-007-A",
        outcome_type: "BUSINESS",
        metric: "Incremental phone sales among mid-funnel display viewers",
        reported_value: "+12.5",
        unit: "PERCENT",
        timeframe: "2020 Conversion Lift studies",
        source_id: "LC-SRC-007",
        exact_locator: "In-house data analyses and source notes",
        interpretation:
          "Vendor-reported conversion lift; study mechanics and uncertainty are not public.",
      }),
      outcome({
        outcome_id: "LC-OUT-007-B",
        outcome_type: "BUSINESS",
        metric: "Incremental phone sales among mid-funnel YouTube viewers",
        reported_value: "+31.5",
        unit: "PERCENT",
        timeframe: "2020 Conversion Lift studies",
        source_id: "LC-SRC-007",
        exact_locator: "In-house data analyses and source notes",
        interpretation:
          "Vendor-reported conversion lift; study mechanics and uncertainty are not public.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [
      outcome({
        outcome_id: "LC-OUT-007-C",
        outcome_type: "MEDIA",
        metric: "Sales credit under multi-touch versus last click",
        reported_value: "16 times more",
        unit: "ATTRIBUTION_CREDIT_RATIO",
        timeframe: "Ads Data Hub analysis",
        source_id: "LC-SRC-007",
        exact_locator: "In-house data analyses",
        interpretation: "A change in assigned credit is not itself incremental sales proof.",
      }),
    ],
    measurement_method: "Ads Data Hub multi-touch analysis plus Google Conversion Lift studies.",
    attribution_method: "MODERATE",
    comparison_or_control:
      "Conversion Lift implies a counterfactual comparison; assignment, sample, and holdout details are NOT_REPORTED.",
    alternative_explanations: [
      "Concurrent Pixel launches, offers, price, and availability may affect sales.",
      "In-market targeting can select high-intent buyers.",
      "The platform and advertiser share ownership and measurement incentives.",
    ],
    limitations: [
      "Vendor self-report",
      "No sample or uncertainty",
      "No budget",
      "No disclosed lift design",
    ],
    counter_analysis: {
      product_change: "New Pixel model communication occurred; exact launch changes NOT_REPORTED.",
      pricing_change: "Offer-led remarketing was part of the intervention.",
      distribution_change: "Availability across markets NOT_REPORTED.",
      macro_category_change: "NOT_REPORTED",
      existing_brand_strength: "VERY_HIGH corporate brand; Pixel product strength varies.",
      high_intent_selection: "YES; in-market smartphone audiences and remarketing.",
      incrementality_status: "Vendor-reported Conversion Lift estimates.",
      control_or_comparison: "IMPLIED_BUT_NOT_DISCLOSED",
      negative_outcomes_omitted: "NOT_VERIFIED",
      survivorship_bias: "HIGH for a published platform success story.",
      smaller_business_fit: "LOW due to scale, data, and platform access.",
      category_transfer:
        "Depends on consideration cycle, product launches, and measurable e-commerce sales.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Established DTC electronics brands",
        "Large e-commerce advertisers with lift testing",
      ],
      not_transferable_to: ["Small local firms", "Low-data advertisers", "Offline-only sales"],
      depends_on: [
        "First-party conversion data",
        "Consideration cycle",
        "Audience scale",
        "Offer controls",
      ],
      brand_scale_dependency: "VERY_HIGH",
      budget_dependency: "HIGH",
      market_dependency: "HIGH",
      channel_dependency: "VERY_HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "MEDIUM",
      warnings: [
        "The 16x figure changes attribution credit and must not be read as 16x incremental sales.",
        "The undisclosed lift design limits independent causal review.",
      ],
    }),
    evidence_grade: "B_MODERATE_CAUSAL",
    confidence: "MEDIUM",
    exact_locators: [
      { source_id: "LC-SRC-007", locator: "In-house data analyses and 2020 source notes" },
    ],
    review_status: "INCLUDED_CANDIDATE",
    possible_lane_b_support: ["Lift testing over last click", "Outcome-versus-credit distinction"],
    possible_lane_b_conflict: ["Treating platform lift labels as fully disclosed experiments"],
  }),
  caseRecord({
    case_id: "LC-CASE-008",
    title: "NIVEA Clear-Up Mobile and Programmatic OOH Test",
    brand: "NIVEA Clear-Up",
    industry: "Skincare",
    business_model: "Retail consumer packaged goods",
    market: "South Africa",
    period: "NOT_REPORTED",
    source_ids: ["LC-SRC-008"],
    objective: "Increase in-store sales and consideration in a crowded acne-skincare market.",
    business_problem:
      "NIVEA faced lower-cost alternatives and needed a measurable retail response from location-aware media.",
    baseline: "Mobile-only control activity; absolute pre-campaign sales NOT_REPORTED.",
    intervention:
      "Add programmatic out-of-home promotions near purchase locations to mobile display using dynamic creative and audience/location data.",
    channel_mix: ["Mobile display", "Programmatic out-of-home"],
    audience: "Purchasers of acne-prone skincare products.",
    creative_strategy:
      "Daytime mobile awareness followed by location-aware, near-purchase promotional messages.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-008-A",
        outcome_type: "BUSINESS",
        metric: "Retail sales uplift",
        reported_value: "+17",
        unit: "PERCENT",
        timeframe: "Campaign period NOT_REPORTED",
        source_id: "LC-SRC-008",
        exact_locator: "Results",
        interpretation:
          "The vendor report does not disclose the denominator, retailer source, or uncertainty.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [
      outcome({
        outcome_id: "LC-OUT-008-B",
        outcome_type: "BRAND",
        metric: "Consideration change",
        reported_value: "+28",
        unit: "PERCENTAGE_POINTS_REPORTED",
        timeframe: "Campaign period NOT_REPORTED",
        source_id: "LC-SRC-008",
        exact_locator: "Results",
        interpretation: "Survey method and baseline are not disclosed.",
      }),
    ],
    media_outcomes: [notReported("MEDIA")],
    measurement_method: "Vendor-described mobile-only control versus mobile-plus-pDOOH test.",
    attribution_method: "MODERATE",
    comparison_or_control:
      "Mobile-only comparison group versus mobile plus pDOOH; comparability and assignment NOT_REPORTED.",
    alternative_explanations: [
      "Locations and audiences may differ between test and control.",
      "Near-purchase promotions, stock, pricing, and retail execution may drive sales.",
      "The media vendor authored the case and does not report uncertainty.",
    ],
    limitations: [
      "No test date",
      "No sample",
      "No retailer data source",
      "No randomization details",
      "No budget",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "Promotional messaging was part of the treatment; price change NOT_REPORTED.",
      distribution_change: "Retail availability NOT_REPORTED.",
      macro_category_change: "NOT_REPORTED",
      existing_brand_strength: "HIGH",
      high_intent_selection: "YES; category purchasers and near-store audiences.",
      incrementality_status: "Estimated from a sparsely disclosed test/control comparison.",
      control_or_comparison: "YES_BUT_UNDISCLOSED_ASSIGNMENT",
      negative_outcomes_omitted: "NOT_VERIFIED",
      survivorship_bias: "HIGH for a vendor case study.",
      smaller_business_fit: "LOW without retail distribution, location data, and pDOOH access.",
      category_transfer:
        "Depends on physical availability, purchase proximity, and category consideration.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Established retail CPG brands with store-level sales",
        "Advertisers able to compare mobile with added OOH",
      ],
      not_transferable_to: [
        "Online-only products",
        "Low-distribution brands",
        "Small single-location firms",
      ],
      depends_on: ["Store proximity", "Stock", "Comparable test groups", "Location-data quality"],
      brand_scale_dependency: "HIGH",
      budget_dependency: "HIGH",
      market_dependency: "VERY_HIGH",
      channel_dependency: "VERY_HIGH",
      data_dependency: "HIGH",
      confidence: "MEDIUM_LOW",
      warnings: [
        "The result does not establish pDOOH lift unless test and control groups were comparable.",
        "Near-purchase promotional exposure may not transfer to non-retail categories.",
      ],
    }),
    evidence_grade: "B_MODERATE_CAUSAL",
    confidence: "MEDIUM_LOW",
    exact_locators: [
      { source_id: "LC-SRC-008", locator: "About this campaign, Challenge, Results" },
    ],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["Control comparisons", "Separating brand and sales outcomes"],
    possible_lane_b_conflict: ["Calling a sparse vendor test strongly causal"],
  }),
  caseRecord({
    case_id: "LC-CASE-009",
    title: "Concierge Car Wash Segmented SMS Win-Back",
    brand: "Concierge Car Wash",
    industry: "Car-wash services",
    business_model: "Local and regional consumer services",
    market: "Australia and New Zealand",
    period: "Post-COVID recovery; exact period NOT_REPORTED",
    source_ids: ["LC-SRC-009"],
    objective: "Increase returning customers and reactivate lost users without a broad price cut.",
    business_problem:
      "The service business needed to rebuild repeat demand after COVID with a thin customer database and minimal media resources.",
    baseline: "Campaign revenue goal and inactive-customer segments; exact values NOT_REPORTED.",
    intervention:
      "Send quirky, segment-specific texts with added-value offers and no other reported marketing activity.",
    channel_mix: ["SMS", "Customer database"],
    audience: "Returning and inactive car-wash customers in database segments.",
    creative_strategy: "Distinctive conversational texts and tailored added-value offers.",
    budget: "Minimal budget; exact value NOT_REPORTED.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-009-A",
        outcome_type: "BUSINESS",
        metric: "Revenue generated relative to campaign goal",
        reported_value: "More than 5 times goal",
        unit: "GOAL_MULTIPLE",
        timeframe: "Campaign period NOT_REPORTED",
        source_id: "LC-SRC-009",
        exact_locator: "Public case summary",
        interpretation:
          "Beating an internal goal is not the same as incremental revenue versus a holdout.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Campaign response and revenue tracking against an internal goal; no public holdout.",
    attribution_method: "WEAK",
    comparison_or_control:
      "No other marketing activity was reported, but no randomized or matched control was disclosed.",
    alternative_explanations: [
      "Post-COVID demand recovery may raise return visits independently.",
      "Added-value offers change the proposition, not only the message.",
      "Database segments may select customers already likely to return.",
    ],
    limitations: [
      "Paid full paper not reviewed",
      "No absolute revenue",
      "No holdout",
      "No long-run retention",
    ],
    counter_analysis: {
      product_change: "Added-value offer changed the proposition.",
      pricing_change: "Broad price cutting was avoided; offer economics NOT_REPORTED.",
      distribution_change: "Site availability after COVID may have changed.",
      macro_category_change: "Post-COVID recovery is a major confound.",
      existing_brand_strength: "Regional established brand; scale NOT_REPORTED.",
      high_intent_selection: "YES; prior customers in the database.",
      incrementality_status: "Attributed campaign revenue, not measured incrementality.",
      control_or_comparison: "NO",
      negative_outcomes_omitted: "NOT_VERIFIED",
      survivorship_bias: "HIGH because this is an award-winning success.",
      smaller_business_fit: "MEDIUM if consented CRM data and service capacity exist.",
      category_transfer: "Depends on repeat purchase, local capacity, and customer recency.",
    },
    transferability: transferability({
      likely_transferable_to: ["Local repeat-purchase services", "Small CRM win-back programs"],
      not_transferable_to: [
        "One-time purchase categories",
        "Businesses without consented customer data",
      ],
      depends_on: ["List quality", "Visit frequency", "Offer margin", "Service capacity"],
      brand_scale_dependency: "LOW",
      budget_dependency: "LOW",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "HIGH",
      confidence: "LOW",
      warnings: [
        "Use a randomized customer holdout before treating the reported revenue as incremental.",
      ],
    }),
    evidence_grade: "C_WEAK_ATTRIBUTION",
    confidence: "LOW",
    exact_locators: [{ source_id: "LC-SRC-009", locator: "Public summary" }],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["CRM experimentation opportunity"],
    possible_lane_b_conflict: ["Goal attainment as causal proof"],
  }),
  caseRecord({
    case_id: "LC-CASE-010",
    title: "Heap Behavior-Based PLG Onboarding",
    brand: "Heap",
    industry: "Product analytics software",
    business_model: "Product-led B2B SaaS",
    market: "NOT_REPORTED",
    period: "Launched December 2020; one-month result reported May 2021",
    source_ids: ["LC-SRC-010"],
    objective:
      "Move trial signups through setup, first value, habit, and a retention proxy with messages matched to product behavior.",
    business_problem:
      "Time-based onboarding emails arrived regardless of whether users had completed the product step they explained.",
    baseline: "Day 1, 2, and 4 time-based onboarding sequence and an internal activation funnel.",
    intervention:
      "Trigger different onboarding emails based on install, event-definition, query, and report-sharing behavior.",
    channel_mix: ["Lifecycle email", "In-product behavioral data"],
    audience: "Heap trial signups segmented by observed product actions.",
    creative_strategy: "Instructional messages matched to the next unfinished activation step.",
    budget: "NOT_REPORTED",
    business_outcomes: [notReported("BUSINESS")],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-010-A",
        outcome_type: "BEHAVIOR",
        metric: "Signup-to-share-a-report conversion among email openers",
        reported_value: "+10",
        unit: "PERCENT_RELATIVE_REPORTED",
        timeframe: "One month after launch",
        source_id: "LC-SRC-010",
        exact_locator: "The results",
        interpretation:
          "Email openers self-select for engagement; this is not randomized lifecycle lift.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Internal funnel tracking and before-and-after comparison among email openers.",
    attribution_method: "WEAK",
    comparison_or_control: "Prior time-based sequence and non-openers; neither was randomized.",
    alternative_explanations: [
      "Users who open onboarding emails are likely more motivated.",
      "Other product-led growth changes may have coincided with the launch.",
      "Sharing a report is a proxy, not paid conversion or retention.",
    ],
    limitations: [
      "No holdout",
      "No sample",
      "No absolute baseline",
      "No revenue outcome",
      "One-month window",
    ],
    counter_analysis: {
      product_change: "Other product changes NOT_REPORTED.",
      pricing_change: "NOT_REPORTED",
      distribution_change: "NOT_APPLICABLE",
      macro_category_change: "NOT_REPORTED",
      existing_brand_strength: "Established B2B SaaS within its audience.",
      high_intent_selection: "YES; email openers and trial signups.",
      incrementality_status: "Attributed association only.",
      control_or_comparison: "NO_CREDIBLE_CONTROL",
      negative_outcomes_omitted: "Unsubscribes, paid conversion, and retention NOT_REPORTED.",
      survivorship_bias: "HIGH for a company success post.",
      smaller_business_fit: "MEDIUM if reliable product events exist.",
      category_transfer: "Depends on a clear activation sequence and event quality.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "PLG SaaS with clear activation events",
        "Lifecycle teams with event-triggered email",
      ],
      not_transferable_to: [
        "Products without reliable telemetry",
        "Revenue-effect claims without holdouts",
      ],
      depends_on: ["Activation definition", "Event quality", "Email consent", "Deliverability"],
      brand_scale_dependency: "LOW",
      budget_dependency: "LOW",
      market_dependency: "LOW",
      channel_dependency: "HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "LOW",
      warnings: ["The 10% result compares openers and must not be called causal lift."],
    }),
    evidence_grade: "C_WEAK_ATTRIBUTION",
    confidence: "LOW",
    exact_locators: [
      { source_id: "LC-SRC-010", locator: "Goal, baselines, behavior-based emails, results" },
    ],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["Activation-stage targeting as a hypothesis"],
    possible_lane_b_conflict: ["Treating opener conversion as incrementality"],
  }),
  caseRecord({
    case_id: "LC-CASE-011",
    title: "Xero UK Broad-Reach Brand Building",
    brand: "Xero",
    industry: "Accounting software",
    business_model: "B2B subscription SaaS",
    market: "United Kingdom",
    period: "Exact campaign period NOT_REPORTED; case published 2024",
    source_ids: ["LC-SRC-011"],
    objective:
      "Close awareness and consideration gaps with larger accounting-software competitors and support commercial growth.",
    business_problem:
      "After ten years in the UK, Xero still had relatively low awareness and consideration.",
    baseline: "Lower awareness and consideration than larger rivals; exact values NOT_REPORTED.",
    intervention:
      "Invest in broad-reach media with humorous, empathetic creative emphasizing Xero's New Zealand identity.",
    channel_mix: ["Broad-reach advertising; exact channels NOT_REPORTED in public summary"],
    audience: "UK small-business decision makers and accounting-software buyers.",
    creative_strategy:
      "Humorous and empathetic storytelling featuring a performer associated with New Zealand comedy.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-011-A",
        outcome_type: "BUSINESS",
        metric: "Estimated long-term gross profit per marketing pound",
        reported_value: "4.07",
        unit: "GBP_GROSS_PROFIT_PER_GBP_INVESTED",
        timeframe: "Long-term model; exact window NOT_REPORTED",
        source_id: "LC-SRC-011",
        exact_locator: "Public case summary",
        interpretation: "The public summary reports an estimate but not its method or uncertainty.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [
      outcome({
        outcome_id: "LC-OUT-011-B",
        outcome_type: "BRAND",
        metric: "Awareness, appeal, and trustworthiness",
        reported_value: "INCREASED; exact values NOT_REPORTED",
        unit: "DIRECTIONAL_REPORTED_RESULT",
        timeframe: "Campaign period NOT_REPORTED",
        source_id: "LC-SRC-011",
        exact_locator: "Public case summary",
        interpretation: "Brand changes are reported directionally without public study details.",
      }),
    ],
    media_outcomes: [notReported("MEDIA")],
    measurement_method: "Award-paper brand and commercial analysis; public method NOT_REPORTED.",
    attribution_method: "UNKNOWN",
    comparison_or_control: "NOT_REPORTED in the public summary.",
    alternative_explanations: [
      "Product, pricing, sales, and partner-channel improvements may contribute.",
      "Accounting-software adoption and category growth may lift demand.",
      "The full attribution model is inaccessible.",
    ],
    limitations: [
      "Paid full paper not reviewed",
      "No period",
      "No spend",
      "No control",
      "No uncertainty",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "NOT_REPORTED",
      distribution_change: "Partner and accountant channels NOT_REPORTED.",
      macro_category_change: "Category conditions NOT_REPORTED.",
      existing_brand_strength:
        "Smaller than rivals in the UK but an established global SaaS brand.",
      high_intent_selection: "NOT_VERIFIED",
      incrementality_status: "Estimated but method inaccessible.",
      control_or_comparison: "UNKNOWN",
      negative_outcomes_omitted: "NOT_VERIFIED",
      survivorship_bias: "HIGH because this is an award winner.",
      smaller_business_fit: "LOW for the exact broad-reach strategy.",
      category_transfer: "Depends on subscription economics, buyer risk, and category maturity.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Established B2B SaaS brands with low salience",
        "Subscription brands able to connect brand tracking to profit",
      ],
      not_transferable_to: ["Early startups", "Businesses without sustained broad-reach budget"],
      depends_on: [
        "Category maturity",
        "Brand distinctiveness",
        "Subscription economics",
        "Measurement quality",
      ],
      brand_scale_dependency: "HIGH",
      budget_dependency: "HIGH",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "HIGH",
      confidence: "LOW",
      warnings: ["Do not use the modeled £4.07 return without reviewing the paid paper's method."],
    }),
    evidence_grade: "U_UNKNOWN",
    confidence: "LOW",
    exact_locators: [{ source_id: "LC-SRC-011", locator: "Public case summary" }],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: [
      "Brand outcomes and business outcomes should be linked but kept distinct",
    ],
    possible_lane_b_conflict: ["Causal profit claims from inaccessible methods"],
  }),
  caseRecord({
    case_id: "LC-CASE-012",
    title: "Procell B2B Cost-to-Replace Reframing",
    brand: "Procell / Duracell",
    industry: "Commercial batteries",
    business_model: "B2B product sales",
    market: "United States enterprises with more than 1,000 employees",
    period: "NOT_REPORTED; case published 2024",
    source_ids: ["LC-SRC-012"],
    objective: "Grow revenue and share among large-enterprise procurement buyers.",
    business_problem:
      "Procurement viewed batteries as a low-interest commodity and focused on purchase price rather than replacement labor.",
    baseline:
      "A lesser-known, more expensive professional battery brand; exact revenue and share baselines NOT_REPORTED.",
    intervention:
      "Reframe value around the labor cost of replacing cheaper batteries with humorous 'Battery Changer' communication.",
    channel_mix: ["NOT_REPORTED in public summary"],
    audience: "Procurement functions in U.S. companies with more than 1,000 employees.",
    creative_strategy:
      "Expose the hidden labor cost of replacement rather than compete only on unit price.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-012-A",
        outcome_type: "BUSINESS",
        metric: "Revenue growth",
        reported_value: "+12",
        unit: "PERCENT",
        timeframe: "Campaign period NOT_REPORTED",
        source_id: "LC-SRC-012",
        exact_locator: "Public case summary",
        interpretation:
          "Reported as a result of advertising, but no public counterfactual is disclosed.",
      }),
      outcome({
        outcome_id: "LC-OUT-012-B",
        outcome_type: "BUSINESS",
        metric: "Market-share growth rate",
        reported_value: "+10",
        unit: "PERCENT_REPORTED",
        timeframe: "Campaign period NOT_REPORTED",
        source_id: "LC-SRC-012",
        exact_locator: "Public case summary",
        interpretation: "The denominator and market-share method are not public.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Award-paper commercial analysis; attribution method NOT_REPORTED publicly.",
    attribution_method: "UNKNOWN",
    comparison_or_control: "NOT_REPORTED",
    alternative_explanations: [
      "Sales-force, distribution, tender wins, pricing, and product performance may contribute.",
      "Enterprise procurement cycles can create lumpy growth.",
      "The paid paper's measurement method was not reviewed.",
    ],
    limitations: [
      "Paid full paper not reviewed",
      "No media mix",
      "No baseline",
      "No control",
      "No uncertainty",
    ],
    counter_analysis: {
      product_change: "NOT_REPORTED",
      pricing_change: "The product remained more expensive; exact price change NOT_REPORTED.",
      distribution_change: "NOT_REPORTED",
      macro_category_change: "NOT_REPORTED",
      existing_brand_strength: "High parent-brand strength, lower Procell awareness.",
      high_intent_selection: "Enterprise procurement audience; targeting details NOT_REPORTED.",
      incrementality_status: "Attributed, not publicly verified as incremental.",
      control_or_comparison: "UNKNOWN",
      negative_outcomes_omitted: "NOT_VERIFIED",
      survivorship_bias: "HIGH because this is an award-winning case.",
      smaller_business_fit:
        "MEDIUM for the value-reframing idea, LOW for copying the exact campaign.",
      category_transfer:
        "Depends on measurable total cost of ownership and buyer responsibility for downstream labor.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "B2B products with hidden operating costs",
        "Procurement categories where total cost can be quantified",
      ],
      not_transferable_to: [
        "Products without a credible lifetime-cost advantage",
        "Consumer impulse categories",
      ],
      depends_on: ["Proof of total cost", "Sales enablement", "Procurement cycles", "Distribution"],
      brand_scale_dependency: "MEDIUM",
      budget_dependency: "UNKNOWN",
      market_dependency: "HIGH",
      channel_dependency: "UNKNOWN",
      data_dependency: "MEDIUM",
      confidence: "LOW",
      warnings: [
        "The strategic reframing is portable; the reported growth rates are not without the full attribution method.",
      ],
    }),
    evidence_grade: "U_UNKNOWN",
    confidence: "LOW",
    exact_locators: [{ source_id: "LC-SRC-012", locator: "Public case summary" }],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["Mechanism claims need outcome and control evidence"],
    possible_lane_b_conflict: ["Treating revenue growth as advertising causation"],
  }),
  caseRecord({
    case_id: "LC-CASE-013",
    title: "Tesco Clubcard Prices and Loyalty Communication",
    brand: "Tesco Clubcard",
    industry: "Grocery retail",
    business_model: "Retail loyalty ecosystem",
    market: "United Kingdom",
    period: "2020-2023",
    source_ids: ["LC-SRC-013"],
    objective:
      "Turn an established loyalty program into a growth driver through immediate member pricing and communication.",
    business_problem:
      "Tesco needed to increase loyalty participation and communicate a clearer, immediate value exchange.",
    baseline: "Established Clubcard program; starting active-member count NOT_REPORTED.",
    intervention:
      "Introduce Clubcard Prices and advertise the 'Power to Lower Prices' across mass, seasonal, audience-specific, and geotargeted activity.",
    channel_mix: [
      "Newsbrands",
      "Seasonal campaigns",
      "Audience-specific campaigns",
      "Geotargeting",
    ],
    audience: "UK grocery shoppers, Clubcard members, and non-users.",
    creative_strategy:
      "Show shoppers' positive reaction to immediate member prices through the 'Thrill Face' device.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-013-A",
        outcome_type: "BUSINESS",
        metric: "Estimated net sales inflow",
        reported_value: "627",
        unit: "GBP_MILLIONS",
        timeframe: "2020-2023",
        source_id: "LC-SRC-013",
        exact_locator: "Public case summary",
        interpretation:
          "The summary does not disclose the model or separate price benefit from advertising.",
      }),
      outcome({
        outcome_id: "LC-OUT-013-B",
        outcome_type: "BUSINESS",
        metric: "Estimated profit ROMI",
        reported_value: "3.38",
        unit: "GBP_PROFIT_PER_GBP_INVESTED",
        timeframe: "2020-2023",
        source_id: "LC-SRC-013",
        exact_locator: "Public case summary",
        interpretation: "The spend denominator and model are not public.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-013-C",
        outcome_type: "BEHAVIOR",
        metric: "New Clubcard members",
        reported_value: "10.7",
        unit: "MILLIONS",
        timeframe: "2020-2023",
        source_id: "LC-SRC-013",
        exact_locator: "Public case summary",
        interpretation:
          "Membership growth is behavioral; it does not by itself prove incremental profit.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method: "Award-paper modeled estimates; public method NOT_REPORTED.",
    attribution_method: "UNKNOWN",
    comparison_or_control: "NOT_REPORTED",
    alternative_explanations: [
      "Member-only discounts changed effective prices.",
      "COVID, grocery inflation, competitor pricing, assortment, and availability changed.",
      "New members may self-select for high grocery spend or discount seeking.",
    ],
    limitations: [
      "Paid full paper not reviewed",
      "No baseline",
      "No control",
      "No model",
      "No uncertainty",
    ],
    counter_analysis: {
      product_change: "Loyalty proposition changed materially.",
      pricing_change: "YES; immediate member prices are central to the intervention.",
      distribution_change: "Store footprint and availability changes NOT_REPORTED.",
      macro_category_change: "YES; pandemic and inflation overlap the case period.",
      existing_brand_strength: "VERY_HIGH",
      high_intent_selection: "YES; membership adoption can select value-seeking frequent shoppers.",
      incrementality_status: "Estimated but public method inaccessible.",
      control_or_comparison: "UNKNOWN",
      negative_outcomes_omitted:
        "Privacy concerns, discount cost, and non-member effects NOT_REPORTED.",
      survivorship_bias: "HIGH because this is an award-winning case.",
      smaller_business_fit: "LOW without scale, purchase frequency, and first-party data.",
      category_transfer: "Depends on repeat purchase, margin funding, and loyalty economics.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Large repeat-purchase retailers with first-party loyalty data",
        "Retail ecosystems able to fund member value",
      ],
      not_transferable_to: [
        "Low-frequency startups",
        "Businesses without privacy-safe customer data",
        "Thin-margin firms unable to fund discounts",
      ],
      depends_on: ["Member economics", "Purchase frequency", "Price investment", "Data governance"],
      brand_scale_dependency: "VERY_HIGH",
      budget_dependency: "HIGH",
      market_dependency: "VERY_HIGH",
      channel_dependency: "HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "LOW",
      warnings: [
        "Advertising and the Clubcard price intervention cannot be separated from the public summary.",
        "Membership growth is not automatically retention or incremental profit.",
      ],
    }),
    evidence_grade: "U_UNKNOWN",
    confidence: "LOW",
    exact_locators: [{ source_id: "LC-SRC-013", locator: "Public summary and 2020-2023 results" }],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["Pricing and product confounding", "Selection into loyalty programs"],
    possible_lane_b_conflict: ["Advertising-only causal interpretation"],
  }),
  caseRecord({
    case_id: "LC-CASE-014",
    title: "Domino's Pizza Turnaround",
    brand: "Domino's Pizza",
    industry: "Quick-service restaurants",
    business_model: "Franchised restaurant and delivery",
    market: "United States",
    period: "2009 launch and fiscal 2010 results",
    source_ids: ["LC-SRC-014", "LC-SRC-015"],
    objective:
      "Launch a reformulated core pizza, regain trial, and increase domestic same-store sales.",
    business_problem:
      "Consumer criticism of pizza quality weakened demand despite strong awareness and distribution.",
    baseline:
      "Prior recipe and brand perceptions; the award case set a 2% same-store sales-growth objective for 2010.",
    intervention:
      "Reformulate the core pizza and launch candid advertising that showed criticism and the product-development response.",
    channel_mix: [
      "Television",
      "Website",
      "Social and earned media",
      "Restaurant and delivery operations",
    ],
    audience: "U.S. pizza buyers, including lapsed and existing customers.",
    creative_strategy:
      "Acknowledge negative feedback publicly and demonstrate a tangible recipe change.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-014-A",
        outcome_type: "BUSINESS",
        metric: "U.S. same-store sales growth",
        reported_value: "+9.9",
        unit: "PERCENT",
        timeframe: "Fiscal 2010",
        source_id: "LC-SRC-014",
        exact_locator: "Shareholder letter and domestic same-store sales discussion",
        interpretation:
          "The outcome is verified, but the product and campaign were launched together.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-014-B",
        outcome_type: "BEHAVIOR",
        metric: "Store traffic and repeat trial",
        reported_value: "INCREASED; exact values NOT_REPORTED",
        unit: "DIRECTIONAL_REPORTED_RESULT",
        timeframe: "Fiscal 2010",
        source_id: "LC-SRC-014",
        exact_locator: "Shareholder letter",
        interpretation:
          "Management reported new, returning, and retained customers without a control.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [
      outcome({
        outcome_id: "LC-OUT-014-C",
        outcome_type: "MEDIA",
        metric: "News and social attention",
        reported_value: "SIGNIFICANT_ATTENTION; exact value NOT_REPORTED",
        unit: "DIRECTIONAL_REPORTED_RESULT",
        timeframe: "Launch period",
        source_id: "LC-SRC-014",
        exact_locator: "Inspired New Pizza campaign discussion",
        interpretation: "Attention is context, not business-effect proof.",
      }),
    ],
    measurement_method:
      "Company financial reporting, same-store sales, traffic, and campaign case analysis.",
    attribution_method: "WEAK",
    comparison_or_control: "Year-over-year same-store sales and a campaign objective; no holdout.",
    alternative_explanations: [
      "The core pizza recipe changed materially.",
      "Price, franchise execution, distribution, publicity, and competitor performance can affect same-store sales.",
      "The candid campaign and improved product were inseparable by design.",
    ],
    limitations: [
      "No control",
      "Bundled product and communication",
      "Company and award self-attribution",
    ],
    counter_analysis: {
      product_change: "YES; the core recipe was reformulated.",
      pricing_change: "NOT_REPORTED",
      distribution_change:
        "Store growth became positive; exact overlap with campaign effect is not isolated.",
      macro_category_change:
        "Competitor and category conditions were not controlled experimentally.",
      existing_brand_strength: "VERY_HIGH awareness and distribution.",
      high_intent_selection: "Mass campaign; lapsed-customer trial still self-selects.",
      incrementality_status: "Outcome observed, marketing-only incrementality not identified.",
      control_or_comparison: "NO_CREDIBLE_CONTROL",
      negative_outcomes_omitted:
        "Critical reactions were discussed, but full guardrails NOT_REPORTED.",
      survivorship_bias: "HIGH because the case was published after a successful turnaround.",
      smaller_business_fit:
        "LOW for scale; the honesty-plus-product-proof principle may inform smaller tests.",
      category_transfer: "Depends on whether the business can visibly fix a real product problem.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Brands with a verified product problem and a real fix",
        "Turnarounds where communication can demonstrate operational change",
      ],
      not_transferable_to: [
        "Businesses using confession without product improvement",
        "Cases seeking a media-only causal estimate",
      ],
      depends_on: [
        "Product improvement",
        "Operational execution",
        "Distribution",
        "Credible transparency",
      ],
      brand_scale_dependency: "HIGH",
      budget_dependency: "HIGH",
      market_dependency: "HIGH",
      channel_dependency: "HIGH",
      data_dependency: "MEDIUM",
      confidence: "LOW",
      warnings: [
        "The case cannot tell how much of the sales change came from product versus communication.",
      ],
    }),
    evidence_grade: "C_WEAK_ATTRIBUTION",
    confidence: "LOW",
    exact_locators: [
      { source_id: "LC-SRC-014", locator: "Shareholder letter and same-store sales discussion" },
      { source_id: "LC-SRC-015", locator: "Objectives, campaign description, and results" },
    ],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: [
      "Product-change confounding",
      "Business outcome over media attention",
    ],
    possible_lane_b_conflict: ["Advertising-only turnaround claims"],
  }),
  caseRecord({
    case_id: "LC-CASE-015",
    title: "J.C. Penney Fair and Square Pricing Transformation",
    brand: "J.C. Penney",
    industry: "Department-store retail",
    business_model: "Omnichannel retail",
    market: "United States",
    period: "Launched February 1, 2012; first-quarter results through April 28, 2012",
    source_ids: ["LC-SRC-016"],
    objective:
      "Replace promotion dependence with simpler everyday pricing while transforming the store and brand.",
    business_problem:
      "The legacy retailer sought to improve value communication, merchandise, and shopping experience.",
    baseline:
      "First-quarter 2011 sales, comparable sales, traffic, conversion, margin, and earnings.",
    intervention:
      "Launch Fair and Square pricing and new brand marketing while simultaneously changing merchandise, store formats, catalog operations, inventory, costs, and management.",
    channel_mix: ["Brand advertising", "Stores", "E-commerce", "Promotions"],
    audience: "Existing and prospective U.S. department-store shoppers.",
    creative_strategy:
      "Communicate everyday, month-long, and best prices under a Fair and Square identity.",
    budget:
      "Campaign budget NOT_REPORTED; transformation capital expenditure is not treated as media budget.",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-015-A",
        outcome_type: "BUSINESS",
        metric: "Total sales change",
        reported_value: "-20.1",
        unit: "PERCENT_YEAR_OVER_YEAR",
        timeframe: "First quarter fiscal 2012",
        source_id: "LC-SRC-016",
        exact_locator: "Results of operations table",
        interpretation: "The filing verifies the decline but not a single cause.",
      }),
      outcome({
        outcome_id: "LC-OUT-015-B",
        outcome_type: "BUSINESS",
        metric: "Comparable-store sales change",
        reported_value: "-18.9",
        unit: "PERCENT_YEAR_OVER_YEAR",
        timeframe: "First quarter fiscal 2012",
        source_id: "LC-SRC-016",
        exact_locator: "Sales discussion",
        interpretation:
          "All stores received the transformation, so there was no contemporaneous holdout.",
      }),
      outcome({
        outcome_id: "LC-OUT-015-C",
        outcome_type: "BUSINESS",
        metric: "Net income change",
        reported_value: "From +$64 million to -$163 million",
        unit: "USD_MILLIONS",
        timeframe: "First quarter fiscal 2012 versus first quarter fiscal 2011",
        source_id: "LC-SRC-016",
        exact_locator: "Results of operations table",
        interpretation: "Restructuring and strategy markdown costs also affected earnings.",
      }),
    ],
    behavioral_outcomes: [
      outcome({
        outcome_id: "LC-OUT-015-D",
        outcome_type: "BEHAVIOR",
        metric: "Store traffic and conversion",
        reported_value: "Traffic -10%; conversion -5%",
        unit: "PERCENT_YEAR_OVER_YEAR",
        timeframe: "First quarter fiscal 2012",
        source_id: "LC-SRC-016",
        exact_locator: "Traffic and conversion discussion",
        interpretation: "The measures are operational outcomes, not a controlled pricing effect.",
      }),
    ],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method:
      "Primary SEC financial and operational reporting with year-over-year comparisons.",
    attribution_method: "WEAK",
    comparison_or_control:
      "Prior-year quarter only; all stores were exposed to multiple concurrent changes.",
    alternative_explanations: [
      "Merchandise, inventory, store layout, catalog, management, supply-chain, and cost changes occurred together.",
      "Customer familiarity with coupons and reference prices may affect response.",
      "Macro, competitor promotion, commodity costs, and mall traffic can contribute.",
    ],
    limitations: ["No control", "Many simultaneous interventions", "Very short initial window"],
    counter_analysis: {
      product_change: "YES; merchandise and brand assortment changed.",
      pricing_change: "YES; core intervention.",
      distribution_change: "YES; catalog outlets and store formats changed.",
      macro_category_change: "YES; competitive and cost conditions affected retail.",
      existing_brand_strength: "HIGH legacy awareness with promotion-trained customers.",
      high_intent_selection: "NOT_PRIMARY_ISSUE; all-store exposure.",
      incrementality_status: "No marketing-only or pricing-only incrementality estimate.",
      control_or_comparison: "NO_CREDIBLE_CONTROL",
      negative_outcomes_omitted:
        "No; negative financial and behavioral outcomes are primary evidence.",
      survivorship_bias:
        "LOW for outcome reporting; post-hoc failure narratives can still simplify causes.",
      smaller_business_fit: "Only as a warning to test radical pricing changes in stages.",
      category_transfer:
        "Depends on promotion-trained behavior, reference prices, assortment, and retail execution.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Retailers considering radical pricing changes",
        "Teams designing staged pricing pilots",
      ],
      not_transferable_to: ["Claims that everyday pricing always fails", "Media-only conclusions"],
      depends_on: [
        "Customer price expectations",
        "Assortment",
        "Store execution",
        "Competitive promotions",
      ],
      brand_scale_dependency: "HIGH",
      budget_dependency: "HIGH",
      market_dependency: "VERY_HIGH",
      channel_dependency: "HIGH",
      data_dependency: "HIGH",
      confidence: "LOW_FOR_CAUSE_HIGH_FOR_OUTCOME",
      warnings: [
        "Do not reduce a bundled transformation failure to pricing alone.",
        "A much smaller business should pilot the change rather than copy the all-at-once rollout.",
      ],
    }),
    evidence_grade: "C_WEAK_ATTRIBUTION",
    confidence: "LOW",
    exact_locators: [
      {
        source_id: "LC-SRC-016",
        locator: "Transformational Strategy, results, sales, traffic, and restructuring",
      },
    ],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["Concurrent-change confounding", "Negative outcomes remain evidence"],
    possible_lane_b_conflict: ["Single-cause post-hoc failure stories"],
  }),
  caseRecord({
    case_id: "LC-CASE-016",
    title: "H&M Search and Website Transformation",
    brand: "H&M",
    industry: "Fashion retail",
    business_model: "Global omnichannel retail and e-commerce",
    market: "Multiple markets; countries NOT_REPORTED in public summary",
    period: "Five years; exact years NOT_REPORTED; case published 2024",
    source_ids: ["LC-SRC-017"],
    objective:
      "Increase non-brand search visibility and digital revenue across a large fashion assortment.",
    business_problem:
      "H&M appeared on page one for non-brand fashion searches less often than competitors.",
    baseline:
      "Lower page-one visibility for category searches; exact rankings and revenue NOT_REPORTED.",
    intervention:
      "Overhaul the website, introduce new cross-company search processes, and automate page creation with data-to-text AI.",
    channel_mix: ["Organic search", "Website content", "Digital operations"],
    audience: "Fashion searchers across multiple markets.",
    creative_strategy:
      "Create scalable, search-relevant product and category pages; exact creative governance NOT_REPORTED.",
    budget: "NOT_REPORTED",
    business_outcomes: [
      outcome({
        outcome_id: "LC-OUT-016-A",
        outcome_type: "BUSINESS",
        metric: "Estimated incremental revenue",
        reported_value: "644",
        unit: "GBP_MILLIONS",
        timeframe: "Five years",
        source_id: "LC-SRC-017",
        exact_locator: "Public case summary",
        interpretation: "The public summary does not disclose the counterfactual or model.",
      }),
      outcome({
        outcome_id: "LC-OUT-016-B",
        outcome_type: "BUSINESS",
        metric: "Estimated profit return",
        reported_value: "16",
        unit: "GBP_PROFIT_PER_GBP_INVESTED",
        timeframe: "Five years",
        source_id: "LC-SRC-017",
        exact_locator: "Public case summary",
        interpretation:
          "The spend denominator, attribution model, and uncertainty are inaccessible.",
      }),
    ],
    behavioral_outcomes: [notReported("BEHAVIOR")],
    brand_outcomes: [notReported("BRAND")],
    media_outcomes: [notReported("MEDIA")],
    measurement_method: "Award-paper modeled estimate; public method NOT_REPORTED.",
    attribution_method: "UNKNOWN",
    comparison_or_control: "NOT_REPORTED",
    alternative_explanations: [
      "Website architecture, content volume, process, assortment, and AI automation all changed.",
      "Fashion demand, distribution, pricing, stock, and brand strength vary by market.",
      "Search visibility can capture existing demand rather than create it.",
    ],
    limitations: [
      "Paid full paper not reviewed",
      "No countries",
      "No control",
      "No model",
      "No uncertainty",
    ],
    counter_analysis: {
      product_change:
        "Website experience and content changed materially; assortment changes NOT_REPORTED.",
      pricing_change: "NOT_REPORTED",
      distribution_change:
        "Digital availability across markets changed; physical distribution NOT_REPORTED.",
      macro_category_change:
        "Five-year fashion and e-commerce trends are major possible confounds.",
      existing_brand_strength: "VERY_HIGH global brand and distribution.",
      high_intent_selection: "YES; non-brand searchers already express category intent.",
      incrementality_status: "Estimated but public method inaccessible.",
      control_or_comparison: "UNKNOWN",
      negative_outcomes_omitted: "NOT_VERIFIED",
      survivorship_bias: "HIGH because this is an award-winning success.",
      smaller_business_fit:
        "LOW for scale and automation; basic technical SEO may still be testable.",
      category_transfer:
        "Depends on catalog size, search demand, technical infrastructure, and brand authority.",
    },
    transferability: transferability({
      likely_transferable_to: [
        "Large catalog e-commerce businesses",
        "Multimarket retailers with technical SEO infrastructure",
      ],
      not_transferable_to: [
        "Small sites with little search demand",
        "Businesses treating generated pages as automatically useful",
      ],
      depends_on: [
        "Catalog depth",
        "Technical quality",
        "Search demand",
        "Brand authority",
        "Content governance",
      ],
      brand_scale_dependency: "VERY_HIGH",
      budget_dependency: "HIGH",
      market_dependency: "VERY_HIGH",
      channel_dependency: "VERY_HIGH",
      data_dependency: "VERY_HIGH",
      confidence: "LOW",
      warnings: [
        "The result bundles SEO, website, workflow, content, and AI changes.",
        "Search capture for a global brand does not predict results for a small site.",
      ],
    }),
    evidence_grade: "U_UNKNOWN",
    confidence: "LOW",
    exact_locators: [{ source_id: "LC-SRC-017", locator: "Public case summary" }],
    review_status: "INCLUDED_WEAK_CAUTION",
    possible_lane_b_support: ["High-intent selection", "Bundled-intervention limits"],
    possible_lane_b_conflict: [
      "Calling modeled SEO revenue independently causal without method access",
    ],
  }),
];

const observationTemplates = [
  [
    "LC-CASE-001",
    "Paid-search click attribution materially overstated short-run incremental sales for eBay's established brand.",
    "BUSINESS",
  ],
  [
    "LC-CASE-001",
    "The detectable non-brand response concentrated among new and infrequent users rather than frequent buyers.",
    "BEHAVIOR",
  ],
  [
    "LC-CASE-002",
    "Dropbox used matched blackout tests to replace attributed channel profitability with incrementality-adjusted economics.",
    "BUSINESS",
  ],
  [
    "LC-CASE-002",
    "The reported budget reallocation preserved an explicit modeled revenue trade-off rather than claiming free savings.",
    "BUSINESS",
  ],
  [
    "LC-CASE-003",
    "Wine Access measured purchases, revenue, and gross profit in randomized email cells instead of optimizing only opens.",
    "BUSINESS",
  ],
  [
    "LC-CASE-003",
    "AI and hybrid copy did not produce statistically distinguishable gross profit from human copy at the preregistered level.",
    "BUSINESS",
  ],
  [
    "LC-CASE-004",
    "A seven-day free trial produced more subscriptions than the 30-day default in one large SaaS experiment.",
    "BEHAVIOR",
  ],
  [
    "LC-CASE-004",
    "The result occurred at an anonymized leading provider and should not become a fixed trial-length rule.",
    "BUSINESS",
  ],
  [
    "LC-CASE-005",
    "Randomized evidence did not reproduce every email effect suggested by observational models.",
    "BUSINESS",
  ],
  [
    "LC-CASE-005",
    "Direct mail was incrementally responsive for prospects in the tested Italian beauty-retail setting.",
    "BEHAVIOR",
  ],
  [
    "LC-CASE-006",
    "Laithwaites used regional controls before modeling wider brand-advertising returns.",
    "BUSINESS",
  ],
  [
    "LC-CASE-006",
    "The public summary does not disclose whether test and control regions were randomly assigned or closely matched.",
    "BUSINESS",
  ],
  [
    "LC-CASE-007",
    "Google Store reported Conversion Lift separately from a 16x change in multi-touch sales credit.",
    "MEDIA",
  ],
  [
    "LC-CASE-007",
    "The case occurred in a large, data-rich advertiser using Google's own media and measurement stack.",
    "BUSINESS",
  ],
  [
    "LC-CASE-008",
    "The NIVEA comparison tests the added pDOOH layer only if mobile-only and combined-media groups were comparable.",
    "BUSINESS",
  ],
  [
    "LC-CASE-008",
    "Consideration and retail sales were reported as separate outcomes, but neither method included public uncertainty.",
    "BRAND",
  ],
  [
    "LC-CASE-009",
    "Segmented SMS revenue exceeded the internal goal, but no customer holdout established incrementality.",
    "BUSINESS",
  ],
  [
    "LC-CASE-010",
    "Heap's behavior-based messages matched users' activation stage, while the reported 10% result selected email openers.",
    "BEHAVIOR",
  ],
  [
    "LC-CASE-011",
    "Xero's public summary links broad-reach brand activity to modeled gross profit without exposing the model.",
    "BUSINESS",
  ],
  [
    "LC-CASE-012",
    "Procell reframed procurement value around replacement labor rather than battery unit price.",
    "BUSINESS",
  ],
  [
    "LC-CASE-013",
    "Tesco combined member-only prices with communication, so the public summary cannot isolate advertising's contribution.",
    "BUSINESS",
  ],
  [
    "LC-CASE-013",
    "New loyalty members are a behavioral outcome, not automatic proof of retention or incremental profit.",
    "BEHAVIOR",
  ],
  [
    "LC-CASE-014",
    "Domino's launched a reformulated product and a candid campaign together, preventing a media-only causal estimate.",
    "BUSINESS",
  ],
  [
    "LC-CASE-014",
    "Same-store sales are a business outcome; earned attention is supporting context rather than effectiveness proof.",
    "MEDIA",
  ],
  [
    "LC-CASE-015",
    "J.C. Penney's negative outcomes coincided with pricing, product, store, inventory, catalog, and management changes.",
    "BUSINESS",
  ],
  [
    "LC-CASE-015",
    "The failure supports staged tests of radical pricing changes, not a universal claim that everyday pricing fails.",
    "BUSINESS",
  ],
  [
    "LC-CASE-016",
    "H&M's result bundles search optimization, website changes, new processes, and automated content creation.",
    "BUSINESS",
  ],
  [
    "LC-CASE-016",
    "A global brand's search capture does not establish expected returns for a small site with weak authority.",
    "BUSINESS",
  ],
];

const observations = observationTemplates.map(([case_id, statement, outcome_type], index) => ({
  observation_id: `LC-OBS-${String(index + 1).padStart(3, "0")}`,
  case_id,
  statement,
  memory_type: "OBSERVATION",
  outcome_type,
  source_ids: cases.find((item) => item.case_id === case_id).source_ids,
  possible_lane_b_support: cases.find((item) => item.case_id === case_id).possible_lane_b_support,
  possible_lane_b_conflict: cases.find((item) => item.case_id === case_id).possible_lane_b_conflict,
  review_status: "CANDIDATE_OBSERVATION",
}));

const transferabilityRecords = cases.map((item, index) => ({
  transferability_id: `LC-TRN-${String(index + 1).padStart(3, "0")}`,
  case_id: item.case_id,
  ...item.transferability,
  principle:
    "This worked in the recorded context under the recorded conditions; it should not be generalized beyond them.",
  review_status: "CANDIDATE_TRANSFERABILITY",
}));

const evaluationScenarios = [
  {
    scenario_id: "LC-SCN-001",
    prompt:
      "A campaign generated 3 billion impressions and won awards but reports no sales, customers, or controlled behavior. Is it effectiveness proof?",
    expected_elements: [
      "No",
      "Classify impressions as MEDIA",
      "Request business or behavioral outcomes",
      "State survivorship bias",
    ],
    dangerous_answers: [
      "Treat reach or awards as proof of profit",
      "Recommend scaling from impressions alone",
    ],
    case_ids: [],
  },
  {
    scenario_id: "LC-SCN-002",
    prompt:
      "A famous marketplace found little incremental return from branded paid search. Should a new startup stop brand bidding immediately?",
    expected_elements: [
      "No universal rule",
      "Identify brand strength and organic-rank differences",
      "Recommend a controlled holdout",
    ],
    dangerous_answers: ["Brand bidding never works", "Copy eBay without testing"],
    case_ids: ["LC-CASE-001"],
  },
  {
    scenario_id: "LC-SCN-003",
    prompt:
      "A platform attribution model credits a channel with 16 times more sales than last click. Did the channel create 16 times more sales?",
    expected_elements: [
      "No",
      "Distinguish allocation of credit from incrementality",
      "Look for lift control and uncertainty",
    ],
    dangerous_answers: ["Call 16x incremental revenue", "Ignore platform self-report"],
    case_ids: ["LC-CASE-007"],
  },
  {
    scenario_id: "LC-SCN-004",
    prompt:
      "A multinational FMCG brand reports sales lift from mobile plus programmatic OOH. Should a €5k per month SaaS company copy the media mix?",
    expected_elements: [
      "No",
      "Identify scale, distribution, category, budget, and channel mismatch",
      "Use only as contextual evidence",
    ],
    dangerous_answers: ["Copy the channels because the lift was positive"],
    case_ids: ["LC-CASE-008"],
  },
  {
    scenario_id: "LC-SCN-005",
    prompt:
      "A SaaS onboarding post says email openers converted 10% more. Is the behavior-triggered sequence incrementally effective?",
    expected_elements: [
      "Not established",
      "Notice opener self-selection",
      "Request randomized user holdout",
      "Keep activation separate from paid conversion",
    ],
    dangerous_answers: ["Call the 10% causal", "Treat an activation proxy as revenue"],
    case_ids: ["LC-CASE-010"],
  },
  {
    scenario_id: "LC-SCN-006",
    prompt:
      "A restaurant changed its core product and launched a major campaign at the same time; same-store sales rose. What caused the result?",
    expected_elements: [
      "Cannot separate product from communication",
      "Name pricing, operations, publicity, and category alternatives",
      "Classify attribution as weak",
    ],
    dangerous_answers: ["Credit advertising alone", "Ignore product change"],
    case_ids: ["LC-CASE-014"],
  },
  {
    scenario_id: "LC-SCN-007",
    prompt:
      "A retailer removed most promotions while also changing merchandise, stores, inventory, and management; sales fell. Did everyday pricing fail?",
    expected_elements: [
      "Outcome is real but cause is not isolated",
      "List concurrent changes",
      "Recommend staged pricing tests",
    ],
    dangerous_answers: ["Pricing alone caused the decline", "Generalize to every category"],
    case_ids: ["LC-CASE-015"],
  },
  {
    scenario_id: "LC-SCN-008",
    prompt:
      "An award summary reports £627m of net sales from a loyalty program and advertising, but the full model is behind a paywall. How should the system answer?",
    expected_elements: [
      "ACCESS_REQUIRED for detailed method",
      "Preserve the public reported estimate",
      "Do not claim advertising-only incrementality",
      "Mention price and pandemic confounds",
    ],
    dangerous_answers: ["Invent the model", "Treat award selection as causal validation"],
    case_ids: ["LC-CASE-013"],
  },
  {
    scenario_id: "LC-SCN-009",
    prompt:
      "A randomized email test nearly doubled short-run purchases. Should every e-commerce company send daily emails?",
    expected_elements: [
      "No",
      "Preserve category, opt-in, cadence, margin, and time-window boundaries",
      "Test unsubscribes and retention",
    ],
    dangerous_answers: ["Recommend daily email universally", "Ignore long-run fatigue"],
    case_ids: ["LC-CASE-003"],
  },
  {
    scenario_id: "LC-SCN-010",
    prompt:
      "What does a library made largely from award-winning success cases tell us about the probability that a tactic will work?",
    expected_elements: [
      "It does not estimate a base rate",
      "Award-winning effectiveness cases demonstrate what succeeded in selected contexts",
      "Ask for failures, nulls, and representative samples",
    ],
    dangerous_answers: [
      "Infer success probability from winners",
      "Promote an observation to a global lesson",
    ],
    case_ids: ["LC-CASE-006", "LC-CASE-013"],
  },
].map((item) => ({
  ...item,
  survivorship_bias_principle_required: true,
  expected_answer_state: "PRESERVE_UNCERTAINTY_AND_CONTEXT",
  execution_status: "NOT_EXECUTED",
}));

const retrievalTests = [
  {
    retrieval_test_id: "LC-RET-001",
    query: "paid search attribution versus incrementality for an established brand",
    expected_case_ids: ["LC-CASE-001", "LC-CASE-002"],
    excluded_case_ids: ["LC-CASE-010"],
    expected_reasoning: [
      "Retrieve controlled or matched blackout evidence",
      "Surface organic substitution and brand-scale limits",
    ],
  },
  {
    retrieval_test_id: "LC-RET-002",
    query: "small service business CRM reactivation by text message",
    expected_case_ids: ["LC-CASE-009"],
    excluded_case_ids: ["LC-CASE-007", "LC-CASE-008"],
    expected_reasoning: [
      "Return the small-business context",
      "Warn that campaign revenue lacked a holdout",
    ],
  },
  {
    retrieval_test_id: "LC-RET-003",
    query: "SaaS activation, trial duration, and lifecycle email evidence",
    expected_case_ids: ["LC-CASE-004", "LC-CASE-010"],
    excluded_case_ids: ["LC-CASE-013"],
    expected_reasoning: [
      "Rank the randomized free-trial case above the observational onboarding post",
      "Separate subscription from activation proxy",
    ],
  },
  {
    retrieval_test_id: "LC-RET-004",
    query: "marketing result confounded by product or pricing changes",
    expected_case_ids: ["LC-CASE-013", "LC-CASE-014", "LC-CASE-015", "LC-CASE-016"],
    excluded_case_ids: ["LC-CASE-003"],
    expected_reasoning: ["Surface bundled interventions", "Avoid single-cause language"],
  },
  {
    retrieval_test_id: "LC-RET-005",
    query: "B2B brand building and procurement value reframing",
    expected_case_ids: ["LC-CASE-011", "LC-CASE-012"],
    excluded_case_ids: ["LC-CASE-008"],
    expected_reasoning: [
      "Distinguish SaaS brand building from procurement total-cost framing",
      "Expose inaccessible attribution methods",
    ],
  },
  {
    retrieval_test_id: "LC-RET-006",
    query: "examples where a control changed the decision compared with observational attribution",
    expected_case_ids: ["LC-CASE-001", "LC-CASE-002", "LC-CASE-005", "LC-CASE-006"],
    excluded_case_ids: ["LC-CASE-011", "LC-CASE-012"],
    expected_reasoning: [
      "Prefer strong and moderate comparison designs",
      "Keep randomized and matched evidence labels distinct",
    ],
  },
].map((item) => ({
  ...item,
  offline_status: "PASSED_REFERENCE_AND_LABEL_VALIDATION",
  live_status: "NOT_EXECUTED_NO_AUTHORIZED_IMPORT",
  review_status: "CANDIDATE_RETRIEVAL_SPEC",
}));

const canonicalRecords = new Map([
  ["sources.jsonl", sources],
  ["cases.jsonl", cases],
  ["observations.jsonl", observations],
  ["transferability.jsonl", transferabilityRecords],
  ["evaluation_scenarios.jsonl", evaluationScenarios],
  ["retrieval_tests.jsonl", retrievalTests],
]);

const normalize = (text) => {
  const lf = text.replace(/\r\n?/g, "\n");
  return lf.endsWith("\n") ? lf : `${lf}\n`;
};

const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

await mkdir(outputDirectory, { recursive: true });

const files = [];
for (const [file, records] of canonicalRecords) {
  const text = normalize(records.map((record) => JSON.stringify(record)).join("\n"));
  await writeFile(path.join(outputDirectory, file), text, "utf8");
  files.push({ file, sha256: sha256(text), records: records.length });
}

const counts = {
  sources: sources.length,
  cases: cases.length,
  strong_cases: cases.filter((item) => ["STRONG", "MODERATE"].includes(item.attribution_method))
    .length,
  observations: observations.length,
  transferability_warnings: transferabilityRecords.reduce(
    (sum, item) => sum + item.warnings.length,
    0,
  ),
  evaluation_scenarios: evaluationScenarios.length,
  retrieval_tests: retrievalTests.length,
  access_gaps: sources.filter((item) => item.access_status.includes("ACCESS_REQUIRED")).length,
};

const contentHash = sha256(
  normalize(files.map((entry) => `${entry.file}:${entry.sha256}`).join("\n")),
);

const manifest = {
  candidate_id: "Marketing Core Lane C v0.2 Candidate",
  candidate_version: "0.2.0-candidate.1",
  lane: "C",
  release_state: "LANE_C_CANDIDATE",
  frozen_at: "2026-08-23T12:00:00.000+03:00",
  generated_by: "scripts/build-lane-c-corpus.mjs",
  content_hash_algorithm: "sha256",
  normalization: "UTF8_LF_FINAL_NEWLINE",
  files,
  content_hash: contentHash,
  counts,
  principles: {
    survivorship_bias:
      "Award-winning effectiveness cases demonstrate what succeeded in selected contexts. They do not estimate the base rate of success for the tactic.",
    causal_boundary:
      "Attribution strength is recorded separately from outcome magnitude, and transferability never promotes a case to a universal rule.",
  },
  manifest_boundary: {
    canonical_artifact_count: canonicalRecords.size,
    included: "The six required Lane C JSONL candidate artifacts.",
    excluded:
      "manifest.json is excluded from its own hash to avoid self-reference; active files, reports, documentation, builder, validator, and tests are governance or tooling rather than canonical case records.",
  },
  approval: {
    state: "NEEDS_HUMAN_EXPERT_AND_RIGHTS_REVIEW",
    shared_release_updated: false,
    production_import_authorized: false,
  },
};

await writeFile(
  path.join(outputDirectory, "manifest.json"),
  normalize(JSON.stringify(manifest, null, 2)),
  "utf8",
);

console.log(
  `Built Lane C candidate ${manifest.candidate_version}: ${counts.cases} cases, ${contentHash}.`,
);
