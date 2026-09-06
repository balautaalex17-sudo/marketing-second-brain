# Signalry reference match

Date: 2026-09-06 (Europe/Bucharest)

The user explicitly changed the brief from retaining Operator Desk's three metrics to copying Signalry's exact metrics and content. The default `/demo/fieldwork` page now displays the supplied Marketing Performance example. The Operator Desk identity, existing navigation destinations, search, account controls, and synthetic-demo notice remain. The authenticated business Overview and its data services remain in place; existing demo scenarios remain accessible through `?scenario=business`, `empty`, and `stale`.

## Content and visual decisions

- Copied all five metric values, percentage badges, funnel labels/counts, campaign names and numerical columns, visible insight copy, goal statuses, and the visible 1200/1500 target values.
- Traffic paths, channel bar lengths, funnel heights, and sparklines reproduce the visible shapes. The screenshot supplies no underlying time series or exact channel spending totals. Insight dialogs explain that distinction.
- Preserved the screenshot's funnel badges as authored rather than asserting that they are calculated from the displayed counts. The second goal's numbers are cropped out of the reference and remain unspecified.
- Shared cool-gray canvas, white segmented active tab, white panels, 18px corners, 10px panel gaps, 20px panel padding, and large light metric values. Existing superseded shared palette overrides were removed from `app/operator.css`.
- Locally hosted [Manrope](https://fonts.google.com/specimen/Manrope), using the existing CSS font-loading mechanism. This is a visual choice, not an exact identification. The font and its [SIL Open Font License](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt) are stored in `public/fonts/`.
- Small text colors were darkened where needed for contrast, including the small labels on saturated coral. Large white goal percentages retain the reference treatment.

## Behavior

Implementation files: `components/operator/marketing-overview.tsx` (charts, table, goals, controls); `lib/operator/marketing-demo.ts` (reference sample values); `app/marketing-overview.css` (dashboard presentation); `app/operator.css` (shared font, tokens, header, and controls); `app/demo/fieldwork/page.tsx` (default demo view); `app/layout.tsx` (stylesheet import); and the Manrope font files/license in `public/fonts/`.

Paid/Organic checkboxes toggle the series. Campaign channels can be filtered and reset. Table headings sort rows. Campaigns expand to show their insight. Panel expansion restores on a second click. Insight and reporting-period dialogs support Escape and native focus restoration. Only the fixed reference period is supplied; no fictional alternative-period calculations are generated.

## Verification

- Production build passes, including TypeScript and all 25 generated pages; targeted lint passes.
- Browser checks at 1440, 1024, 768, 390, and 320px: no document overflow and no browser errors. Checked exact headline values, filter/reset, sorting, campaign disclosure, series toggles, dialog focus return, panel expand/restore, period information, search, and mobile navigation.
- Existing workflow regression: 35 checks pass across nine demo routes at desktop, tablet, and phone sizes. Includes missing/stale data, evidence inspector, review disclosure, sample import, persisted draft controls, and reduced motion.
- Inspected desktop and mobile screenshots and the built production page. Production URL: `http://127.0.0.1:3102/demo/fieldwork`.
- Evidence: `reports/operator-ui/signalry-verification.json`, `reports/operator-ui/signalry-regression-reference-verification.json`, and `reports/operator-ui/screenshots/signalry-final-{1440,390}.png`.

The initial existing capture helper still expected the old Overview heading. The new verification corrected that expectation. Browser checks then found and fixed 320px header overflow; a subsequent test selector was made exact to distinguish the Summer Launch row from its insight button.

No live measurement changes, database work, deployment, commit, or push occurred. This is visual and interaction verification of sample content, not authenticated release qualification.

Next review: open the dashboard and compare the visible content with the supplied reference; try Filter, the Paid/Organic toggles, campaign sorting, and expanded insights.
