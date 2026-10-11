import { Suspense } from "react";
import { ResearchStudioApp } from "@/components/operator/research/studio/app";

export const metadata = {
  title: "Overview · Second Brain",
  robots: { index: false, follow: false },
};

export default function PreviewOverview() {
  return (
    <Suspense
      fallback={
        <section className="st-studio-loading" role="status" aria-busy="true">
          <h1>Opening Overview</h1>
          <p>Restoring your saved brief, sources and activity…</p>
        </section>
      }
    >
      <ResearchStudioApp />
    </Suspense>
  );
}
