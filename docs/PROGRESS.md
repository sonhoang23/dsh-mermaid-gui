# Progress tracker

Session 001 — 2026-12-10. Checkpoint: latest commit on main (resolve with git rev-parse HEAD).
Status vocabulary: implemented = code committed, not automatically accepted; partial = scope incomplete; accepted = evidence of passing checks and real host acceptance as applicable.

| Task | Status | Evidence / next action |
| --- | --- | --- |
| MG-001 | Partial | Upstream tree/core and DSH native registration audit; deeper per-kind audit remains |
| MG-002 | Implemented | Core import, MIT provenance, master plan, design contract, AGENTS |
| MG-003 | Partial | Package, esbuild, TS config, tests authored; no dependency lock or executed build |
| MG-101 | Implemented | Native sidebar registration follows dsh-uml; live host not verified |
| MG-102 | Partial | Source/Preview/Split, import and MMD/SVG download; plain textarea, no workspace save |
| MG-103 | Partial | Container-aware shell/expand; no real mobile or host theme acceptance |
| MG-201 | Partial | React Flow canvas, four shape variants, add/delete and connect |
| MG-202 | Partial | Node label/shape inspector, edge deletion; edge labels and advanced styles deferred |
| MG-203 | Partial | Dagre, temporary drag positions, undo/redo; subgraphs and persistence deferred |
| MG-301–303 | Partial | Strict initial subset fence, candidate validation, unsupported source fallback, test cases; broader round-trip corpus needed |
| P04–P08 | Pending | See master plan |

Verification: repository writes verified by GitHub; environment npm registry DNS failed (EAI_AGAIN), Node 22 instead of target 24. No dependencies installed, no typecheck/test/build/live DSH or browser run claimed. CI workflow added; result pending. No dependency lockfile yet. DSH ReactDOM module-loader compatibility specifically requires real-host validation.

Next: MG-003 dependency lock and actual checks; fix failures; then MG-101 live native tab and renderer/React Flow acceptance; MG-201–203 remaining GUI work. Review CI results, preview security review, accessibility, real narrow/mobile testing before release.
