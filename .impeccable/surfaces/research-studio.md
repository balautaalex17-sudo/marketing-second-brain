---
version: 3
slug: research-studio
primary_target: components/operator/research/studio/app.tsx
related_targets:
  - components/operator/research/studio/branch-editor.tsx
  - components/operator/research/studio/brief-editor.tsx
  - components/operator/research/studio/copilot.tsx
  - components/operator/research/studio/outline.tsx
  - components/operator/research/studio/proposal-card.tsx
  - components/operator/research/studio/director.css
---

# Research Studio director iteration

Mode: Operate. Scope: frontend Research Studio at `/preview/research/studio` and its existing browser-local model. The original user request is attached at `C:/Users/cycla/.codex/attachments/74426f18-bfd7-4b1a-9e11-162b4f6e12fc/Pasted text.txt`. The entire written history of **Create Visual Research Prompt** has been read through the browser, newest to oldest; the latest decisions govern this iteration.

## Direction contract

- Preserve MarketInter, the existing Andrew Luo sidebar and the neutral Market design system. Linear precision, Apple craftsmanship and sophisticated research planning govern hierarchy and behavior.
- FIRST VIEWPORT: one 68px investigation header holds identity, Brief / Research Plan / Sources, honest local state, revision controls and Launch. In Plan, a narrow research outline, a generous question-first editor and one active Copilot review occupy the remaining viewport. Outline / Map / Coverage belongs to the central work surface.
- Signature interaction: a selected research branch receives a local proposal; its exact before/after values appear in the center while the Copilot keeps the review decision visible. Apply, Reject, Undo, Redo and retained review receipts use the same saved model.
- Semantic color only: assigned/configured green, missing access or requirements amber, blocked red, additions green and removed values red. No invented evidence, confidence, progress or execution.
- Hierarchy: main and nested branches are counted separately. Questions lead; methodology, source categories and validation requirements are visible summaries with editable disclosures. Sources keep Planned / Assigned / Retrieved / Evaluated distinct.
- Responsive contract: independent desktop pane scrolling, accessible resizing, keyboard sorting, usable phone pane switching, readable question text, wrapped Brief toolbar and no page horizontal overflow.

## Quality bar and evidence

This is a code-led build, with no approved composition. `reports/research-studio/market-parity-1440.png` is an incumbent-system reference, not a design approval. The prior rejected Plan screenshot in `reports/research-studio/components/plan-1600.jpg` is an anti-reference. Current actual screenshots and review summary are under `reports/research-studio/director-round-1/`.

The functional gate covers local editing, question movement/deletion, method/source/validation configuration, dependency cycle rejection, actual map/coverage data, exact proposal preview, Apply/Reject/Undo/Redo, stale protection, retained review history, save/reload, keyboard tree navigation, resizing and responsive layout. A separate model test verifies that saved diff receipts survive more than 50 later revisions and JSON reload.

## Approval boundary

External design review remains pending until the existing main chat `https://chatgpt.com/c/6ac53616-c5d8-83ed-9686-be7c6157abce` returns **DESIGN APPROVED — STOP**. Internal tests and technical review do not confer design approval. The user retains final authority. No deployment or backend/provider work is authorized by this frontend change.
