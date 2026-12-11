# DSH Mermaid Studio — release roadmap
Approved scope: continue development across multiple chat sessions, with detailed commit messages and progress evidence. Baseline 0.1.1, main at 2cb3ef33d601948ab7403502ae9a7c4c4d9e4a6c, CI success (run 48461120910); user reports DSH integration works. This is not blanket acceptance of every host/file/mobile test.
   
## Delivery model
Use incremental commits, stable task IDs, explicit dependencies and acceptance criteria. Status: planned / in progress / implemented (code, not necessarily tested) / accepted (required evidence) / blocked. Update PROGRESS and session log on every change. Release targets below are planning milestones, not published versions. Maintain source compatibility, native independent mode, workspace revision checks and MIT provenance. A diagram that cannot be safely edited must fall back to source/preview.

## v0.2.0 — Flowchart Professional (P02/P03, portions of P01/P07)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| FP-01 | Studio shell, adaptive palette/inspector, compact toolbar, panel toggles | baseline | Wide and narrow panes usable; no reload or global CSS regressions |
| FP-02 | Shape palette, click and drag insertion, quick label editing | FP-01 | All 13 legacy shapes insert valid source; placement only after validation; double-click opens focused editor; touch/keyboard alternative |
| FP-03 | Context menu, shortcut handling, node search, minimap/snap | FP-02 | Scoped commands; dismiss on Escape/outside; no text-field shortcut hijack |
| FP-04 | Multi-select, duplicate/delete/copy/paste, align/distribute | FP-03 | Atomic graph mutations, remapped IDs/internal edges; one undo step per graph action |
| FP-05 | Subgraph/group grammar and visual editing | FP-02 | Nested groups and cross-group edges round-trip safely; explicit unsupported fallback |
| FP-06 | Comments and safe class/style support, source preservation | FP-05 | Comments and supported directives not silently lost; corpus of unsupported cases |
| FP-07 | Layout persistence contract and history | FP-04, FP-05 | Versioned bounded metadata separate from Mermaid; scope isolation; reset; no automatic workspace sidecar writes without explicit design |
| FP-08 | Code editor upgrade, validation diagnostics, export PNG/clipboard/Markdown | FP-06 | Source drafts survive invalid edits; export verified; no remote services |
| FP-09 | Flowchart release gate | FP-01–08 | Frozen install, typecheck/unit/build, browser smoke, DSH desktop/mobile regression evidence |

## v0.3.0 — DSH native workflow (P06)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| DW-01 | Host acceptance and workspace revision conflict tests | baseline | Native and Better Sidebar independently tested; stale save never overwrites |
| DW-02 | Markdown fence index and surgical replacement | DW-01 | Multi-fence, indentation, line endings, stale revision tests; no other text modified |
| DW-03 | Markdown editor integration and optional chat entry | DW-02 | Supported host APIs only; graceful fallback; chat source never overwritten silently |
| DW-04 | New workspace diagram, Save As, insert Markdown | DW-01 | Session-scoped paths, no silent overwrite, explicit destination |
| DW-05 | Recent diagrams, explorer, change detection | DW-01 | Scoped access, no private cross-session leakage; no blind reload |
| DW-06 | Draft recovery and conflict resolver | DW-01 | Explicit recovery/export, bounded retention, compare original/current/draft |
| DW-07 | Workflow release gate | DW-01–06 | Real DSH tests; blocked host APIs documented rather than invented |

## v0.4.0 — Software engineering diagrams (P04)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| SD-01 | Diagram kind/adapter registry and template picker | FP-06 | Shared shell, supported capability map, source fallback |
| SD-02 | Sequence participants/messages/fragments | SD-01 | GUI mutations preserve message order and supported fragments |
| SD-03 | Class, fields/methods/relationships | SD-01 | Relationships and types round-trip; unsupported syntax protected |
| SD-04 | ER entities/attributes/cardinality | SD-01 | Valid entity and relationship editing |
| SD-05 | State/transitions/nested states | SD-01 | Valid transitions; protected advanced cases |
| SD-06 | Engineering release gate | SD-02–05 | Per-kind fixtures, GUI/source/preview and host tests |

## v0.5.0 — Extended editors (P04/P05)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| ED-01 | Mindmap tree | SD-01 | Safe hierarchy and text editing |
| ED-02 | Gantt and Kanban | SD-01 | Tasks, dates and cards preserve order/metadata |
| ED-03 | Architecture and Block | SD-01 | Groups, links and grid model; renderer compatibility |
| ED-04 | Pie, XY, Radar, Sankey, Quadrant and further supported kinds | SD-01 | Kind-specific forms and local preview; explicit unsupported features |
| ED-05 | Extended release gate | ED-01–04 | Capability matrix, fixture corpus and host smoke |

## v0.6.0 — AI-powered Studio (P06)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| AI-01 | Read-only validate, inspect, analyze | SD-01 | Structured errors; no file side effects |
| AI-02 | Render/format and controlled modify | AI-01 | Explicit scope, validated candidates, no hidden writes |
| AI-03 | Generate/edit/explain via DSH Agent | AI-02, DW-01 | Preview/diff/confirm, cancellation, no unauthorized edits |
| AI-04 | Convert where semantically valid, release gate | AI-02 | Explicit loss report; tool contract and host tests |

## v0.7.0 — UX, security, performance (P07)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| QP-01 | Mobile touch, accessibility, keyboard, resizing | FP-01 | Actual narrow pane and touch tests |
| QP-02 | Light/dark theme, English/Vietnamese localization | FP-01 | Host style isolation and no inaccessible contrast |
| QP-03 | Lazy load, bundle and render profiling | SD-01 | Measured baseline/regression, no stale render overwrite |
| QP-04 | Renderer and filesystem security review | DW-01 | Sanitizer, configuration/URL controls, revision/path tests |
| QP-05 | Browser regression and CI | FP-01 | Frozen dependencies, Playwright smoke and visual baselines |
| QP-06 | Full regression gate | QP-01–05 | Documented live host and browser evidence |

## v1.0.0 — Stable release (P08)
| ID | Scope | Dependencies | Acceptance |
|---|---|---|---|
| RL-01 | Docs, examples, support matrix, changelog | previous gates | Install/update/rollback and limitations documented |
| RL-02 | Packaging, release, Plugin Market eligibility | RL-01 | Versioned reproducible artifacts, manifest and host tests |
| RL-03 | Final acceptance | RL-02 | No outstanding release-blocking regressions; no unsupported stability claim |

## Execution order
FP-01/02 → FP-03/04 → FP-05/06 → FP-07/08/09. DW-01 and QP-05 can run in parallel. DW-02–07, SD-01–06, ED-01–05, AI-01–04 follow the relevant dependencies; security and UX are continuous, not postponed until release. Host-API-dependent work must be marked blocked when the real API cannot be verified.

## Handoff between chats
Read AGENTS.md and the five docs referenced there, resolve current main and recent git log, inspect current CI. Continue the first incomplete task by dependency, preserve current behavior, update progress and commit with the detailed message format. Do not treat a planned version as a released build. See docs/PROGRESS.md for the live queue.

## Interaction & Productivity — approved Session 014
UX-01 (FP-01/02/03): contextual selection actions and quick labels/deletion.
UX-02 (FP-02/04): atomic connected insertion, branch, reverse/reconnect.
UX-03 (QP-01): touch targets, gesture and non-layout-shifting tools.
UX-04 (FP-03/QP-01): scoped shortcuts and searchable commands.
UX-05 (DW-04/05/FP-08): workspace, recent, templates and import/export.
UX-06 (ED-05/QP-01): shared structured editor controls.
UX-07 (SD-02–05/ED-01–04): per-family productivity refinements.
UX-08 (QP-05/06): interaction regression, measured action counts and live acceptance.
Keep Tab/Shift+Tab for accessibility; do not hijack focus navigation. Implement incrementally; existing safety/revision guards remain mandatory.

## Product completion overlay (P1–P6)
Track the approved identity, rename, UX, QA, distribution and release work in [RELEASE_READINESS.md](RELEASE_READINESS.md). Existing task IDs and acceptance gates remain authoritative; do not equate implementation with acceptance.

## Style Studio
- ST-01: official theme/look selection, preview and renderer isolation.
- ST-02: built-in palettes, bounded font/color/curve and reusable personal presets.
- ST-03: per-diagram style metadata, visual mutations/history and export consistency.
- ST-04: theme/family browser coverage, canvas appearance and real DSH/mobile acceptance.

## Advanced Diagram Design (AD-01–AD-09)
Approved reference: Workflow Ads AI diagram, user-provided 2026-12-11. Implement Flowchart first; no claim of full Draw.io or arbitrary Mermaid support.
- AD-01 node dimensions and per-object properties → AD-02 group frame style and minimum dimensions → AD-03 connectors with per-edge routing/style → AD-04 title/note/text/divider → AD-05 grid/manual/auto layout → AD-06 object appearance → AD-07 shared preview/save/export → AD-08 reference-inspired template → AD-09 regression and live acceptance.
- Advanced design metadata is bounded and inert; Mermaid body remains authoritative, and official Mermaid ignores editor-only geometry. Keep existing style and layout comments compatible. Direct resize/waypoint controls and bounded orthogonal obstacle routing are implemented candidates; ELK remains deferred (not in locked dependencies). Real pointer/mobile acceptance remains separate.

## Connection Ports (CP-01–07)
CP-01 four visible handles; CP-02 shared shape geometry; CP-03 native loose-mode bidirectional drag/tap; CP-04 native reconnect; CP-05 per-node 2/4/8 ports; CP-06 coarse-pointer targets; CP-07 atomic persisted endpoints, preview/export and regression. Existing used ports retained if count decreases. Real DSH and device acceptance remain mandatory. Mermaid First / Library First / Custom Last applies to all tasks.

### Native Mermaid portability follow-up
NP-01 audit Studio metadata against the exact pinned Mermaid grammar; NP-02 safely emit supported native per-object styles where parser/renderer can round-trip; NP-03 reviewed allowlisted native diagram theme/config migration without arbitrary directives; NP-04 external Mermaid round-trip tests. Do not silently migrate existing files. Keep editor-only coordinates, port IDs, resize and annotation geometry in bounded metadata.

## Group usability (GR-01–05)
GR-01 explicit direct membership versus root/subgroup creation; GR-02 tree in manager and Inspector; GR-03 opt-in drag reparenting and node drop with safe rollback; GR-04 view-only collapse and group context actions; GR-05 tests and real desktop/mobile acceptance. Native Mermaid subgraph semantics retained; empty groups and cycles rejected.
