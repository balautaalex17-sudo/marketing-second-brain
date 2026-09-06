# Operator Desk: Outcrowd references and SVG assets
Date: 2026-09-06 (Europe/Bucharest)

## Current result
The user rejected the initial pale sidebar design and requested closer reference emulation, Outcrowd as the visual foundation, and SVG assets resembling a supplied layered-folder image. This revision supersedes the earlier visual acceptance and palette. The advisor was stopped when the user requested no advisor; this revision was completed directly without UI/UX skills.

The local demo now has horizontal navigation, mint/blue/coral folder metrics with live text, a dark order chart, a yellow evidence panel, larger headings, a visual study board, a company-profile cover, and compact review/activity tables. Six original SVG assets are integrated across overview, business/settings, experiments, and campaign previews. No photographs are included.

## References actually inspected
- [Signalry / Outcrowd](https://dribbble.com/shots/26997029-Signalry-Marketing-Performance-Dashboard), direct hero visually inspected: horizontal navigation, metric row, three chart panels, wide review table and decision column.
- [BrandBook / Outcrowd](https://dribbble.com/shots/27296494-BrandBook-Task-Management-Dashboard), direct hero visually inspected: strong black/white contrast, a yellow note panel, cyan chart marks, and striped data fills.
- [Outcrowd portfolio](https://dribbble.com/outcrowd): user-selected visual foundation. The app's tokens are our interpretation of inspected work, not an official Outcrowd component library.
- [Nexus / Dipa Inhouse](https://dribbble.com/shots/23038744-Nexus-Saas-Marketing-Dashboard), full preview visually inspected: compact metric cards and a broad chart area.
- [Task management / Sagor Shopon, Pinterest](https://www.pinterest.com/pin/firma-digital--1151373460972966129/), actual image visually inspected: task lanes with visual previews and a secondary task column.
- [Company profile / Untitled UI](https://dribbble.com/shots/21271952-Company-profile-settings-Untitled-UI), actual image visually inspected: shallow cover, overlapping identity mark, label/value rows, and aligned dividers.
- User's attached layered-folder screenshot: tab silhouette, white paper layers, colored front, contrasting live metric text.

## Page-to-reference map
| Page | Concrete reference and adaptation |
| --- | --- |
| Overview | Signalry navigation/grid + BrandBook dark chart/yellow note + user's folder metrics. |
| Business brief | Untitled company profile geometry; original SVG cover and product illustration using the shared Outcrowd-derived palette. |
| Settings | Same company-profile layout, aligned workspace and permission rows. |
| Data | Nexus metric/chart arrangement; BrandBook yellow readiness note and contained import table. |
| Experiments | Pinterest task-board lanes; original SVG study previews, live editor, and actual local saved drafts. |
| Review inbox | Signalry lower table/decision-column arrangement, compact source review rows. |
| Activity | Signalry table/summary arrangement; BrandBook dark summary panel. |
| Diagnosis | Signalry broad/narrow panel hierarchy; BrandBook yellow next-step note and compact evidence rows. |
| Campaign review | Pinterest visual preview cards and Signalry review/detail column, with original SVG creative previews. |

Reference geometry is adapted to actual available information. No invented revenue trends, progress percentages, customer portraits, or confidence claims were added to make a screenshot look fuller. This is close compositional emulation, not a claim of pixel-identical reproduction.

## Design system
- Canvas #F6F6F2; ink #202723; muted #687269; separators #E4E7DF.
- Action green #2B684E, dark selected navigation, white working surfaces.
- Folder fronts #D5F0DC / #CFEDFC / #FF633F. Their colors accompany explicit labels rather than implying an unsupported status.
- Dark data panel #222B25; yellow note #FFDD71; chart cyan #32B7E9, green #36A877, coral #FF7654.
- Locally hosted Geist variable font with OFL license. Page titles 34px desktop / 30px phone; working text 12–14px; primary values 37–40px.
- SVG illustrations and folder shapes live in public/fieldwork. FolderMetric renders live accessible text over decorative SVG. Responsive charts also remain real vector/data components.

## Anti-slop review
- Removed the oversized decision banner and repetitive warning stacks.
- Each graphic has a purpose: real numerical chart, product context, study preview, or metric folder.
- Removed demo controls that did not change behavior: arbitrary file selection and record type selection. The sample import now explicitly describes three fixed rows and local persistence.
- Native navigation, disclosure, search dialog, form controls, and tables remain interactive. No dead chart period selectors, fabricated trends, fake avatars, or decoration-only animation.
- One clear action per decision; secondary constraints are available in disclosures.
- Missing profit remains unknown; source conflicts remain visible. Local drafts still confer no approval or spending authority.
- Public illustrations contain no photographs or embedded external content.

## Implementation
Primary presentation files: app/operator.css; components/operator/{workspace-shell,overview,overview-charts,folder-metric,business-profile,operator-icon,evidence-inspector}.tsx.
Page-specific work: components/operator/decisions/{experiments,diagnosis}.tsx; components/operator/data/demo-data.tsx; components/operator/demo-operations.tsx; app/demo/fieldwork routes.
Demo reconciliation was added as an optional typed presentation field using the existing 120 orders / €9,600 gross / €320 refunds / €9,280 net fixture. Missing production aggregates remain unavailable.
Browser storage subscriptions preserve draft/import state across reloads without mounting effects overwriting saved values.
The six SVGs total 6,553 bytes; they contain no external fonts, embedded images, or script.

## Validation
- Production build passes with TypeScript and 25 generated pages.
- Targeted ESLint and standalone TypeScript check pass.
- Final profile-cover overlap correction checked at 1440 and 390px after rebuilding; SVG loads and the page fits both viewports.
- Sampled text contrast passes 4.5:1: mint folder 5.57, blue 5.07, coral 4.65, secondary text 4.62, yellow-note text 4.74, dark-panel secondary text 8.29. This is a targeted palette check, not accessibility certification.
- Browser verification: 35 checks, zero browser errors. All nine demo routes checked at 1440, 768, and 390px; no page overflow.
- Verified empty/stale overview states, source inspector, Escape/focus return, expandable reviews, workspace search/keyboard shortcut, activity filtering, sample import and persistence, failed import restrictions, study selection/material-edit invalidation/restore/save/duplicates/persistence, available diagnosis, simulated stop remaining pending, mobile navigation, and reduced motion.
- Report: reports/operator-ui/direct-reference-verification.json. Screenshots: reports/operator-ui/screenshots/direct-*.png.
- Repeatable local browser command: OPERATOR_BASE_URL=http://localhost:3102 node scripts/operator-ui/verify-reference.mjs (set the environment variable using the current shell's syntax).
- The mobile table fix anchors visually hidden column labels inside the table's scroll container. Keyboard tests await the panel's focus so they do not run against pre-hydration HTML.

## Boundaries
This is a local design integration, not full backend release qualification. Existing unrelated operator changes remain uncommitted. No full-repository gate, tenant-role matrix, live provider action, database migration, deployment, commit, or push was performed. The pre-existing authenticated Settings route is still absent; demo Settings is implemented. No claim of measured usability improvement or final user acceptance is made.

Three Higgsfield/Recraft photo jobs completed before the user switched to SVG-only. Those photos were not integrated and were removed from public/fieldwork. Final assets are hand-authored SVG.

## Next review
Open http://localhost:3102/demo/fieldwork and compare the folders to the user's reference. Open Experiments for the SVG study previews, Business for the illustrated profile, then inspect pricing evidence and save a local study draft. Continue authenticated integration using HANDOFF.md when separately requested.
