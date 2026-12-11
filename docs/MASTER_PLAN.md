# Master plan

Goal: native DSH visual Mermaid editor, with standard Mermaid source and optional Better Sidebar integration. Repository: dsh-mermaid-studio; display name: DSH Mermaid Studio. Migration candidate: installed package, server, Cordis and module identity are dsh-mermaid-studio; the legacy tab/action namespace remains stable for compatibility. Real host acceptance is mandatory before merging.

| Phase | Tasks | Acceptance |
| --- | --- | --- |
| P00 | MG-001 reference audit; MG-002 architecture and initial core import; MG-003 build baseline | Provenance, documented boundaries, reproducible build |
| P01 | MG-101 native DSH tab; MG-102 source/preview/import/export; MG-103 theme and pane layout | Native tab opens in live DSH; import and download work; invalid syntax recoverable |
| P02 | MG-201 flowchart canvas; MG-202 node/edge inspector; MG-203 auto layout, subgraphs, history | Add, connect, change, delete, drag, undo; valid source and safe unsupported fallback |
| P03 | MG-301 parser/generator hardening; MG-302 source/visual synchronization; MG-303 round-trip corpus and layout policy | No silent semantic loss; unsupported inputs source-only; tests per syntax feature |
| P04 | MG-401 sequence; MG-402 class; MG-403 ER; MG-404 state/mindmap | Per-kind adapters and GUI with native renderer |
| P05 | MG-501 Gantt/Kanban; MG-502 architecture/block; MG-503 charts and remaining kinds | Per-kind capability matrix and source fallback |
| P06 | MG-601 Better Sidebar; MG-602 conflict-aware file save; MG-603 Markdown block editing (API-dependent); MG-604 agent tools | Authenticated scoped file access; no destructive overwrite; safe agent mutations |
| P07 | MG-701 desktop/mobile; MG-702 accessibility/performance/security; MG-703 regression and CI | Recorded real browser and host test evidence |
| P08 | MG-801 docs/examples; MG-802 release packaging and distribution | Versioned release after acceptance |

Dependencies: P00 → P01/P02 → P03 → P04/P05; P06 can start after P01; P07 covers P01–P06; P08 last. Flowchart first, no assumption of full Mermaid grammar support. Adopt upstream core incrementally; reuse compatible adapters and GUI after audit. Workspace flowchart positions now have an explicit versioned in-file comment design (Session 017); no sidecar writes.

## Detailed release roadmap
[ROADMAP.md](ROADMAP.md) expands the original MG phases into version milestones and granular task IDs. Use it for execution order and acceptance; retain this file as architectural phase map.
