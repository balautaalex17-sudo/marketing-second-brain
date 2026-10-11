# Market readability and supporting records

2026-10-04. Local refinement of the combined Market / Customers destination, requested with Impeccable, UI UX Designer and 21st.dev component inspiration. Other workspace screens retain their existing presentation.

## Result

The findings-first layout now has icon scope tabs, a named Findings section, filter counts, a visible clear-filter action, record-kind icons and a larger evidence inspection control. Compass identifies Direction and Gauge identifies Impact. Both fields explicitly say Not assessed because the saved claims contain no measured assessment. Confidence remains unassessed; no trends, impact levels or commercial results are inferred from icons.

Investigation record, Evidence and sources, Run details and history, Mission setup and Research records share an icon/title/description/count/chevron treatment. Native details/summary retains keyboard operation and browser semantics. Adjacent source/history sections share a flat border group. Source excerpts use a quieter version of the same treatment, and inspector headings have functional icons.

Container queries adapt the summary to two columns below 640px of available main-column width, and the findings table to structured records below 820px. Those records use three metadata columns, or two below 520px. This resolves the narrow tablet table even while its sidebar remains visible. Phone scope tabs and evidence controls are at least 44px high. Chevron motion follows reduced-motion preferences.

## Implementation

- `components/operator/research/market-disclosure.tsx`: shared native disclosure summary and optional content wrapper.
- `components/operator/research/market-workspace.tsx`: icons, counts, findings hierarchy and disclosure integration.
- `components/operator/research/engine-overview.tsx`: Market-only supporting source/history/mission presentation.
- `components/operator/research/workspace.tsx`: Market-only notes summary.
- `app/market-workspace.css`: scoped presentation, responsive records and focus styling.

No package, fixture, schema, research execution or provider change was needed. Outside Market, the optional content wrapper returns its children directly to preserve the existing DOM.

## Inspiration

[Origin UI's icon, subtitle and chevron accordion on 21st.dev](https://21st.dev/@originui/components/accordion/w-icon-sub-header-and-chevron) informed the supporting record hierarchy. [21st.dev's tabs catalog](https://21st.dev/community/components/s/tabs) informed the icon scope controls. The implementation adapts these patterns to the installed Lucide and Radix/shadcn system without copying example account settings or introducing another component library.

## Verification and limits

Production build, full TypeScript, scoped lint and 43 focused unit tests pass. All 21 local production-browser checks pass with zero runtime errors. They cover desktop, phone and tablet layout at 320/390/768/1280/1440/1600px, native disclosure keyboard toggling, type filters, search recovery, evidence inspection/focus return and independent Customers records. Seven checked text/background pairs meet 4.5:1 contrast or higher. Captures and browser-check records are in `reports/operator-ui/market-polish`.

The first browser pass found 40px phone scope tabs and a cramped four-column tablet summary. Both were corrected. A type check initially ran while the production build was recreating generated route files; the sequential retry passed. Final production build is recorded in `build.log`.

The mechanical design scan reported ten advisories in pre-existing chart colors, frame radii, window-control colors and the title scale. They match the existing Market direction documented in DESIGN.md; its older generated sidecar was not regenerated during this scoped refinement. No new scan finding concerns the new icon/disclosure hierarchy.

Preview: http://127.0.0.1:4323/preview/research?tab=market . Records are illustrative sample data. This work has not been deployed or verified against an authenticated business's saved data.
