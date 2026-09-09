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
