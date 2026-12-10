# Progress tracker

Session 003 — 2026-12-10. Checkpoint: latest main (git rev-parse HEAD).
Implemented = code committed; partial = incomplete; accepted = applicable tests and runtime evidence.

| Task | Status | Evidence / next action |
| --- | --- | --- |
| MG-001 | Partial | Initial upstream and DSH audit; per-kind audit remains |
| MG-002 | Implemented | Core import, provenance, master plan, design contract |
| MG-003 | Partial | CI passed at 53932cb, 856a2ef and f45f6de; user reports local running. Lockfile not committed. New integration CI pending. |
| MG-101 | Partial | Native client now injects both `slots` and `sidebarRightTabs`, matching the working Mindmap integration. `pnpm check` passes (44 tests); live server publishes bundle revision `a6d97e620a39` with HTTP 200. Browser tab acceptance pending. |
| MG-102 | Partial | Four views, import/export; new/import reset history and warn before replacing edited drafts |
| MG-103 | Partial | Responsive inspector, toolbar and keyboard controls; mobile acceptance pending |
| MG-201 | Partial | 13 shapes, add/duplicate/delete/connect, fit and layout |
| MG-202 | Partial | Label/shape/fill/stroke, edge label, style and arrowhead; no groups, class styles or advanced edge syntax |
| MG-203 | Partial | Session-only drag positions survive source/visual edits and view switches; direction/reset clears layout; undo/redo source only |
| MG-301–303 | Partial | Strict grammar adapter with semantic signature guard, supported compact/quoted node forms, chain/duplicate links, 13 shapes, labels, hex styles; regression corpus extended; unsupported comments/groups/classes/advanced syntax remain source-only |
| P04–P05 | Pending | See master plan |
| MG-601 | Implemented | Optional Better Sidebar viewer, file/tab actions, dedicated tab; runtime pending |
| MG-602 | Partial | Workspace read/save/reload, scoped route, revision preflight and expectedMtimeMs; host acceptance pending |
| MG-603–604 | Pending | Markdown editing and agent tools |
| P07–P08 | Pending | See master plan |

Baseline CI: https://github.com/sonhoang23/dsh-mermaid-gui/actions/runs/48450191082 (success). User confirms prior version runs locally; exact environment/DSH host scope unspecified. Local dependency installation unavailable in assistant environment. Session 002 final CI passed: https://github.com/sonhoang23/dsh-mermaid-gui/actions/runs/48453023683. Session 003 CI results must be checked independently. No stable release. No lockfile.

Next: hard-refresh the active DSH page and confirm Mermaid Studio appears in the guide; inspect live client activation and registry state if absent. Run docs/DSH_INTEGRATION.md acceptance including external-change conflict. Then MG-203 subgraph and MG-401–404 adapters. Verify host write guard in actual Better Sidebar. Native renderer and file viewer may require host runtime fixes.

Follow-up: guarded stale async mutations/import, reset dirty tracking against opened document, pruned deleted-node position memory, reserved unsafe object-key IDs, fixed shape palette labels with punctuation.

Session 003 follow-up: added mocked host-route contract tests (session/path payload, expected revision, error/binary/size rejection), prevented redo during pending file transactions, and ensured the host toolbar reflects reload busy state. These are not live host tests.
