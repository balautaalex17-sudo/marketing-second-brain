# Business workspace redesign

2026-09-06, local demo route `/demo/fieldwork/brief`.

Current implementation: a real Blender-built cabinet replaces the abstract sculpture. See [Business cabinet](BUSINESS_CABINET.md) for model sources, interactions, loading behavior, and verification. The earlier sculpture and numbered-index treatments below are historical.

Latest refinement: the user requested universal animated 3D artwork and removal of decorative ordinals. A projected satin-ribbon sculpture replaces the kit drawing, with blue/lavender shading, fine edges, a soft shadow, and slow transform-only ripple/turn motion. Pause/play, viewport/document-visibility suspension, and reduced-motion support are included. Removed ordinal labels from the artwork, kit items, navigation, priorities, section headings, and coverage links; factual counts and prices remain. This supersedes the numbered index and literal kit illustration described in the initial design below. Build, targeted lint, measured motion, pause/resume, offscreen suspension, reduced motion, and five-width checks pass. Evidence: `reports/operator-ui/business-sculpture-check.json` and `screenshots/business-sculpture-{1440,390}.png`.

## Accepted direction

The user requested a complete Business redesign matching the refined Overview, with considerable business detail and a distinctive, clear layout. Replace the previous cover/profile presentation with a compact identity strip, numbered section index, summary, and detailed records. Reuse the Overview's cool canvas, white surfaces, Manrope, blue/lavender accents, and restrained coral conflict cues.

The custom SVG depicts the three supplied kit components. Its finite entrance motion respects reduced-motion preferences. It is an illustration, not a chart or fabricated product photograph. Avoid another abstract diagram, generic icon collection, or wall of equally weighted cards.

## Content and interaction

- Nine sections: Business overview, Products & offers, Customers, Market & positioning, Economics, Goals & boundaries, Operations, Brand & assets, and Customer journey.
- Sixteen initial records with 134 fields covering identity, offer terms, audience needs and objections, positioning, alternatives, revenue, unit costs, targets, budget, capacity, team, messaging, assets, discovery, purchase, and retention.
- Summary prioritizes the current offer, three unresolved inputs, audience, and economic context. The lower area links to each business section.
- Search matches record names, descriptions, field labels, and current proposed or supplied values.
- Records have Details, Connections, and Evidence views. Related records and existing evidence-inspector links remain usable.
- Add record selects an area and a field template. Existing records accept proposed field edits; new local records can also be renamed and described. Drafts survive reload in the same browser.
- Editor uses a native modal with a blurred backdrop, keyboard containment, Escape/cancel, and retained inputs if saving fails.
- Direct record links and the existing `?candidate=pricing-website` link work. Identity is accessible from the name at all widths.

## Evidence and persistence boundaries

`business-catalog.ts` is the initial demo catalog. Supplied values link to the five retained `demoEvidence` entries when available; missing costs, targets, operational details, and brand or competitor information remain explicitly unsupplied. The business sample's EUR/August context is separate from the Overview's marketing chart samples.

Current confirmed price remains EUR80, with the older EUR72 website excerpt preserved as conflicting evidence. EUR9,280 is revenue after refunds, not profit. Business-summary values and supplied-field counts describe the recorded sample; local proposals do not silently replace them.

`business-drafts.ts` validates versioned browser storage under `operator-desk:fieldwork:business-drafts:v1`. Proposed values, source/context note, and update timestamp remain separate from original fields and evidence. Changed supplied fields show both the draft and original recorded value. Corrupt drafts require an explicit reset; blocked storage gives a visible error without claiming success. No authenticated fact promotion, server persistence, provider action, live inference, or deployment is introduced.

## Main implementation

- `app/demo/fieldwork/brief/page.tsx`: demo route.
- `components/operator/business/business-workspace.tsx`: summary, index, search, record views, and navigation.
- `components/operator/business/business-editor.tsx`: local record editor and template selection.
- `components/operator/business/business-art.tsx`: custom product artwork and identity mark.
- `lib/operator/business-catalog.ts`: sections, schemas, source-linked sample values, and relationships.
- `lib/operator/business-drafts.ts`: validated local draft storage and subscriptions.
- `app/business-workspace.css`: scoped styling and responsive layouts.

## Verification

- Production build and targeted ESLint pass.
- Browser checks pass for all sections, field search, offer fields, related records, source inspection, and the retained price-conflict deep link.
- New record template selection, creation, rename, field editing, reload persistence, and preservation of the original confirmed price pass.
- Modal keyboard containment, unreadable-storage recovery, and write-failure input retention pass.
- Custom SVG animation, reduced-motion override, Escape focus return, mobile editor fit, identity links, and the unchanged Overview route pass. Documentation validation passes.
- Summary, detail, record list, and evidence inspector fit 1440, 1067, 768, 390, and 320px widths without horizontal page overflow. No page errors were observed.
- See `reports/operator-ui/business-workspace-check.json` and `reports/operator-ui/screenshots/business-workspace-{1440,390}.png`.

The first test attempts matched whole wrapping labels and the framework's route-announcer alert. They were corrected to target the form control's accessible name and the specific storage alert. The corrected full check passes.

Next: review the detailed Business layout with the user. Authenticated persistence and governed promotion remain separate integration work.
