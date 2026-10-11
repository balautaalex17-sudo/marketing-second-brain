"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { executionTitles, strategyTitles } from "@/lib/operator/workspace-navigation";
import { ResearchLayout } from "./research/layout";

/** Every workspace uses the same frame as the user-approved Market reference. */
export function WorkspaceFrame({
  businessName,
  businessId,
  sample,
  navigation,
  contextualTools,
  children,
}: {
  businessName: string;
  businessId?: string;
  sample: boolean;
  navigation?: readonly (readonly [string, string])[];
  contextualTools: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const route = pathname.split("/").at(-1) || "overview";
  const tab = params.get("tab") || "";
  const section = params.get("section") || "knowledge";
  const gaps = ["intelligence", "memory"].includes(route) && section === "gaps";
  const areas: Record<string, string> = {
    strategy: "Strategy",
    delivery: "Work",
    intelligence: "Knowledge",
    memory: "Knowledge",
  };
  const pages: Record<string, string> = {
    overview: "Home",
    workspace: "Home",
    brief: "Business",
    brain: "Knowledge",
    channels: "Connections",
    settings: "Settings",
    activity: "Activity",
    reviews: "Review inbox",
    execution: "Work",
    measurement: "Data",
    diagnosis: "Diagnosis",
    businesses: "Businesses",
    sources: "Source Library",
    evidence: "Evidence",
    knowledge: "Reviewed claims",
    graph: "Knowledge Map",
    assumptions: "Assumptions",
    gaps: "Investigations",
    new: "New business",
    import: "Import business",
  };
  const viewLabel =
    route === "strategy"
      ? strategyTitles[tab as keyof typeof strategyTitles] || "Overview"
      : route === "delivery"
        ? executionTitles[tab as keyof typeof executionTitles] || "Production"
        : ["intelligence", "memory"].includes(route)
          ? pages[params.get("view") === "evidence" ? "evidence" : section] || "Knowledge"
          : pages[route] || "Workspace";
  return (
    <ResearchLayout
      businessName={businessName}
      businessId={businessId || "sample"}
      sample={sample}
      light
      marketView={gaps}
      navigation={null}
      activeView={gaps ? "gaps" : tab}
      areaLabel={gaps ? "Research" : areas[route] || "Workspace"}
      viewLabel={gaps ? "Gaps" : viewLabel}
      simpleNavigation={navigation}
      contextualTools={contextualTools}
    >
      <div className={`app-reference-content${contextualTools ? " app-reference-complex" : ""}`}>
        {children}
      </div>
    </ResearchLayout>
  );
}
