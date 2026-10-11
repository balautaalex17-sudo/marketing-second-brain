import { creativeInputSchema, creativeEngines } from "./contracts";
import type { Candidate, Proposal, JudgmentRun } from "@/lib/ai-judgment/contracts";

/** Only an explicit strategist engine choice creates a production specification. Never queues it. */
export function strategyCreative(candidate: Candidate, proposal: Proposal, run: JudgmentRun) {
  const engine = creativeEngines.find((value) => value === candidate.executionBrief.format);
  if (!engine || !candidate.executionBrief.draft) return undefined;
  const hook = candidate.executionBrief.message ?? candidate.title;
  const proofClaims = proposal.claims.filter((claim) =>
    candidate.executionBrief.proofClaimIds.includes(claim.id),
  );
  const destination = candidate.executionBrief.destination;
  const input = creativeInputSchema.parse({
    brief: {
      customer: candidate.audience ?? proposal.strategicThesis.customer,
      problem: proposal.strategicThesis.problem,
      promise: proposal.strategicThesis.promise,
      proof:
        proofClaims
          .map((claim) => claim.statement)
          .join("\n")
          .slice(0, 2000) || null,
      hook: hook.slice(0, 2000),
      callToAction: "Unconfirmed CTA; review the proposed action and destination",
      destination: destination && URL.canParse(destination) ? destination : null,
      outcomeMetric: candidate.successObservation.slice(0, 2000),
      intendedUse: "private_draft",
      claimEvidenceIds: [...new Set(proofClaims.flatMap((claim) => claim.evidenceIds))],
      promptVersion: run.promptVersion,
      modelVersion: run.calls.filter((call) => call.status === "completed").at(-1)?.model ?? null,
    },
    sources: [],
    spec:
      engine === "svg"
        ? {
            engine,
            width: 1080,
            height: 1350,
            background: "#FDFCF8",
            title: candidate.title,
            elements: [
              {
                tag: "text",
                id: "label",
                x: 80,
                y: 150,
                fontSize: 24,
                fill: "#5D7052",
                text: "PRIVATE CONCEPT / REVIEW REQUIRED",
              },
              ...hook
                .slice(0, 140)
                .match(/.{1,28}/g)!
                .map((text, index) => ({
                  tag: "text",
                  id: `hook-${index}`,
                  x: 80,
                  y: 340 + index * 76,
                  fontSize: 40,
                  fill: "#18271D",
                  text,
                })),
            ],
          }
        : engine === "openai_image"
          ? {
              engine,
              operation: "generate",
              prompt: candidate.executionBrief.draft.slice(0, 2000),
              size: "1024x1536",
              quality: "low",
            }
          : {
              engine,
              template: "product-demo.v1",
              width: 1080,
              height: 1920,
              fps: 30,
              background: "#FDFCF8",
              foreground: "#18271D",
              accent: "#5D7052",
              scenes: [
                {
                  title: hook.slice(0, 65),
                  caption: candidate.executionBrief.draft.slice(0, 180),
                  seconds: 8,
                  sourceAssetId: null,
                },
                {
                  title: "Review the proposed next step",
                  caption:
                    "Add genuine permitted captures, verify claims and set the exact call to action before production.",
                  seconds: 7,
                  sourceAssetId: null,
                },
              ],
            },
  });
  return { input, receipt: null };
}
