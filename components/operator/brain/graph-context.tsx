import Link from "next/link";
import type { BrainGraph } from "@/lib/operator/brain-graph";

export function GraphContext({
  graph,
  onInspect,
  onMissing,
  onSources,
}: {
  graph: BrainGraph;
  onInspect: (id: string) => void;
  onMissing: () => void;
  onSources: () => void;
}) {
  const reviews = graph.nodes.filter((node) => node.kind === "review");
  const latest = graph.nodes
    .filter((node) => node.kind === "learning")
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];
  const gaps = graph.nodes.filter((node) => node.kind === "field" && node.missing).length;
  const blocked = graph.nodes.filter(
    (node) => node.scope === "business" && node.kind === "metric" && node.missing,
  );
  const sources = graph.nodes.filter((node) => node.id.startsWith("source:")).length;

  return (
    <aside className="ng-context" aria-label="Business context">
      <header>
        <h2>Business context</h2>
        <span>Across your business evidence</span>
      </header>
      <section className="ng-context-reviews">
        <h3>
          Review next <span>{reviews.length}</span>
        </h3>
        {reviews.length ? (
          reviews.map((node) => (
            <button key={node.id} onClick={() => onInspect(node.id)} data-context-record={node.id}>
              <span className="ng-context-status">{node.status}</span>
              <strong>
                {node.title}
                <span aria-hidden="true">↗</span>
              </strong>
              <p>{node.description}</p>
            </button>
          ))
        ) : (
          <p>No review items are recorded.</p>
        )}
      </section>
      {latest && (
        <section className="ng-context-learning">
          <h3>
            Latest learning{" "}
            {latest.date && (
              <time dateTime={latest.date}>
                {new Intl.DateTimeFormat("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                }).format(new Date(latest.date))}
              </time>
            )}
          </h3>
          <button onClick={() => onInspect(latest.id)} data-context-record={latest.id}>
            <strong>
              {latest.title}
              <span aria-hidden="true">↗</span>
            </strong>
            <p>{latest.description}</p>
          </button>
        </section>
      )}
      <section className="ng-context-evidence">
        <h3>Evidence limits</h3>
        {blocked.map((node) => (
          <button key={node.id} onClick={() => onInspect(node.id)} data-context-record={node.id}>
            <strong>
              {node.title}
              <span>Blocked</span>
            </strong>
            <p>
              {node.details.find((detail) => detail.label === "Reporting context")?.value ??
                node.description}
            </p>
          </button>
        ))}
        {gaps > 0 && (
          <button className="ng-context-gap" onClick={onMissing}>
            <span>{gaps} missing business details</span>
            <span aria-hidden="true">↗</span>
          </button>
        )}
        <Link href="/demo/fieldwork/brain?view=data" onClick={onSources}>
          Inspect {sources} source records <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </aside>
  );
}
