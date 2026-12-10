# DSH Mermaid Studio

Visual Mermaid editing inside DeepSeek Harness (DSH).

**Experimental MVP source. Build, live DSH and browser acceptance not yet verified.** Not a stable release or complete Mermaid GUI.

Current implementation: native tab registration, source editor, local Mermaid preview, Visual / Source / Split / Preview, undo/redo, local MMD import/export and sanitized SVG download. Restricted flowchart GUI supports adding and deleting nodes, basic shapes, label editing, directed connections, direction and temporary drag positions. Unsupported source remains unchanged and source-editable. Advanced syntax and additional diagram-specific editors are planned. The decision shape currently uses a double-border placeholder on the canvas; official preview uses Mermaid's shape. No workspace save yet.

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
