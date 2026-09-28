import Link from "next/link";
import { PageHeader } from "@/components/operator/primitives";
import { WorkspaceShell } from "@/components/operator/workspace-shell";

export const metadata = {
  title: "Overview preview",
  robots: { index: false, follow: false },
};

export default function PreviewOverview() {
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <PageHeader
        title="Overview"
        meta={<span className="op-meta">Sample preview</span>}
        description="Explore how Context and Strategy work together in this sample workspace."
      />
      <section className="op-content-grid" aria-label="Preview workspaces">
        <article className="op-panel">
          <h2>Context &amp; reasoning</h2>
          <p className="op-prose">
            Inspect sample sources, knowledge, assumptions, connections and evidence gaps.
          </p>
          <Link className="op-text-link" href="/preview/intelligence?section=sources">
            Open Context &amp; reasoning →
          </Link>
        </article>
        <article className="op-panel">
          <h2>Strategy &amp; priorities</h2>
          <p className="op-prose">
            Review the sample focus, direction, bottlenecks, priorities and roadmap.
          </p>
          <Link className="op-text-link" href="/preview/strategy">
            Open Strategy &amp; priorities →
          </Link>
        </article>
      </section>
      <p className="op-meta" role="note">
        Preview records are illustrative and are not connected to live business data.
      </p>
    </WorkspaceShell>
  );
}
