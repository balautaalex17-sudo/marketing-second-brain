import Link from "next/link";
import { EmptyState, PageHeader } from "./primitives";

export const workspacePages = {
  overview: {
    title: "Overview",
    description: "Your business performance, backed by your data.",
    empty: "No business data connected",
    detail:
      "Revenue, costs and customer outcomes will appear here when your business sources are connected.",
  },
  brief: {
    title: "Business",
    description: "Your product, customers and current offer.",
    empty: "No business profile yet",
    detail: "Connect your business to add its profile, offers and source documents.",
  },
  brain: {
    title: "Brain",
    description: "Evidence and lessons from your business.",
    empty: "No business knowledge yet",
    detail:
      "Saved sources, reviewed findings and lessons will appear here after you connect your workspace.",
  },
  execution: {
    title: "Execution",
    description: "Plan work, review outputs and learn from results.",
    empty: "No work to show",
    detail:
      "Connect your workspace to create work and review its outputs. No campaigns, creative assets or results have been loaded here.",
  },
  activity: {
    title: "Activity",
    description: "Changes and actions in your workspace.",
    empty: "No activity loaded",
    detail: "Your workspace's recorded actions will appear here once connected.",
  },
  settings: {
    title: "Settings",
    description: "Workspace access and connections.",
    empty: "No business connected",
    detail:
      "Business details, connected accounts and permissions will appear after you open your workspace.",
  },
  reviews: {
    title: "Review inbox",
    description: "Decisions and outputs waiting for your review.",
    empty: "No reviews loaded",
    detail: "Connect your workspace to see its pending reviews.",
  },
  diagnosis: {
    title: "Diagnosis",
    description: "Recommendations grounded in current evidence.",
    empty: "No diagnosis available",
    detail:
      "A diagnosis needs your business context and source data. No recommendation has been generated here.",
  },
  measurement: {
    title: "Data",
    description: "Source records and measurement quality.",
    empty: "No sources connected",
    detail:
      "Connect your workspace to import and review actual observations. Missing data is not treated as zero.",
  },
} as const;
export type WorkspacePage = keyof typeof workspacePages;
const views = ["threads", "queue", "campaigns", "experiments", "reviews", "results"] as const;
const viewLabels = {
  threads: "Threads",
  queue: "Queue",
  campaigns: "Campaigns",
  experiments: "Experiments",
  reviews: "Reviews",
  results: "Results",
};

export function UnconnectedWorkspace({
  section,
  view,
  connectionAvailable,
}: {
  section: WorkspacePage;
  view?: string;
  connectionAvailable: boolean;
}) {
  const page = workspacePages[section];
  const selectedView = views.find((candidate) => candidate === view) ?? "threads";
  return (
    <>
      <PageHeader title={page.title} description={page.description} />
      {section === "overview" && (
        <section className="op-stat-strip" aria-label="Business metrics">
          {[
            "Net revenue",
            "Contribution",
            "Operating result",
            "Paying customers",
            "Delivery cost",
          ].map((label) => (
            <div key={label}>
              <span className="op-stat-label">{label}</span>
              <strong className="op-stat-empty">Not available</strong>
              <span className="op-stat-detail">No source connected</span>
            </div>
          ))}
        </section>
      )}
      {section === "execution" && (
        <nav className="op-tabs ex-views" aria-label="Execution views">
          {views.map((item) => (
            <Link
              key={item}
              href={`/workspace/execution?view=${item}`}
              aria-current={selectedView === item ? "page" : undefined}
            >
              {viewLabels[item]}
            </Link>
          ))}
        </nav>
      )}
      <EmptyState
        title={page.empty}
        action={
          connectionAvailable
            ? { href: "/app/businesses", label: "Open your workspace" }
            : undefined
        }
      >
        <p>{page.detail}</p>
        {!connectionAvailable && <p>Account connection is not available in this preview yet.</p>}
      </EmptyState>
    </>
  );
}
