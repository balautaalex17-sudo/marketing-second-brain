import {
  generatePlan,
  newInvestigation,
  propose,
  revise,
  uid,
  type Investigation,
  type ResearchBrief,
  type ResearchProtocol,
  type SourceReference,
  type StudioWorkspace,
} from "./model";
import { planningFingerprint, researchSections, type ResearchSectionKey } from "./brief";

function compose(
  title: string,
  objective: string,
  sections: Partial<Record<ResearchSectionKey, string>>,
  protocol: Partial<ResearchProtocol>,
) {
  return revise(newInvestigation(objective), "Compose research brief", (next) => {
    next.brief.title = title;
    next.brief.document = researchSections.flatMap((section): ResearchBrief["document"] => {
      const text = section.key === "objective" ? objective : sections[section.key];
      return text
        ? [
            { type: "h2", sectionKey: section.key, children: [{ text: section.title }] },
            ...text.split("\n").map((value) => ({ type: "p", children: [{ text: value }] })),
          ]
        : [];
    });
    Object.assign(next.protocol, protocol);
  });
}

function build(item: Investigation) {
  return revise(item, "Build research plan", (next) => {
    next.plan.branches = generatePlan(next);
    next.plan.builtFrom = planningFingerprint(next);
  });
}

function reference(title: string, content: string, access = "Available"): SourceReference {
  return {
    id: uid(),
    title,
    kind: content ? "Document" : "Planned source",
    stage: "Assigned",
    url: "",
    type: "Internal document",
    publishedAt: "",
    retrievedAt: "",
    freshness: "Confirm the date before using as evidence",
    access,
    excerpt: content,
    size: 0,
    content,
    limitations: content
      ? "Planning context; no interview results collected."
      : "Access approval needed before collection.",
  };
}

/** Add editable planning records once, preserving existing investigations and their selection. */
export function populateOverview(current: StudioWorkspace): StudioWorkspace {
  if (current.overviewInitialized) return current;
  let buyer = compose(
    "Buyer landscape",
    "Understand which needs, buying constraints and alternatives shape the choice of a research tool.",
    {
      background:
        "Research and operations teams need a clearer way to compare tools before committing to a rollout. Focus on the evaluation process, source access and the work people need to complete.",
      questions:
        "Which needs matter most during evaluation?\nWhat prevents teams from comparing alternatives with confidence?",
      hypotheses:
        "Teams may value traceable evidence and collaboration more than the volume of generated answers.",
    },
    {
      approach: "Comparative",
      population: "Research and operations leads at B2B software companies",
      segments: ["Enterprise", "Small business"],
      geography: "Europe and North America",
    },
  );
  buyer = revise(buyer, "Add research context", (next) => {
    const guide = reference(
      "Evaluation interview guide",
      "Ask about the last tool evaluation, the people involved, evidence requirements, access constraints and alternatives considered.",
    );
    next.plan.sources = [guide, reference("Procurement requirements", "", "Restricted")];
    next.brief.referenceIds = [guide.id];
  });
  buyer = build(buyer);
  buyer = revise(buyer, "Assign procurement reference", (next) => {
    next.plan.branches[0].sourceIds.push(next.plan.sources[1].id);
    next.plan.branches[1].corroboration = "";
  });

  let adoption = build(
    compose(
      "Enterprise adoption",
      "Identify the organizational conditions needed for a research tool to become part of an enterprise team's workflow.",
      {
        background:
          "A useful evaluation must cover the path from a first trial to regular team use, including permissions, ownership and review.",
        questions:
          "Who needs to approve a rollout?\nWhich existing workflows must the tool support?",
        outcomes:
          "An adoption map, a list of integration requirements and an evidence plan for the main barriers.",
      },
      {
        approach: "Qualitative",
        population: "Enterprise research managers",
        geography: "Europe",
        methods: ["Interview analysis", "Workflow comparison"],
      },
    ),
  );
  adoption = revise(adoption, "Prepare validation review", (next) => {
    const proposal = propose(next, next.plan.branches[2].id, "Strengthen independent validation");
    if (proposal) next.proposals.push({ ...proposal, baseRevision: next.revision + 1 });
  });

  let pricing = build(
    compose(
      "Pricing sensitivity",
      "Explore willingness to pay for research software and the purchasing constraints of small teams.",
      {
        questions:
          "How do team size and buying authority affect willingness to pay?\nWhich alternatives define the acceptable price range?",
        constraints:
          "Compare stated preferences with purchasing behavior before drawing conclusions.",
      },
      {
        approach: "Quantitative",
        population: "Small business owners and team leads",
        geography: "United Kingdom",
        segments: ["Independent consultants", "Teams of 2–10"],
      },
    ),
  );
  pricing = revise(pricing, "Refine pricing scope", (next) => {
    next.protocol.segments.push("Teams of 11–50");
  });
  const positioning = compose(
    "Competitor positioning",
    "Compare how research tools describe their value, target customers and evidence standards.",
    {
      questions:
        "Which customer problems lead each competitor's positioning?\nHow are evidence quality and collaboration explained?",
    },
    { approach: "Comparative", geography: "Global" },
  );

  const workspace = structuredClone(current);
  const records = [buyer, adoption, pricing, positioning].slice(
    0,
    Math.max(0, 200 - current.investigations.length),
  );
  workspace.investigations.push(...records);
  workspace.overviewInitialized = true;
  if (!workspace.investigations.some((item) => item.id === workspace.activeId)) {
    workspace.activeId = workspace.investigations[0]?.id || "";
    workspace.preferences.selectedId = workspace.investigations[0]?.plan.branches[0]?.id || "";
  }
  return workspace;
}
