# Design contract

## Source and safety
- Raw Mermaid text remains authoritative. Opening a file, previewing, moving nodes or switching views must not rewrite text. GUI mutations produce a candidate source; validate before commit. Unknown, lossy or invalid input must remain source-editable; block unsafe visual mutations.
- Keep original draft on parse/render failure. Never automatically drop comments, directives, styles, groups, or unknown tokens. Explicitly distinguish graphical layout from official Mermaid rendering.
- Mermaid renderer runs locally with strict security, sanitized SVG; reject configuration overrides and external links/resources for untrusted source. Avoid injecting untrusted SVG into the host DOM.
- Workspace writes are separate from download/import. Future file editing requires session scope, revision check, and visible conflict resolution.

## UI
Native tab, optional expanded workspace. Visual / Source / Split / Preview; toolbar new/import/export/undo/redo/fit; canvas and inspector. On narrow panes use stacked layout and compact controls. No global CSS leakage; inherit DSH theme. Keyboard-accessible controls and touch targets.
## Architecture
Core parsers/models/generators and tests independent of DSH; visual adapter registry; renderer boundary; DSH host/client entry points; optional Better Sidebar integration. React 18 and TypeScript, React Flow, Dagre, Mermaid. Use DSH module-loader contract from dsh-uml. Native integration must not depend on Better Sidebar.
## Acceptance
Record build and runtime separately. Source round-trip corpus, invalid source handling, selection/delete/undo, export, narrow pane and mobile real-device tests. No claim of feature parity or stable release until tested.

## Session 002 visual grammar and layout
The strict flowchart adapter handles a documented subset independently of the permissive upstream parser. The candidate must round-trip to the same ordered nodes, edges, shapes, labels, colors and connector kinds, then pass Mermaid validation. No silent dropping of statements. Source formatting can be canonicalized only after a GUI mutation; comments, subgraphs, advanced syntax are not editable yet. Drag positions are session-local, keyed by node ID and direction, outside source/history. No persistent sidecar yet.

## Session 003 workspace contract
Optional Better Sidebar integration follows the dsh-uml route contract; native studio and browser demo remain independent. Scope is supplied by the host (sessionId, cwd, path), extensions .mmd/.mermaid only. No workspace create or save-as in this iteration. Before writing, compare original mtime and exact content with a fresh read, then pass expectedMtimeMs to the host write endpoint. Host enforcement is required for race safety. No automatic overwrite, retries or discard of the draft on rejection. Source-only documents can be saved without forcing Mermaid validity; visual edits retain validation gate. Reload discards dirty source only after explicit confirmation. Unreliable mtime disables save. Browser beforeunload warning and file-viewer toolbar dirty state are best-effort; dedicated tab close behavior must be verified in live host.

## Session 004 palette contract
The canvas uses a namespaced shape drag payload; validate membership in the 13-shape palette. Click activation provides touch and keyboard parity. Drop converts screen to flow coordinates; the new node position is applied to session layout memory only after the candidate passes semantic round-trip and Mermaid validation. The position never changes Mermaid source. Elements/Inspector are collapsible; in narrow and split views palette scrolls horizontally and inspector stacks. Double-click focuses the label inspector, with explicit Apply. Minimap and snap are view preferences, not source semantics.

## Session 005 canvas command contract
Node search is case-insensitive over ID/label, in source order; locating a node changes selection and viewport only. Context actions target the clicked node/edge, dismiss on outside pointer or Escape, and use the existing validated source mutation gate. Keyboard commands are scoped to the visual editor, avoid input/control/contenteditable and IME targets, and use Delete (not Backspace), F2, Ctrl/Meta+F and Ctrl/Meta+D. No document-global command listener. Live host shortcut and focus acceptance remain pending.

## Session 005 group actions contract
Multi-select is an explicit canvas mode with click and touch/keyboard list selection. Copy stores a cloned fragment locally in the mounted canvas, not system clipboard; only edges internal to the selection are copied. Paste/duplicate remap IDs, respect 500-node/1000-edge bounds, and submit one validated source candidate. Delete removes selected nodes and incident edges atomically. Align left/top and distribute by X/Y affect session layout memory only, with no source mutation or source undo entry; layout undo/persistence belongs to FP-07. Unsupported syntax remains source-only. No host writes are performed by group actions.

## Session 005 strict subgraph slice
Supported grouped syntax uses explicit `subgraph ID["Label"]`, nonempty groups, nested declarations (max depth 8, max 64 groups), optional direction before contents, unique explicit node definitions before root-level links and node styles. Links use already declared node IDs; ambiguous implicit membership, inline group links, group endpoints and group styles remain source-only. Round-trip verifies membership, labels, directions, sibling ordering, node styling and ordered edges. Grouped GUI mutations canonicalize declaration order by scope. Group manager creates/moves/renames/dissolves without silently deleting nodes or edges; empty/cyclic groups are rejected. Canvas uses existing Dagre compound layout and membership badges, not draggable group frames yet. Mermaid validation is still required before source commit; drag positions remain session-only.

## Session 006 group frames
Group outlines are derived from absolute node coordinates and recursively padded child frames, never serialized into Mermaid. Only headers handle pointer events; dragging or nudging translates all descendant nodes and writes session layout memory, without changing membership. Group direction and parent are source mutations; reject cycles and use existing round-trip/Mermaid validation (including empty/depth checks). Fit group and select descendants are view operations. Pointer layering and mobile behavior require live acceptance.

## Session 006 safe comments and classes
Plain standalone comments (no directive braces or embedded percent delimiters) retain their exact line text and relative order within leading/body lists. GUI regeneration keeps leading comments above the header and moves body comments to the tail; original source stays untouched until a visual mutation. Unsupported comments and directives remain source-only. Explicit root-level classDef/class declarations after graph statements support only safe IDs, hex fill/stroke, and one class per node without direct styles; membership references existing nodes. Class manager explicitly replaces direct styling when applying a class. Round-trip validates all class definitions, node memberships and comment text. No arbitrary CSS, link styles, shorthand or renderer configuration widening.

## Session 006 layout metadata
Explicit export/import uses a bounded JSON object with format dsh-mermaid-layout, version 1, portable noncryptographic exact-source key, direction and known safe node coordinates (max 500 entries, coordinate magnitude 1e6, 100 KB input). The key is for mismatch detection, not authentication. Source text, filename and workspace/session identifiers are not included. Import requires the user to choose the file in the current canvas, checks source/direction/IDs and rejects a stale asynchronous import. No automatic sidecar, storage, host or network writes. Layout undo/redo is separate from source history, limited to 50 snapshots, retained across view switches and cleared on source revision or new/open/reload. Export/import and runtime acceptance remain separate.

## Session 006 source editor and exports
The native textarea retains exact source and keyboard focus behavior; a line gutter (up to 5000 lines), counts and explicit navigation add no source rewrites. Renderer diagnostics link to a line only when the message identifies an in-range line; strict adapter failures remain distinct from renderer validation. MMD and Markdown copy/download can export invalid drafts. Markdown chooses a fence longer than any embedded backtick run. PNG requires the current sanitized SVG preview, uses local Blob/Image/Canvas with max 4096 pixels per dimension, and rejects revision changes during asynchronous rasterization. Clipboard requires browser permission/secure context; downloads remain available. No remote services or automatic file writes; browser/runtime verification pending.

## Session 006 panel resizing
Wide visual panes expose independently bounded Elements (120–230px) and Inspector (180–300px) separators with pointer/keyboard resizing and reset. Both widths are view preferences for the mounted canvas and do not change source or layout metadata. The stacked compact/split layouts hide separators. Browser and host acceptance still required.

## Session 006 reproducible CI
CI installs using the committed pnpm lockfile in frozen mode, then executes pnpm check (typecheck, unit tests and build). Passing this gate is not browser, mobile or live DSH acceptance and does not authorize a stable release.

## Session 007 browser acceptance
Standalone demo Chromium smoke runs separately from frozen typecheck/unit/build. Browser tooling is isolated from production dependencies and pinned in CI. Desktop and narrow touch emulation exercise user-visible behavior and capture screenshots; they are not real-device or DSH host evidence. Keep host acceptance distinct.

## Session 007 mocked workspace browser tests
Browser fixtures are test-only, use actual workspace components and client route adapter against an in-memory mock with explicit scope and expected revision checks. They exercise preflight conflicts and write-time races separately. Mock route enforcement is not evidence of production Better Sidebar atomicity; live host verification remains mandatory.

## Session 007 diagram registry
Header detection is descriptive, not renderer validation. Registry descriptors identify known kinds and advertise visual capability explicitly; only the flowchart adapter currently accepts visual mutations. Template selection creates a new standalone draft with existing dirty confirmation and resets history; workspace files are never replaced by template actions. Source-only kinds retain original source and use local preview when valid. Future adapters must implement a strict parser/writer semantic gate before visual capability is enabled.

## Session 007 sequence visual adapter
Sequence supports explicit participant/actor declarations with unique safe IDs, optional plain aliases, ordered messages between declared IDs with four arrow types, and bounded nested alt/else, opt, loop, par/and fragments. Structured forms mutate a cloned AST, preserve order, guard referenced participants, and submit one candidate through semantic round-trip and local Mermaid validation before updating source history. Unsupported statements are never removed implicitly. Empty fragments/branches are permitted only if Mermaid validation accepts them. Official Mermaid Preview is separate from the structured editor; no timeline drag or host writes.

## Session 008 class and ER adapters
Class and ER use a shared structured form editor, with strict kind-specific parsers. Explicit declarations precede links; only plain safe IDs, types, class visibility/fields/methods/simple parameters, ER attributes with PK/FK/UK and plain comments, and supported relationship/cardinality tokens are modeled. Atomic rename updates link endpoints. Referenced declarations cannot be removed. No comments, namespaces, arbitrary directives, implicit declarations or complex member syntax are silently normalized. Every edit passes semantic round-trip and renderer validation. Live acceptance deferred per user direction; code and CI checks remain mandatory.

## Session 008 state adapter
Explicit states, optional plain aliases on simple states, composite blocks and local ordered transitions are represented recursively. Global IDs are unique; transitions only reference direct states of their scope or start/end markers. Limit 200 states, 500 transitions and depth eight. Cross-scope, implicit declarations and advanced constructs are protected by source-only fallback. All GUI mutations use the same candidate round-trip, Mermaid validation and history transaction.

## Session 008 mindmap adapter
A single root, consistent sibling indentation, bounded depth 12 and 500 nodes, unique node identities and plain/square/round/circle/hexagon shapes form the editable subset. Plain identities equal their labels; explicit shapes use safe IDs. Tree operations move full subtrees, never flatten descendants. Unsupported styles/icons/comments/ambiguous indentation or duplicate IDs use source fallback. The writer canonicalizes indentation only after a validated edit; renderer validation and source history are shared.

## Session 008 planning adapters
Gantt supports YYYY-MM-DD, nonempty explicit sections, tasks with unique IDs, plain labels, supported status tokens, valid dates or earlier-task dependency, and date or bounded duration ends. Reordering that breaks a dependency is refused. Kanban supports explicitly identified columns and one-level cards with plain bracket labels; moves retain identity and order. Unsupported metadata/directives stay source-only; no metadata or task is silently removed. All changes use shared validation/history. No external service or host writes.

## Session 009 architecture and block adapters
Architecture models ordered explicit groups, services with built-in icons, junctions, and directional links between previously declared endpoints. Block models explicit columns, labeled blocks with bounded span, spaces and links; header alias is retained. Structured forms support add/edit/reorder/remove; ID rename updates references. Any dangling reference, unsupported statement or semantic round-trip mismatch blocks mutation. Custom icons, group-edge syntax, composite blocks, advanced shapes/styles and comments remain source-only. Local Mermaid validation is still required; live host acceptance pending.

## Session 009 chart adapters
Strict chart rows preserve order, explicit header aliases and numeric text. Pie supports positive slices/title/showData; XY supports explicit categorical x-axis, optional labeled numeric y-axis and ordered bar/line series; Radar supports one explicit plain-ID axis list, ordered named curves and optional min/max; Sankey supports positive acyclic unquoted three-column flows; Quadrant supports title, paired axis labels, quadrant labels and normalized points. Duplicate directives, dimensional mismatch, invalid values, unsupported metadata and round-trip mismatch prevent visual mutation. Forms use shared source history and local renderer validation. Advanced chart options, quoted CSV, radar aliases/key-value curves and other diagram families remain source-only. No renderer configuration widening.

## Session 009 journey and timeline adapters
Journey requires explicit nonempty sections, plain task names, scores 1–5, and unique plain actors. Timeline accepts either explicit nonempty sections or a single ungrouped sequence of unique periods with ordered events; continuation lines canonicalize to inline events only on validated visual mutation. Both reject unknown metadata and retain the shared semantic/renderer/history gate. Remaining families have descriptive source-only registry entries, not visual or renderer acceptance claims. See CAPABILITIES.md.

## Session 009 DW-02 pure Markdown fence primitives
A bounded scanner indexes closed, exact mermaid-info fenced code blocks (backtick or tilde, 0–3 space indentation) and skips opaque non-Mermaid fences and initial frontmatter. It is not a full CommonMark parser: raw HTML ambiguity fails closed, nested blockquote/list container handling is not claimed, unsupported attributes and unclosed fences are not editable. Exact content and reliable mtime are required for surgical replacement. The selected body range alone is changed; delimiters and all surrounding bytes stay untouched. New body uses the opening line ending and indentation; no-op preserves original bytes. Reject a closing-fence collision, unknown ID, oversized source/document or changed boundary. Return a proposed string only; no host write, path access or Markdown viewer interception. DW-03 requires real host/API verification and explicit conflict-safe integration.

## Session 009 AI-01 inspection contract
Versioned read-only inspection reports bounded source statistics, diagram kind, strict adapter coverage, per-kind metrics, diagnostics and simple flowchart observations. Security policy is shared with the renderer and enforces the workspace UTF-8 limit; no policy widening. Adapter acceptance is not renderer validation: an injected verified local validator is required to report valid/invalid; missing validation remains not-checked and blocked input never invokes the validator. Inspect UI displays current-revision preview status without changing source. No paths, file access, source echo, network, agent registration or hidden writes. DSH agent API integration is deferred until verified.
