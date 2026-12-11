<p align="center">
  <img src="src/assets/icon.svg" width="80" height="80" alt="DSH Mermaid Studio logo">
</p>
<h1 align="center">DSH Mermaid Studio</h1>
<p align="center"><strong>The native Mermaid diagram studio plugin for DeepSeek Harness (DSH)</strong></p>
<p align="center">Create, edit, visualize and manage diagrams — without leaving your DSH workspace.</p>
<p align="center">
  <a href="https://github.com/sonhoang23/dsh-mermaid-studio/actions/workflows/ci.yml"><img src="https://github.com/sonhoang23/dsh-mermaid-studio/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <img src="https://img.shields.io/badge/DSH-plugin-4259aa" alt="DSH plugin">
  <img src="https://img.shields.io/badge/diagram_families-28-4259aa" alt="28 diagram families">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>
<p align="center"><strong>English</strong> · <a href="README.vi.md">Tiếng Việt</a></p>

[Overview](#overview) · [DSH integration](#dsh-integration) · [Features](#key-features) · [Diagrams](#supported-diagrams) · [Install](#installation) · [Quick start](#quick-start) · [Documentation](#documentation)

> **Experimental plugin:** available from source; no stable release or Plugin Market listing is claimed. CI covers automated checks and Chromium desktop/narrow touch emulation. Full real DSH and mobile acceptance is pending.

## Overview

DSH Mermaid Studio brings visual diagram authoring into **DeepSeek Harness**. Build a flowchart, organize a mindmap, describe a software architecture or edit diagrams already stored in your workspace. Mermaid text stays authoritative, portable and editable.

The standalone browser demo is a development/testing option, not the primary product.

## DSH integration

| Where | What you can do |
| --- | --- |
| Native right sidebar | Open Mermaid Studio, create diagrams, switch editor modes and import/export. No Better Sidebar required. |
| Workspace Files (optional Better Sidebar) | Open `.mmd` / `.mermaid` files, edit and save them back with revision checks. |
| Markdown files (optional Better Sidebar) | Choose a supported Mermaid code fence, edit its diagram and save the selected block. |
| Workspace Mermaid Studio tab | Browse workspace folders, open diagrams, create a new file or use Save As. |

```mermaid
flowchart LR
  DSH["DeepSeek Harness (DSH)"] --> S["Mermaid Studio plugin"]
  S --> V["Visual / Source / Preview"]
  S --> B["Optional Better Sidebar"]
  B --> M["Mermaid files"]
  B --> MD["Markdown diagrams"]
```

*Illustration of the integration, not a screenshot.* For automated standalone desktop and narrow-pane screenshots, open the latest successful [CI run](https://github.com/sonhoang23/dsh-mermaid-studio/actions/workflows/ci.yml) and download its `browser-smoke` artifact while available.

## Key features

**Style Studio:** choose diagram themes, looks, eight color palettes, font and flowchart curves; preview before Apply. A versioned Studio comment persists style in the Mermaid file, and SVG/PNG exports use the selected rendering. Flowchart Visual also updates its editable canvas palette and typography; Preview defaults to Studio layout for editable flowcharts and offers Mermaid auto layout; SVG/PNG use the selected layout. External Mermaid ignores the Studio metadata; options vary by diagram family.

| Feature | What it offers |
| --- | --- |
| Visual flowchart canvas | Drag nodes, connect and style edges, manage nested groups, use 13 shapes, minimap and auto-layout. |
| Structured diagram editors | Bounded editing forms for 28 diagram families; templates and quick editing. |
| Visual / Source / Split / Preview | Edit graphically or in Mermaid text and render locally. |
| Safe editing | Validate visual changes, preserve unsupported syntax in Source mode, undo/redo and inspect diagnostics. |
| Review and conversion | Compare source changes before applying; convert compatible Flowchart ↔ Mindmap trees with a loss report. |
| Workspace tools | Explicit Save, revision conflict review, Save As, Markdown fences, and in-file flowchart positions. |
| Import and export | Mermaid and Markdown, sanitized SVG, PNG, clipboard, layout JSON and draft recovery. |
| Adaptive interface | Compact touch layouts, desktop panels, searchable commands, English/Vietnamese shell and theme controls. |

## Supported diagrams

28 diagram families have bounded structured editors, grouped here by use case.

| Use case | Diagram families |
| --- | --- |
| Processes and ideas | Flowchart, Mindmap, State, Swimlane, Ishikawa |
| Software and systems | Sequence, Class, ER, Architecture, Block, C4, Requirement, Event modeling |
| Planning and stories | Gantt, Kanban, Journey, Timeline, Wardley |
| Data and visualization | Pie, XY, Radar, Sankey, Quadrant, Treemap, Venn |
| Technical notation | Git graph, Packet, Railroad |

Six families (Wardley, Venn, Ishikawa, Event modeling, Railroad and Swimlane) are experimental strict subsets. Advanced syntax is not necessarily visually editable; Source/Preview remains available subject to local rendering safety checks. See the [full capability matrix](docs/CAPABILITIES.md).

<details>
<summary>See example diagrams (rendered by GitHub)</summary>

**Flowchart — process**

```mermaid
flowchart LR
  A[Draft] --> B{Review}
  B -->|Approved| C[Publish]
  B -->|Revise| A
```

**Sequence — interaction**

```mermaid
sequenceDiagram
  participant User
  participant Studio
  User->>Studio: Edit diagram
  Studio-->>User: Preview
```

**Mindmap — ideas**

```mermaid
mindmap
  root((Project))
    Plan
      Tasks
    Build
      Test
    Deliver
```

These examples illustrate diagram output rather than the plugin UI.

</details>

## Installation

### Requirements

- DeepSeek Harness (DSH) `>=0.2.2-0 <0.3.0`, web profile
- Node.js 24.9 or newer, pnpm
- Optional Better Sidebar 0.32.1 for workspace integration, with DSH 0.2.2-rc.2+ within 0.2.2

### Install in DSH

From a new local clone:

```sh
git clone https://github.com/sonhoang23/dsh-mermaid-studio.git
cd dsh-mermaid-studio
pnpm install --frozen-lockfile
pnpm check
```

Only after the checks pass:

```sh
dsh plugin --profile web add .
dsh plugin --profile web install
```

Restart DSH web, hard-refresh the browser and select **Mermaid Studio** in the right-sidebar new-tab menu.

### Update an existing installation

If your clone still uses the former repository name:

```sh
git remote set-url origin https://github.com/sonhoang23/dsh-mermaid-studio.git
git status -sb
git pull --ff-only origin main
pnpm install --frozen-lockfile
pnpm check
```

Then follow the install/restart steps above. Preserve local changes. The installed package and DSH registration IDs still use `dsh-mermaid-gui` for compatibility; do not install a second renamed plugin alongside it.

See [installation, update and troubleshooting](docs/DSH_INTEGRATION.md).

## Quick start

| I want to… | Steps |
| --- | --- |
| Create a diagram | Open the DSH Studio tab → New / Templates → select a diagram type. |
| Edit a flowchart | Add a node with +, drag to position, select nodes to edit/connect; select edges to insert/style/delete. |
| Edit Mermaid text | Switch to Source or Split, then Preview. |
| Preview while editing structured fields | Use Diagram preview → Back to editor; unapplied form input stays intact. |
| Open a workspace diagram | With Better Sidebar, open a Mermaid file in Files or choose More → Open from Workspace. |
| Edit a Markdown diagram | In Files, choose Edit Mermaid blocks, select a supported fence and Save. |
| Save node positions | Drag nodes in a bound workspace flowchart → Save; reopen the same file to restore its Studio layout. |
| Export | Open More and choose the required format or clipboard action. |

**Shortcuts:** N (new node), C (connect), F (fit), Enter (edit selected node), Ctrl/Cmd+Enter (add next), Ctrl/Cmd+K (commands), Ctrl/Cmd+S (save bound workspace file).

Workspace writes are explicit and revision-checked; no silent overwrite or automatic save. On conflict, compare the disk revision or export your draft before reloading. Official Mermaid previews and external renderers calculate their own layout; standalone and Markdown diagrams use manual layout JSON import/export.

## Documentation

| Guide | Purpose |
| --- | --- |
| [DSH integration](docs/DSH_INTEGRATION.md) | Installation, workspace workflows, diagnostics, upgrade and rollback considerations |
| [Diagram capability matrix](docs/CAPABILITIES.md) | Supported grammar and limitations by family |
| [Acceptance checklist](docs/ACCEPTANCE.md) | Desktop, mobile, DSH and release verification |
| [Host API audit](docs/HOST_API_AUDIT.md) | Host boundaries and known limitations |
| [Distribution](docs/DISTRIBUTION.md) | Candidate artifacts, integrity checks and rollback |
| [Release readiness](docs/RELEASE_READINESS.md) | Product completion and actual acceptance gates |
| [Changelog](CHANGELOG.md) | Project changes |

## Development and roadmap

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm pack:verify
```

For standalone testing after building, run `python -m http.server 4173 --directory demo` and open http://localhost:4173. CI also verifies the experimental package tarball and SHA-256 manifest.

[Product identity and demo media](docs/PRODUCT_IDENTITY.md) · [Roadmap](docs/ROADMAP.md) · [Master plan](docs/MASTER_PLAN.md) · [Progress](docs/PROGRESS.md) · [Design contract](docs/DESIGN_CONTRACT.md) · [Contributing instructions](AGENTS.md)

## License and credits

MIT — see [LICENSE](LICENSE). Selected core files are adapted from [Obsidian Mermaid GUI](https://github.com/noriyuki-lim/obsidian-mermaid-gui); provenance and original license notices are documented in [the upstream audit](docs/UPSTREAM.md).

### Diagram families
Open **Diagram families** (Types on narrow panes) beside Visual / Source / Split / Preview to browse all 28 types, filter, view a rendered example and its source. With Better Sidebar, create an independent template draft in a new tab; use Save to Workspace when ready. Without Better Sidebar, use a standalone draft or download the example. Browsing does not change your open file.

### Advanced Design (Flowchart)
Open Canvas Tools → Advanced Design for per-node/group/connector properties, notes/title, grid and coordinates. Select a node to resize; select an edge to drag a bend. Studio Preview and SVG/PNG use the same bounded layout. Try **Workflow design** under Templates. Standard Mermaid ignores the Studio-only metadata. ELK is not included; automatic obstacle routing is bounded and may require manual correction.

### Connection ports
Flowchart nodes default to four bidirectional ports. Drag or tap any port to another node; select an edge to reconnect its endpoints. Advanced Design → Node → Connection ports offers 2/4/8; used ports remain visible when reducing count. Eight adds four upper/lower quarter ports projected onto the node outline. Studio-only anchors persist in the Mermaid comment and Studio preview/export; standard Mermaid ignores them. Actual host/device acceptance is separate.

### Groups and nested groups
Choose nodes and a target in Groups, then **Add selected nodes to group** for direct membership. **Create group with selected nodes** defaults to root; **Create child group** explicitly nests. Inspector includes a hierarchy and Member of selector. Enable **Drag into groups** to change membership by dragging; normal drag moves positions only. Collapse is Visual-only and leaves source/Preview/export intact. Empty groups are unsupported.
