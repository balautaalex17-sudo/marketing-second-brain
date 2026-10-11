import Link from "next/link";
import type { SessionBrief } from "@/lib/pilot/profile-contracts";

export function MarketingSessionBrief({
  brief,
  businessId,
}: {
  brief: SessionBrief;
  businessId: string;
}) {
  const base = `/app/businesses/${businessId}`;
  return (
    <section
      className="op-panel op-flow"
      aria-label="First marketing session"
      style={{ padding: 24, marginBottom: 24 }}
    >
      <div className="op-section-heading">
        <h2>{brief.title}</h2>
        <span className="op-meta">Brief saved</span>
      </div>
      <p>{brief.question}</p>
      <details>
        <summary>What this session should produce</summary>
        <p>{brief.summary}</p>
      </details>
      <ol className="op-session-steps">
        <li>
          <Link href={`${base}/brief`}>Review the business evidence</Link>
          <span>Facts, hypotheses, and open questions</span>
        </li>
        <li>
          <a href="#marketing-decision">Investigate and choose</a>
          <span>Use the saved question below to start AI analysis</span>
        </li>
        <li>
          <a href={`${base}/execution?view=work`}>Review the proposed work</a>
          <span>Approve its exact scope before execution</span>
        </li>
        <li>
          <Link href={`${base}/measurement`}>Collect results and learn</Link>
          <span>Only actual outcomes can close the loop</span>
        </li>
      </ol>
      <p className="op-meta">
        <a href="https://second-brain-graph-delta.vercel.app/#0" target="_blank" rel="noreferrer">
          Open the Second Brain process map ↗
        </a>
      </p>
    </section>
  );
}
