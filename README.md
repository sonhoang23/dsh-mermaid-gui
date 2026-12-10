# DSH Mermaid Studio

Visual Mermaid editing inside DeepSeek Harness (DSH).

**Experimental MVP.** Baseline CI passed and the user reports local execution. Current revision requires independent checks; full DSH/mobile acceptance is still pending. Not a stable release.

Current implementation: explicit Flowchart↔Mindmap tree conversion with loss report and review; explicit Review change workflow with local preview, exact changed-span comparison and revision-bound confirmation; read-only Inspect panel with adapter status, local preview status, structured metrics and diagnostics; native tab registration, source editor, local Mermaid preview, Visual / Source / Split / Preview, undo/redo, local MMD import/export, sanitized SVG/PNG and Markdown download, source/Markdown clipboard copy, line-numbered source editor and explicit diagnostic navigation. Flowchart GUI has a graphical 13-shape palette (click or drag), collapsible and resizable desktop Elements/Inspector panels, double-click label focus, minimap and snap controls, and supports adding/duplicating/deleting nodes, node labels and hex fill/border, solid/dotted/thick links with optional labels and arrowheads, direction, fit/auto-layout and session-only drag positions. Strict grammar and semantic round-trip checks protect unsupported source; a strict subset of explicit nested subgraphs supports group management, while ambiguous group syntax and advanced styles remain source-only. Plain standalone comments are preserved (body comments move to the tail after a visual mutation); safe explicit hex fill/stroke classes support assignment and editing. Nested group frames, header dragging, nudge controls and reparenting are implemented; runtime acceptance pending. Source and layout have separate undo/redo; explicit versioned layout JSON import/export persists coordinates without automatic workspace writes. Unsupported source remains unchanged and source-editable. A shared diagram registry identifies editable and source-only Mermaid families; standalone templates for flowchart, sequence, class, ER, state and mindmap are available. Sequence, Class and ER now have bounded structured editors: participants/messages/fragments; class fields/methods/relationships; ER attributes/keys/cardinalities. State diagrams support explicit states, aliases, transitions and nested composites. Mindmap has a structured tree editor for shapes, child branches, reorder and indent/outdent. Gantt and Kanban provide structured task, section, column and card editing for explicit bounded syntax. Architecture supports explicit groups, services, junctions and directional links; Block supports explicit grid columns, labeled blocks, spans, spaces and links. Pie, XY, Radar, Sankey and Quadrant provide bounded structured data forms. Journey and Timeline support ordered sections, scores/actors and periods/events respectively. Git graph, Packet and Treemap have bounded ordered statement forms. Requirement and flat C4 Context/Container/Component diagrams support explicit declarations and links. Wardley, Venn, Ishikawa, Event modeling, EBNF Railroad and Swimlane have experimental strict forms; advanced syntax stays Source/Preview only. See the [capability matrix](docs/CAPABILITIES.md). Optional Better Sidebar file-backed editing for .mmd and .mermaid uses scoped read/write routes, exact snapshot comparison and expected modification time. Workspace runtime acceptance is pending. Native Studio remains independent.

## Development
Node >=24.9, pnpm, DSH >=0.2.2-0 <0.3.0. From a local clone:

    pnpm install
    pnpm check

CI also runs standalone Chromium smoke checks at desktop and narrow touch-emulated viewport sizes, with screenshots attached to the browser job. Real DSH/mobile acceptance remains separate.

For standalone browser testing after build:

    python -m http.server 4173 --directory demo

Open http://localhost:4173. For experimental DSH integration, after a successful check:

    dsh plugin --profile web add .
    dsh plugin --profile web install

Restart DSH web, hard-refresh and choose Mermaid Studio in the right-sidebar tab menu. With Better Sidebar 0.32.1 installed (DSH 0.2.2-rc.2+), open a .mmd or .mermaid file from Files or use Open in Mermaid Studio; Save / Ctrl+S writes the original file and Reload retrieves the latest revision. See [DSH integration](docs/DSH_INTEGRATION.md) for installation and conflict tests. Host workflow is not yet verified.

## Private experimental package

Run `pnpm check` then `pnpm pack:verify`. CI uploads a verified tarball and SHA-256 manifest, not a stable release. See [acceptance checklist](docs/ACCEPTANCE.md), [host API audit](docs/HOST_API_AUDIT.md) and [changelog](CHANGELOG.md).

## Project documents
- [Release roadmap](docs/ROADMAP.md)
- [Master plan](docs/MASTER_PLAN.md)
- [Progress tracker](docs/PROGRESS.md)
- [Design contract](docs/DESIGN_CONTRACT.md)
- [Upstream audit](docs/UPSTREAM.md)

Reference: [Obsidian Mermaid GUI](https://github.com/noriyuki-lim/obsidian-mermaid-gui). Selected core files are reused under MIT; see LICENSE and docs/UPSTREAM.md.

### Workspace navigation (experimental)
With Better Sidebar 0.32.1, use More → Open from Workspace / Save to Workspace (Save As for a bound file), or the Workspace Mermaid Studio tab. Markdown files offer Edit Mermaid blocks in Files; choose one supported fence and Save. New files use exclusive create then guarded write, never overwrite existing files by Save As. See integration guide for limits and recovery.

### Quick editing (Interaction & Productivity)
Use + for a default node, +… for a named node, select a node for Edit / Next / Connect / More / Delete. Select a connection for Insert / Style / Delete; More includes Reverse and Reconnect. If a thin edge is hard to tap, choose a node → More actions → Connections. On desktop N adds, C starts connection, F fits, Enter edits and Ctrl/Cmd+Enter adds next; Shift variant adds previous. Tab remains focus navigation. Ctrl/Cmd+K opens searchable commands. More contains grouped export, workspace actions and templates. Named mindmap ideas, repeated form entry and Jump to add are available in structured editors. See acceptance notes for real device verification.

### Save node positions in workspace flowcharts
Drag nodes in an opened .mmd/.mermaid flowchart, then Save or Ctrl/Cmd+S. Positions are persisted in an inert versioned Mermaid comment in the same file, and restored when opened again in Studio. Mermaid's official Preview and external renderers still choose their own layout. No sidecar or automatic workspace writes; Markdown and standalone layouts retain manual JSON export/import.
