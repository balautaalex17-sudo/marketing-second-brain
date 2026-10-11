import Link from "next/link";
import { decisionFlow, decisionStageHref } from "@/lib/operator/decision-flow";

export function DecisionFlow({
  current,
  businessId,
  cycle,
}: {
  current: string;
  businessId?: string;
  cycle?: string;
}) {
  return (
    <nav className="decision-flow" aria-label="Decision flow">
      <ol>
        {decisionFlow.map((stage, index) => (
          <li key={stage.id}>
            {index > 0 && (
              <span className="decision-flow-transition">
                {stage.id === "knowledge" && <span>validation</span>}
                <span aria-hidden="true">→</span>
              </span>
            )}
            <Link
              href={decisionStageHref(stage.id, businessId, cycle)}
              aria-current={stage.id === current ? "step" : undefined}
            >
              {stage.label}
            </Link>
          </li>
        ))}
      </ol>
      <Link className="decision-flow-return" href={decisionStageHref("evidence", businessId)}>
        Results → new evidence
      </Link>
    </nav>
  );
}
