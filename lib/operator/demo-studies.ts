// Fixed, reviewable synthetic study definitions shared by Overview and Experiments.
export type DemoCandidate = {
  id: "pricing-clarity" | "customer-interviews";
  title: string;
  hypothesis: string;
  evidence: string;
  counterevidence: string;
  value: string;
  costRisk: string;
  metric: string;
  guardrails: string;
  prerequisite: string;
  stop: string;
};

export const demoStudyCandidates: readonly DemoCandidate[] = [
  {
    id: "pricing-clarity",
    title: "Pricing-clarity review",
    hypothesis:
      "If the current €80 offer is presented consistently, target customers can explain the kit, price, and included items without confusing it with the older €72 page.",
    evidence: "The synthetic brief confirms €80; the older page lists €72.",
    counterevidence: "No customer comprehension evidence is recorded.",
    value: "Information value: medium",
    costRisk: "Cost and risk: low · no spend",
    metric: "Metric: 5 of 5 reviewed price surfaces match the confirmed offer",
    guardrails: "Guardrails: do not change the actual price; preserve the €72 source for review",
    prerequisite: "Prerequisite: confirm which surfaces are in scope",
    stop: "Stop if a current authoritative price conflict remains",
  },
  {
    id: "customer-interviews",
    title: "Five-customer interview study",
    hypothesis:
      "If pricing or offer clarity is limiting consideration, five target customers will describe a recurring misunderstanding about the €80 kit or the problem it solves.",
    evidence: "120 August orders show demand exists; the offer has a price conflict.",
    counterevidence: "Orders do not reveal why people bought, declined, or refunded.",
    value: "Information value: high",
    costRisk: "Cost and risk: low · research time only",
    metric: "Metric: interview guide completed with five eligible customers",
    guardrails: "Guardrails: consent, no sensitive collection, no price change",
    prerequisite: "Prerequisite: recruit five eligible customers and approve the guide",
    stop: "Stop if recruitment or consent conditions cannot be met",
  },
];
