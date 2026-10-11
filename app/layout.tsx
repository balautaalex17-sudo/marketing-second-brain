import type { Metadata } from "next";

import "./globals.css";
import "./operator.css";
import "./marketing-overview.css";
import "./overview-tools.css";
import "./growth-brief.css";
import "./business-workspace.css";
import "./business-cabinet.css";
import "./brain-graph.css";
import "./execution.css";
import "./operator-finish.css";
import "./channels.css";
import "./explorer.css";
import "./knowledge-hub.css";
import "./unified-workspace.css";
import "./workspace-flow.css";
import "./workspace-areas.css";
import "./intelligence.css";
import "./strategy.css";
import "./research.css";
import "./delivery.css";
import "./workspace-navigation.css";
import "./research-primitives.css";
import "./research-decision.css";
import "./research-intelligence.css";
import "./market-workspace.css";
import "./workspace-consistency.css";
import "./market-reference.css";
import "./competitor-workspace.css";
import "./gaps-workspace.css";
import "./research-surfaces.css";

export const metadata: Metadata = {
  title: { default: "Operator Desk · Marketing Second Brain", template: "%s · Operator Desk" },
  description: "Business evidence, decisions and reviewable experiments.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
