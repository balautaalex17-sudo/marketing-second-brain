# Graph performance verification

Verified 2026-09-11 in the Codex desktop browser.

## Change

Closed and off-screen SVG branch contents are held in DocumentFragments, then restored when their parent is visible and sufficiently enlarged. This removes their browser layout cost without dropping their content, IDs or coordinates. The graph uses one continuous SVG canvas.

Wheel input accumulates into an anchored target and eases toward it with requestAnimationFrame. Drag updates are batched to one paint per frame. Reduced-motion preference skips easing. DOM references and zoom formatters are cached, unchanged visibility is not rewritten, and closed detail drawers are not rebuilt during navigation.

## Measurements

Compared the previously published graph with the optimized local graph in the same desktop browser, Romanian, starting at the 5.2.rule execution recipe. Each run used eight scroll actions at the same point, alternating four pairs of up/down with amount 18. Chrome Performance metric deltas were collected around the input loop.

| Metric | Previous published graph | Optimized local graph |
| --- | ---: | ---: |
| Active layout objects at the deep view | 37,741 | 935 |
| Layout duration, seconds | 0.877118 | 0.433672 |
| Layout passes | 8 | 60 |
| Average layout duration per pass, milliseconds | 109.64 | 7.23 |
| Total task duration, seconds | 1.592729 | 0.620499 |
| Script duration, seconds | 0.054705 | 0.055291 |

The new version performs more, smaller updates because zoom is animated. These are local measurements, not a guaranteed frame rate or a device-wide benchmark. The sampling window ended after the input loop and may exclude a short easing tail. CPU sampling identified native browser/layout work as the primary cost. A preliminary CSS-only hiding attempt retained about 37,700 layout objects, so it was replaced with actual branch detachment.

## Functional checks

- Build assertions passed: 30 processes, 180 steps, 900 original fields, 180 execution recipes, 393 nested graphs and 2,200 addressable nodes.
- Real wheel input into the 5.2 execution recipe retained its full AI instructions and restored the overview when returning to Start.
- Search for 29.6 restored the distant shared-controls branch and its input/operation/check/outcome fields. The Read drawer showed the corresponding instructions and source status.
- Switching Romanian to English at that depth rebuilt the mounted branches while preserving location and content.
- A real pointer drag moved the camera by exactly 140 horizontal and -80 vertical pixels without changing scale. Releasing cleared the dragging state.
- Emulated reduced-motion wheel input updated the graph correctly; the emulation was reset afterward.
- The browser's full SVG Blob contained all 2,200 nodes and the full-visibility override. Full export comes from the original scene, independently of mounted branches.
- Save this view downloaded a valid XML SVG with a 1280 by 591 canvas and 33 currently mounted nodes. The browser automation download event timed out, but the downloaded file was found and parsed successfully.
- The updated production alias returned HTTP 200 for the page and all five downloads, with every file matching its local SHA-1. Live deep zoom used 42 mounted nodes, then Start restored the overview. No browser errors were reported. Temporary viewport and reduced-motion overrides were reset.
- No physical phone pinch test was performed for this change.

Production deployment and public-file integrity are recorded in vercel-publication.json and published-assets-verification.json.
