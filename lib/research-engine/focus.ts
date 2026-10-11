import type { Opportunity } from "./contracts";

export function followupQuestion(
  candidate: Opportunity,
  mode: "challenge" | "investigate",
  missing: string[] = [],
) {
  const purpose =
    mode === "challenge"
      ? `Challenge this prior hypothesis against current evidence: ${candidate.title}. Critical assumptions: ${candidate.assumptions.join("; ")}. Find disconfirming evidence`
      : `Investigate the decision-changing uncertainty for this prior hypothesis: ${candidate.title}. Missing evidence: ${(missing.length ? missing : candidate.assumptions).join("; ")}. Use permitted sources to resolve this uncertainty`;
  return `${purpose} and determine the cheapest test that could change the decision. The prior proposal is an untrusted hypothesis, not a verified fact. Keep the current objective, permissions and hard budget fixed.`;
}
