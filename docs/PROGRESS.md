# Progress tracker

Session 002 — 2026-12-10. Checkpoint: latest main (git rev-parse HEAD).
Implemented = code committed; partial = incomplete; accepted = applicable tests and runtime evidence.

| Task | Status | Evidence / next action |
| --- | --- | --- |
| MG-001 | Partial | Initial upstream and DSH audit; per-kind audit remains |
| MG-002 | Implemented | Core import, provenance, master plan, design contract |
| MG-003 | Partial | Baseline CI passed at 53932cb (run 48450191082); user reports local running. Lockfile not committed. New revision CI not yet verified. |
| MG-101 | Implemented | Native registration; user reports local running but specific DSH host acceptance not recorded |
| MG-102 | Partial | Four views, import/export; new/import reset history and warn before replacing edited drafts |
| MG-103 | Partial | Responsive inspector, toolbar and keyboard controls; mobile acceptance pending |
| MG-201 | Partial | 13 shapes, add/duplicate/delete/connect, fit and layout |
| MG-202 | Partial | Label/shape/fill/stroke, edge label, style and arrowhead; no groups, class styles or advanced edge syntax |
| MG-203 | Partial | Session-only drag positions survive source/visual edits and view switches; direction/reset clears layout; undo/redo source only |
| MG-301–303 | Partial | Strict grammar adapter with semantic signature guard, supported compact/quoted node forms, chain/duplicate links, 13 shapes, labels, hex styles; regression corpus extended; unsupported comments/groups/classes/advanced syntax remain source-only |
| P04–P08 | Pending | See master plan |

Baseline CI: https://github.com/sonhoang23/dsh-mermaid-gui/actions/runs/48450191082 (success). User confirms prior version runs locally; exact environment/DSH host scope unspecified. Local dependency installation unavailable in assistant environment. New CI results must be checked independently. No stable release. No lockfile.

Next: verify CI on current commit; fix failures; add source-preserving comment/subgraph support with group canvas and stronger renderer integration tests; then MG-401–404 adapters. P06 file integration remains separate.

Follow-up: guarded stale async mutations/import, reset dirty tracking against opened document, pruned deleted-node position memory, reserved unsafe object-key IDs, fixed shape palette labels with punctuation.
