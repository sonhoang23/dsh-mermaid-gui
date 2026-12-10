# DSH Mermaid Studio

Visual Mermaid editing inside DeepSeek Harness (DSH).

**Experimental MVP.** Baseline CI passed and the user reports local execution. Current revision requires independent checks; full DSH/mobile acceptance is still pending. Not a stable release.

Current implementation: native tab registration, source editor, local Mermaid preview, Visual / Source / Split / Preview, undo/redo, local MMD import/export and sanitized SVG download. Flowchart GUI supports 13 legacy node shapes, adding/duplicating/deleting nodes, node labels and hex fill/border, solid/dotted/thick links with optional labels and arrowheads, direction, fit/auto-layout and session-only drag positions. Strict grammar and semantic round-trip checks protect unsupported source; groups, comments and advanced styles remain source-only. Undo/redo applies to source, not coordinates. Unsupported source remains unchanged and source-editable. Advanced syntax and additional diagram-specific editors are planned. No workspace save yet.

## Development
Node >=24.9, pnpm, DSH >=0.2.2-0 <0.3.0. From a local clone:

    pnpm install
    pnpm check

For standalone browser testing after build:

    python -m http.server 4173 --directory demo

Open http://localhost:4173. For experimental DSH integration, after a successful check:

    dsh plugin --profile web add .
    dsh plugin --profile web install

Restart DSH web, refresh and choose Mermaid Studio in the right-sidebar tab menu. This host workflow is not yet verified.

## Project documents
- [Master plan](docs/MASTER_PLAN.md)
- [Progress tracker](docs/PROGRESS.md)
- [Design contract](docs/DESIGN_CONTRACT.md)
- [Upstream audit](docs/UPSTREAM.md)

Reference: [Obsidian Mermaid GUI](https://github.com/noriyuki-lim/obsidian-mermaid-gui). Selected core files are reused under MIT; see LICENSE and docs/UPSTREAM.md.
