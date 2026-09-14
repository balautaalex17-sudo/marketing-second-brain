# Mobile zoom verification

Verified 2026-09-11.

## Changes

- Two-finger zoom uses the square of the finger-distance ratio. A 2× spread now gives 4× magnification instead of 2×, so deep branches take fewer repeated gestures to reach.
- The camera is calculated from the starting gesture midpoint and camera, rather than accumulating each finger event. This keeps the same content under the moving midpoint and makes the final view independent of event order.
- Lifting one finger continues as a pan. A new second finger starts a fresh pinch. Cancellation and lost pointer capture clear the relevant gesture state. Extra simultaneous pointers are ignored.
- Mobile and coarse-pointer +/− buttons zoom 2×/½× per tap with 44×44 pixel minimum targets. Desktop mouse buttons retain 1.45× steps.
- Each input still requests one coalesced animation-frame paint. Phones skip updates to the hidden minimap and zoom label. Existing branch virtualization remains in use.

## Checks

- `mobile-zoom-check.mjs` runs the actual inline gesture handlers against pointer-data fixtures, without production access. Checks passed for scale gain, stable midpoint, exact reversal, two-finger pan, pinch-to-drag transition, restarting a pinch, reversed event order, cancellation, lost capture, third-pointer isolation, zoom limits and finite coordinates.
- In the browser at 390 pixels wide, one + tap changed the scale by exactly 2×; one − tap returned to the original scale. Both buttons measured 44×44 pixels.
- The toolbar fit at 320 pixels wide, with its right edge at 312 pixels and no horizontal page overflow.
- A mobile deep link to 5.2.rule restored the consensus recipe with 42 mounted graph nodes and no browser errors.
- At desktop width, a + tap retained its original 1.45× multiplier.
- Build assertions passed for 30 processes, 180 steps and 2,200 addressable nodes, preserving all original fields and execution recipes.
- After publication, the live phone-sized view confirmed a 2× + tap with no browser errors. The page and all five public downloads returned HTTP 200 and matched the local file hashes. The temporary viewport override was reset.

The browser tool does not support synthetic touch-pinch dispatch. Gesture mathematics and transitions are covered by the handler checks, but a physical iOS/Android pinch was not performed. No phone frame-rate improvement is claimed from the viewport checks. A physical phone pinch-and-pan remains the next manual check.

Source change: deep-map.template.html. Rebuilt artifact: second-brain-deep-map.html. Production file checks are recorded in published-assets-verification.json and deployment identifiers in vercel-publication.json.
