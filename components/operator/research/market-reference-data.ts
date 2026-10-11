/** UI-only illustrative records from the user's reference. Never used by the research engine. */
export type MarketSignal = {
  id: string;
  statement: string;
  category: string;
  direction: "up" | "right" | null;
  impact: "High" | "Medium" | "Unassessed";
  confidence: "Strong" | "Moderate" | "Mixed" | "Weak" | "Unassessed";
  updated: string;
  updatedAt?: string;
  supporting: number;
  opposing: number;
  evidenceIds: string[];
  meta: string[];
  observed: string;
  observationLabel?: string;
  unavailable?: number;
  explanation: string;
  implication: string;
  uncertainty: string;
  next: string;
  opportunities: { id: string; title: string; rank: number | null }[];
};

const rows = [
  [
    "Enterprise buyers are shifting toward smaller, lower-commitment plans",
    "Demand",
    "up",
    "High",
    12,
    "Strong",
    "Today",
  ],
  [
    "New low-cost substitute emerging in European market",
    "Substitute",
    "up",
    "High",
    8,
    "Moderate",
    "2 hours ago",
  ],
  [
    "Distribution is moving toward marketplace models",
    "Distribution",
    "right",
    "Medium",
    6,
    "Strong",
    "Yesterday",
  ],
  [
    "Search interest increasing for lightweight solutions",
    "Customer behavior",
    "up",
    "Medium",
    7,
    "Moderate",
    "2 days ago",
  ],
  [
    "Competitor expanding into adjacent segment",
    "Competitors",
    "up",
    "High",
    9,
    "Mixed",
    "2 days ago",
  ],
  [
    "Regulatory changes may affect data requirements",
    "Regulation",
    "up",
    "Medium",
    5,
    "Moderate",
    "3 days ago",
  ],
  [
    "Growing interest in outcome-based pricing",
    "Pricing",
    "up",
    "Medium",
    4,
    "Moderate",
    "3 days ago",
  ],
  [
    "Mid-market segment shows higher adoption rate",
    "Demand",
    "up",
    "High",
    10,
    "Strong",
    "4 days ago",
  ],
  [
    "Alternative workflows gaining traction",
    "Substitute",
    "up",
    "Medium",
    6,
    "Moderate",
    "5 days ago",
  ],
  [
    "Geographic expansion in APAC accelerating",
    "Geography",
    "up",
    "Medium",
    5,
    "Moderate",
    "5 days ago",
  ],
  [
    "Channel partners increasing focus on SMB",
    "Distribution",
    "up",
    "Medium",
    4,
    "Weak",
    "6 days ago",
  ],
  [
    "AI-native solutions entering core category",
    "Technology",
    "up",
    "High",
    8,
    "Moderate",
    "1 week ago",
  ],
  [
    "Customer prioritizing integration capabilities",
    "Customer behavior",
    "up",
    "Medium",
    5,
    "Moderate",
    "1 week ago",
  ],
  [
    "Pricing pressure in commoditized segment",
    "Category",
    "up",
    "Medium",
    6,
    "Strong",
    "1 week ago",
  ],
] as const;

const contexts = [
  [
    "More enterprise buyers are choosing smaller, lower-commitment plans instead of annual contracts.",
    "Buyers are seeking flexibility due to uncertain budgets and a preference for faster time-to-value.",
    "Could require adjustments to our pricing and packaging strategy, and create an opportunity for a lightweight entry product.",
    "Is this primarily price sensitivity or a broader preference for simpler products?",
    "Compare willingness-to-pay by segment, focusing on mid-market buyers.",
  ],
  [
    "A lower-cost alternative is appearing in European buyer comparisons.",
    "The alternative may serve buyers who need fewer features and a lower entry price.",
    "Review how our entry offer compares on price, functionality and switching costs.",
    "Does the substitute win on price alone or solve a different customer need?",
    "Compare buyer commitments and product limitations across the European segment.",
  ],
  [
    "Buyers are discovering and purchasing solutions through marketplace listings.",
    "Existing marketplaces can simplify discovery, procurement and billing.",
    "Assess a marketplace route alongside our current direct distribution.",
    "Will marketplace reach outweigh fees and reduced ownership of the customer relationship?",
    "Compare qualified acquisition and delivery costs by distribution channel.",
  ],
  [
    "Search interest is increasing for simpler, lightweight solutions.",
    "Buyers may be looking for a faster route to their first useful outcome.",
    "Test whether a lightweight entry product serves a distinct buying situation.",
    "Does search interest translate into qualified intent or paid commitments?",
    "Interview buyers searching for lightweight alternatives and record actual commitments.",
  ],
  [
    "A competitor is introducing an offer aimed at an adjacent buyer segment.",
    "The competitor may be seeking growth beyond its current core customers.",
    "Review overlap with our target segment and where our offer remains distinct.",
    "Is the expansion gaining adoption or only increasing promotional activity?",
    "Compare the new offer with verified buyer needs in the adjacent segment.",
  ],
  [
    "Proposed regulatory changes could alter the data buyers need to retain.",
    "New requirements may influence procurement and implementation decisions.",
    "Identify affected workflows before proposing changes to our product.",
    "Which requirements apply to our specific buyers and jurisdictions?",
    "Verify applicable requirements with authoritative sources and affected customers.",
  ],
  [
    "More buyer conversations include pricing tied to delivered outcomes.",
    "Buyers may prefer spending that follows demonstrable business value.",
    "Explore an outcome-based offer and its measurement and delivery costs.",
    "Can the outcome be measured and attributed reliably?",
    "Compare pricing preferences and measurement requirements in buyer interviews.",
  ],
  [
    "Mid-market buyers show higher adoption in the illustrative segment comparison.",
    "The offer may fit mid-market procurement and implementation needs.",
    "Investigate whether the segment merits a more focused entry offer.",
    "Does the adoption difference persist after accounting for acquisition source?",
    "Compare adoption and paid commitments across matched buyer segments.",
  ],
  [
    "Buyers are considering alternative workflows for the same core job.",
    "Simpler workflows may reduce implementation time or coordination costs.",
    "Compare our offer against the full workflow rather than individual features.",
    "What makes buyers keep or abandon these alternative workflows?",
    "Observe how buyers complete the job with the existing alternatives.",
  ],
  [
    "Illustrative records indicate increasing expansion activity in APAC.",
    "Businesses may be seeking growth in additional regional markets.",
    "Review local demand, distribution and support costs before entering a new region.",
    "Which local segments have verified demand and feasible delivery economics?",
    "Compare regional buyer needs and the cost of serving a focused segment.",
  ],
  [
    "Channel partners are putting more emphasis on small and medium businesses.",
    "Partners may see a larger reachable customer pool with shorter sales cycles.",
    "Investigate partner fit and the economics of a smaller entry offer.",
    "Can partners generate qualified demand at an acceptable contribution margin?",
    "Compare partner-sourced commitments, support costs and sales cycles.",
  ],
  [
    "AI-native alternatives are entering the product's core category.",
    "New capabilities may change the cost and speed of completing the customer job.",
    "Review where these alternatives improve outcomes and where buyers still face gaps.",
    "Do the new capabilities produce durable customer value?",
    "Compare verified customer outcomes using the new and existing workflows.",
  ],
  [
    "Buyers are giving more weight to integration capabilities.",
    "Customers may want to connect the product with tools they already use.",
    "Prioritize discovery around the integrations that remove meaningful friction.",
    "Which integrations influence a purchase rather than a feature request?",
    "Compare purchase decisions and implementation effort by integration need.",
  ],
  [
    "Price comparisons are becoming more prominent in a commoditized segment.",
    "Buyers may see less differentiation between the available offers.",
    "Review differentiation and delivery economics before changing price.",
    "Is the pressure segment-specific or a broader change in buyer expectations?",
    "Compare willingness-to-pay and perceived value across matched segments.",
  ],
] as const;

export const referenceMarketSignals: MarketSignal[] = rows.map((row, index) => ({
  id: `reference-signal-${index + 1}`,
  statement: row[0],
  category: row[1],
  direction: row[2],
  impact: row[3],
  supporting: row[4],
  confidence: row[5],
  updated: row[6],
  opposing: index === 0 ? 3 : row[5] === "Mixed" ? 2 : 0,
  evidenceIds: [],
  meta:
    index === 0
      ? ["Demand shift", "Global", "High relevance"]
      : [row[1], index === 1 ? "Europe" : "Global", `${row[3]} relevance`],
  observed: contexts[index][0],
  explanation: contexts[index][1],
  implication: contexts[index][2],
  uncertainty: contexts[index][3],
  next: contexts[index][4],
  opportunities: [{ id: "reference-entry", title: "Lightweight entry product", rank: 2 }],
}));

export const referenceMarketFilters = [
  "All",
  "Demand",
  "Customer behavior",
  "Category",
  "Competitors",
  "Substitutes",
  "Distribution",
  "Regulation",
  "Technology",
];

/** Exact reference trajectory; rendered only in the labelled sample workspace. */
export const referenceSignalPoints = [
  3, 3.3, 3.5, 4.3, 5.2, 5.1, 6.6, 7.9, 8.6, 8.9, 9.7, 10.3, 10.2, 9.9, 11.3, 11.6, 12.6, 14.3,
];
