# Upstream audit (initial)

Reference: https://github.com/noriyuki-lim/obsidian-mermaid-gui/tree/6a5636b3f0c87046ca92ca1c6bda039c64a26415 (v0.2.3, MIT). Upstream contains independent core and UI layers plus Obsidian-specific host integration. Core includes per-kind adapters, parsers/generators, Dagre, Zustand store and template registry. Flowchart parser records unknown lines, but generator may normalize or move statements and comments; this does not guarantee semantic losslessness. Legacy GUI position comments are stripped upstream; no persistent drag-position contract in current version. UI contains specialized form/preview editors, React Flow canvas, host context for SVG rendering and saving. Do not import Obsidian integration into DSH.

Imported verbatim initially: src/core/parser.ts, generator.ts, ir-types.ts, shapes.ts, dagre.ts. Preserve original LICENSE (Noriyuki Okamoto, 2026). Future modifications documented separately. Other upstream adapters and UI are candidates, not yet imported.

DSH reference: https://github.com/sonhoang23/dsh-uml (native sidebarRightTabs registration, client module loader, Cordis patch, optional Better Sidebar); https://github.com/sonhoang23/dsh-mindmap (native-first pattern). Both currently target DSH >=0.2.2-0 <0.3.0, React 18, Node >=24.9.0. Live verification required; do not assume host API stability.
