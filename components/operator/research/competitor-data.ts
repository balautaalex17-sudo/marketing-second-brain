import type { ResearchRecord } from "@/lib/research/contracts";

export type Competitor = {
  id: string;
  name: string;
  domain: string;
  kind: "Direct" | "Indirect" | "Emerging" | "Not assessed";
  share: number | null;
  growth: number | null;
  visits: number | null;
  revenue: string | null;
  revenueGrowth: number | null;
  threat: "High" | "Medium" | "Low" | "Not assessed";
  keyMove: string;
  description: string;
  trend: number[];
  strengths: string[];
  weaknesses: string[];
  moves: { at: string; text: string }[];
  implications: string[];
  intelligence: Record<string, string[]>;
  evidenceIds: string[];
  record?: ResearchRecord;
  illustrative: boolean;
};

const rows = [
  ["Notion", "notion.so", "Direct", 18.4, 12, "High", "AI features, templates", 12, "$2.0B"],
  ["Coda", "coda.io", "Direct", 6.2, 28, "High", "New AI workflow tools", 4.1, null],
  ["ClickUp", "clickup.com", "Direct", 14.1, 9, "High", "Aggressive pricing", 9.2, null],
  ["Asana", "asana.com", "Direct", 11.3, 6, "Medium", "Enterprise push", 7.4, null],
  ["Linear", "linear.app", "Indirect", 4.8, 32, "Medium", "Expanding beyond dev", 3.1, null],
  ["Obsidian", "obsidian.md", "Indirect", 3.1, 18, "Medium", "Growing community", 2, null],
  ["Roam Research", "roamresearch.com", "Indirect", 1.9, -4, "Low", "Minimal activity", 1.2, null],
  ["Anytype", "anytype.io", "Emerging", 0.7, 46, "Low", "Early traction", 0.46, null],
  ["Tana", "tana.inc", "Emerging", 0.6, 52, "Medium", "New funding round", 0.39, null],
  ["Afforai", "afforai.com", "Emerging", 0.4, 38, "Low", "Targeting researchers", 0.26, null],
  [
    "Microsoft Loop",
    "loop.microsoft.com",
    "Direct",
    8.2,
    14,
    "Medium",
    "Microsoft 365 integration",
    5.3,
    null,
  ],
  ["Evernote", "evernote.com", "Direct", 5.7, -2, "Low", "Product consolidation", 3.7, null],
] as const;

const profiles: Record<
  string,
  {
    description: string;
    strengths: string[];
    weaknesses: string[];
    positioning: string;
    pricing: string;
    content: string;
    features: string;
    acquisition: string;
  }
> = {
  Notion: {
    description:
      "Notion is an all-in-one workspace for notes, docs, tasks and more, recently doubling down on AI to drive user growth and retention.",
    strengths: [
      "Strong brand and community",
      "Wide feature set",
      "High-quality content and SEO",
      "Rapid AI integration",
    ],
    weaknesses: [
      "Complex for new users",
      "Perceived as bloated",
      "Premium pricing",
      "Slower in niche use cases",
    ],
    positioning: "An all-in-one workspace for connected teams and personal knowledge.",
    pricing: "Freemium entry; paid team plans and AI packaging.",
    content: "Templates, product tutorials, creator stories and search-led guides.",
    features: "Documents, databases, templates, collaboration and AI assistance.",
    acquisition: "Organic search, creator recommendations, templates and team expansion.",
  },
  Coda: {
    description:
      "Coda combines collaborative documents, tables and workflow automation in one workspace, with AI tools for teams building their own processes.",
    strengths: [
      "Flexible document workflows",
      "Powerful tables and formulas",
      "Connected automation",
      "Template ecosystem",
    ],
    weaknesses: [
      "Learning curve for makers",
      "Complex document setup",
      "Specialist workflow appeal",
      "Scale needs validation",
    ],
    positioning: "Documents that act like applications for collaborative teams.",
    pricing: "Maker-oriented subscription packaging.",
    content: "Workflow templates, maker tutorials and automation examples.",
    features: "Tables, formulas, Packs, automation and AI workflows.",
    acquisition: "Maker communities, templates, integrations and team adoption.",
  },
  ClickUp: {
    description:
      "ClickUp brings tasks, documents and team planning into a broad productivity suite, competing through extensive functionality and pricing.",
    strengths: [
      "Broad project toolkit",
      "Flexible views",
      "Competitive packaging",
      "Integrated team planning",
    ],
    weaknesses: [
      "Dense interface",
      "Setup complexity",
      "Feature overload",
      "Reliability needs review",
    ],
    positioning: "A comprehensive productivity suite for teams.",
    pricing: "Free entry and tiered team plans.",
    content: "Productivity guides, comparison pages and project templates.",
    features: "Tasks, dashboards, documents, goals and automation.",
    acquisition: "Search, comparison content, paid acquisition and team adoption.",
  },
  Asana: {
    description:
      "Asana focuses on structured work management, helping larger teams coordinate projects, goals and cross-functional execution.",
    strengths: [
      "Clear project structure",
      "Enterprise adoption",
      "Portfolio visibility",
      "Established integrations",
    ],
    weaknesses: [
      "Advanced tiers cost more",
      "Limited personal knowledge tools",
      "Administration overhead",
      "Complex portfolio setup",
    ],
    positioning: "Work management connecting team projects to company goals.",
    pricing: "Tiered team and enterprise subscriptions.",
    content: "Work management research, enterprise stories and process guides.",
    features: "Projects, portfolios, goals, rules and reporting.",
    acquisition: "Enterprise sales, integrations, search and customer expansion.",
  },
  Linear: {
    description:
      "Linear provides focused issue tracking and project planning for product teams, with a streamlined workflow and an expanding audience beyond development.",
    strengths: [
      "Fast focused interface",
      "Strong product-team appeal",
      "Clear issue workflows",
      "Quality integrations",
    ],
    weaknesses: [
      "Narrower feature scope",
      "Limited document flexibility",
      "Developer-centered language",
      "Broader adoption unproven",
    ],
    positioning: "Focused planning and issue management for product teams.",
    pricing: "Free entry and team subscriptions.",
    content: "Product craft, release notes and workflow guidance.",
    features: "Issues, cycles, projects, roadmaps and integrations.",
    acquisition: "Product communities, referrals and integration ecosystems.",
  },
  Obsidian: {
    description:
      "Obsidian centers on local files and linked notes, supported by an active plugin community and users who want control over their knowledge.",
    strengths: [
      "Local file ownership",
      "Flexible linking",
      "Active plugin community",
      "Customizable workflows",
    ],
    weaknesses: [
      "Setup requires effort",
      "Collaboration limitations",
      "Plugin maintenance",
      "Less guided onboarding",
    ],
    positioning: "Personal knowledge built around local, connected notes.",
    pricing: "Free personal use with optional paid services.",
    content: "Community workflows, plugin guides and knowledge tutorials.",
    features: "Markdown notes, backlinks, graph, plugins and sync.",
    acquisition: "Knowledge communities, creators and word of mouth.",
  },
  "Roam Research": {
    description:
      "Roam Research organizes personal knowledge through linked blocks and daily notes, serving a specialist audience of networked-thought users.",
    strengths: [
      "Block-level linking",
      "Daily-note workflow",
      "Specialist community",
      "Flexible knowledge structure",
    ],
    weaknesses: [
      "Niche learning curve",
      "Subscription barrier",
      "Limited visible momentum",
      "Team use needs validation",
    ],
    positioning: "Networked thought through linked blocks and daily notes.",
    pricing: "Subscription-based knowledge workspace.",
    content: "Networked-thinking tutorials and community examples.",
    features: "Linked blocks, daily notes, queries and knowledge graphs.",
    acquisition: "Specialist communities, creators and referrals.",
  },
  Anytype: {
    description:
      "Anytype offers an object-based workspace with a local-first approach, attracting early users interested in control, privacy and connected knowledge.",
    strengths: [
      "Local-first approach",
      "Flexible objects",
      "Privacy-oriented appeal",
      "Early community interest",
    ],
    weaknesses: [
      "Early ecosystem",
      "Object-model learning curve",
      "Collaboration maturity",
      "Limited proven scale",
    ],
    positioning: "Local-first connected objects for personal knowledge.",
    pricing: "Membership and storage packaging need source verification.",
    content: "Object workflows, local-first education and community stories.",
    features: "Objects, collections, relations and local storage.",
    acquisition: "Privacy communities, early adopters and referrals.",
  },
  Tana: {
    description:
      "Tana structures notes using connected nodes and supertags, targeting users who want flexible knowledge capture and AI-assisted workflows.",
    strengths: [
      "Structured note capture",
      "Flexible supertags",
      "Connected workflows",
      "Active early adopters",
    ],
    weaknesses: [
      "Learning investment",
      "Complex setup",
      "Early market position",
      "Pricing sensitivity",
    ],
    positioning: "Structured knowledge capture for flexible personal workflows.",
    pricing: "Plan and AI packaging need source verification.",
    content: "Supertag examples, workflow tutorials and community sessions.",
    features: "Nodes, supertags, queries, capture and AI workflows.",
    acquisition: "Knowledge creators, communities and early-adopter referrals.",
  },
  Afforai: {
    description:
      "Afforai focuses on research and document workflows, serving users who need help organizing sources and extracting information from their materials.",
    strengths: [
      "Focused research use case",
      "Document-centered workflows",
      "Clear audience",
      "Early growth potential",
    ],
    weaknesses: [
      "Smaller brand",
      "Narrower feature set",
      "Source quality needs review",
      "Limited proven scale",
    ],
    positioning: "Document research assistance for researchers and small teams.",
    pricing: "Research subscription packaging needs source verification.",
    content: "Research tutorials and document workflow examples.",
    features: "Source organization, document analysis and research assistance.",
    acquisition: "Research communities, education content and search.",
  },
};

/** Screenshot examples only. These never enter a connected business's research store. */
export const referenceCompetitors: Competitor[] = rows.map(
  ([name, domain, kind, share, growth, threat, keyMove, visits, revenue]) => {
    const profile = profiles[name];
    const positioning = profile?.positioning ?? `${name} offers collaborative productivity tools.`;
    return {
      id: `reference-${domain}`,
      name,
      domain,
      kind,
      share,
      growth,
      visits,
      revenue,
      revenueGrowth: name === "Notion" ? 22 : null,
      threat,
      keyMove,
      description:
        profile?.description ??
        `${name} is a productivity alternative monitored in this illustrative competitor portfolio.`,
      trend:
        name === "Notion"
          ? [4.4, 5.8, 6.8, 8.4, 9.9, 10.3, 12.5]
          : [0.56, 0.54, 0.59, 0.7, 0.77, 0.79, 1].map(
              (factor) => visits * factor * (growth < 0 ? 1.4 - factor / 2 : 1),
            ),
      strengths: profile?.strengths ?? [
        "Established distribution",
        "Connected ecosystem",
        "Recognizable brand",
        "Existing customer base",
      ],
      weaknesses: profile?.weaknesses ?? [
        "Switching complexity",
        "Broad product scope",
        "Specialist needs underserved",
        "Evidence needs verification",
      ],
      moves:
        name === "Notion"
          ? [
              { at: "2026-09-15", text: "Launched Notion AI 3.0 with new agents" },
              { at: "2026-08-28", text: "Released templates marketplace" },
              { at: "2026-07-10", text: "Partnered with Slack for deeper integration" },
              { at: "2026-06-03", text: "Raised $100M at $2B valuation" },
            ]
          : [
              { at: "2026-09-15", text: keyMove },
              { at: "2026-08-12", text: `Reviewed ${name} positioning and product messaging` },
            ],
      implications:
        name === "Notion"
          ? [
              "Accelerate our AI roadmap to match user expectations",
              "Differentiate through simplicity and focused use cases",
              "Target their underserved segments (e.g. researchers, small teams)",
            ]
          : [
              `Evaluate how ${keyMove.toLowerCase()} affects our audience`,
              `Differentiate against ${name} through focused use cases`,
              "Validate underserved needs before committing to a response",
            ],
      intelligence: {
        Strategy: [
          positioning,
          `Current monitored move: ${keyMove}.`,
          "Validate customer switching reasons before choosing a competitive response.",
        ],
        Positioning: [positioning],
        Content: [profile?.content ?? "Content strategy has not been supplied."],
        Features: [profile?.features ?? "Product feature details have not been supplied."],
        Pricing: [profile?.pricing ?? "Pricing has not been supplied."],
        "Go-to-market": [profile?.acquisition ?? "Acquisition channels have not been supplied."],
        Campaigns: [
          "No campaign evidence supplied. Active campaigns do not establish profitability.",
        ],
        Funding:
          name === "Notion"
            ? ["Raised $100M at $2B valuation, as illustrated in the supplied reference."]
            : ["Funding evidence has not been supplied."],
        Hiring: ["No hiring evidence supplied."],
      },
      evidenceIds: [],
      illustrative: true,
    };
  },
);

export function competitorFromRecord(
  record: ResearchRecord,
  findings: ResearchRecord[],
): Competitor {
  let domain = "Domain not recorded";
  try {
    const source = new URL(record.source);
    if (["https:", "http:"].includes(source.protocol)) domain = source.hostname;
  } catch {
    /* A source description is not a website address. */
  }
  const timestamp = (finding: ResearchRecord) => {
    const observed = Date.parse(finding.observedAt);
    const updated = Date.parse(finding.updatedAt);
    return Number.isFinite(observed) ? observed : Number.isFinite(updated) ? updated : 0;
  };
  const linked = findings
    .filter((finding) => finding.linkedIds.includes(record.id))
    .sort((a, b) => timestamp(b) - timestamp(a));
  return {
    id: record.id,
    name: record.title,
    domain,
    kind: "Not assessed",
    share: null,
    growth: null,
    visits: null,
    revenue: null,
    revenueGrowth: null,
    threat: "Not assessed",
    trend: [],
    keyMove: linked[0]?.title || "No recorded moves",
    description: record.summary || "No company description recorded.",
    strengths: record.strengths,
    weaknesses: record.weaknesses,
    moves: linked.map((finding) => ({
      at: finding.observedAt || finding.updatedAt,
      text: finding.title,
    })),
    implications: [record.why, record.nextAction].filter(Boolean),
    intelligence: {
      Strategy: [record.positioning, record.focus, record.why].filter(Boolean),
      Positioning: [record.positioning].filter(Boolean),
      Content: [],
      Features: [record.focus].filter(Boolean),
      Pricing: [record.price].filter(Boolean),
      "Go-to-market": [],
      Campaigns: [],
      Funding: [],
      Hiring: [],
    },
    evidenceIds: [
      ...new Set([...record.evidenceIds, ...linked.flatMap((finding) => finding.evidenceIds)]),
    ],
    record,
    illustrative: false,
  };
}
