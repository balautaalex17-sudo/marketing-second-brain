"use client";

import { useState } from "react";
import { researchSample } from "@/lib/research/sample";
import { researchEngineSample } from "@/lib/research-engine/sample";
import { ResearchWorkspace } from "../workspace";

/** The existing findings and actions live inside Overview's persistent page frame. */
export default function OverviewResearch({
  section,
}: {
  section: "market" | "customers" | "competitors";
}) {
  const [initial] = useState(researchSample);
  const [engine] = useState(researchEngineSample);
  return (
    <main
      id="research-main"
      className="st-research-main"
      data-section={section}
      aria-label={
        section === "market"
          ? "Market research"
          : section === "competitors"
            ? "Competitor research"
            : "Customer research"
      }
      tabIndex={-1}
    >
      <ResearchWorkspace initial={initial} engine={engine} embedded />
    </main>
  );
}
