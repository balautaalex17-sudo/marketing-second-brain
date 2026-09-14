# AI execution graph verification

Verified locally on 2026-09-11. This report applies to the dark AI execution graph, replacing the layout-specific conclusions in earlier verification files.

## Coverage and source preservation

- The build passed with 30 modules, 180 steps, 900 original detailed fields, 180 execution recipes, 393 nested graphs and 2,200 addressable nodes.
- Build checks require every original title, input, operation, decision check, success and failure field to remain unchanged. Every referenced local source file must exist.
- All 180 steps have proposed AI/code/human responsibilities and execution details. D5.2 and D5.3 contain ten-node consensus recipes; the other 178 operations contain six-node recipes.
- All six execution modules and 36 steps appear in the Execution drawer and EXECUTION-PROCESSES.md.
- Original implementation statuses remain visible separately from proposed AI orchestration. Live providers and AI calls are not implemented by this artifact.

## Browser behavior

- Real wheel input traversed the overview, D4 module, D4.4 step and D4.4 operation recipe. All 2,200 nodes remain addressable. The subsequent performance update mounts only visible branches; see performance-verification.md for the current rendering behavior.
- English and Romanian switching worked. The Read panel was inspected on the consensus branch and the E5.4 delivery-verification step.
- A dictionary merge defect discovered during verification was fixed: composed text is added without replacing ordinary translations with English text.
- Searching for E5.4 returned the dispatch module and navigated to Verify actual delivery. Step-ID search was added after the first check found that it matched only titles and owners.
- Desktop overview visually inspected at 1280 × 800. Phone layout inspected at 390 × 844 with controls fitting the screen and a pannable canvas.
- Font measurements checked all 2,203 card-label groups in both languages, including the three unaddressable outbound references. No labels exceeded their boxes.
- No application browser errors were reported after the final build.

## Exports and limits

- The English full SVG, Romanian full SVG and current overview SVG were generated and parsed successfully as XML.
- Full SVG links point to locally generated browser downloads. The standalone HTML embeds the graph data and both language scenes.
- Automated two-finger touch dispatch was unsupported by the current browser tool. Existing pinch handling was retained, but real pinch input was not reverified in this run. A physical phone pinch test is the remaining manual interaction check.
- This verification checks the visualization and source preservation. It does not certify the proposed AI prompts, model quality, budgets or business execution as a running system.
