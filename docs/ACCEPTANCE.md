# Acceptance and release gates

Status: **experimental, not a stable release**. Package version remains 0.1.1. The roadmap's version labels are targets, not published releases. Run all checks against the exact Git SHA and record evidence, not only whether the plugin opens.

## Automated baseline

- CI frozen dependency install, TypeScript check, unit tests, production build.
- Chromium desktop and narrow touch-emulated checks; all 28 bounded adapter families have fixtures and mutation/undo/decoded preview regression. Mock workspace exercises scoped read/write, stale revision, conflict adoption and explicit save.
- CI uploads light/dark screenshots, bundle profile and initial editor readiness measurements. Screenshots are review artifacts, not an automated pixel-diff baseline.
- Private npm package verification: two identical tarballs from one build, required manifest/entries/docs, allowed file list and SHA-256. No npm publish, tag or Market listing.
- Unsupported syntax must stay in Source/Preview without silent semantic loss. Renderer security policy intentionally rejects some valid syntax.

## Live acceptance record (fill on actual host)

| Evidence | Value |
|---|---|
| Commit SHA / CI URL | |
| DSH version / Node version | |
| Better Sidebar version (if installed) | |
| OS / browser / device | |
| Test workspace (disposable copy) | |
| Tester / date | |

| Gate | Action | Pass / Fail / Not run |
|---|---|---|
| FP-09 | Native tab, flowchart palette/drag/group/style/search/layout history, undo/redo, import/export | Not run |
| SD-06 | Sequence/class/ER/state GUI mutation, exact source and official preview | Not run |
| ED-05 | Mindmap/planning/charts/layout/data/system and six beta subsets; unsupported fallback | Not run |
| DW-01 | Native works without Better Sidebar; file viewer and dedicated tab with it | Not run |
| DW-02/03 | Standalone Markdown roundtrip preserves all nonselected text; host hooks separately gated | Not run |
| DW-06 | Backup/recover, compare disk, overlap, disjoint merge, repeated stale edit; no write until Save | Not run |
| DW-07 | Scoped workspace read/write, atomic expectedMtimeMs rejection, inaccessible/binary/oversize/missing revision | Not run |
| AI-01/02/04 | Inspect, review/cancel, invalid proposal, stale revision, conversion loss report, undo | Not run |
| AI-03 | Only after target host Agent API verified; no hidden source/path/write access | Blocked |
| QP-01 | Actual mobile touch, focus, narrow/split, keyboard shortcuts, scroll and resizing | Not run |
| QP-02 | Host/light/dark contrast, English/Vietnamese shell; forms and diagnostics localization gaps | Not run |
| QP-03 | Host start/render time, queue cancellation and responsiveness with large bounded diagrams | Not run |
| QP-04 | No external-resource requests; no cross-session content leak or silent overwrite | Not run |
| QP-05/06 | Review artifacts, repeat regression across actual DSH desktop/mobile | Not run |
| RL-02/03 | Verify install/update/rollback from exact package and SHA; all blocking checks resolved | Not run |

Explicit Better Sidebar Markdown actions, scoped workspace picker/create/Save As and recent paths are implemented against pinned v0.32.1 source and mock routes; actual runtime acceptance remains pending. Chat-inline interception, file-change subscriptions and AI-03 remain blocked on verified target API/runtime contracts. Standalone alternatives and mocks are not claimed as host acceptance. No stable release while these roadmap dependencies or live acceptance remain outstanding.

## Install and rollback

Follow DSH_INTEGRATION.md for supported engines and local source installation. Before updating, record current working commit and profile, export dirty drafts, and preserve local changes. Use git pull --ff-only origin main, frozen install and pnpm check. Restart DSH and test disposable workspace. Do not reset a dirty worktree.

For rollback, use a separate checkout of the previously recorded working SHA (git worktree add --detach ../mermaid-rollback SHA), install frozen dependencies and build, then follow the same local plugin add/install procedure with that checkout. Verify the actual active profile and restart. If rollback fails, disable/remove the plugin through the DSH plugin UI; do not delete workspace files. Exact live host commands must be confirmed against the installed DSH version.

## CI candidate artifact

After check/build run pnpm pack:verify. CI creates platform-specific private tarballs and manifest.json files with exact source commit and SHA-256. Verify with pnpm artifact:check or the [distribution guide](DISTRIBUTION.md). This is an internal install candidate, not a release. Verify SHA-256 against the manifest; do not publish or install in production before host acceptance.

### Mobile feedback regression (Session 012)
User reports general functionality OK on live DSH but screenshot shows too little canvas. Retest current commit in the same mobile pane: default canvas uses most vertical space, menu actions accessible, open/close palette and inspector without shrinking canvas, pinch/drag/connect, keyboard input without clipping, Split Diagram/Code switching, theme and portrait/landscape. Confirm desktop pane remains usable. Chromium geometry thresholds are not actual iOS acceptance.

### Session 013 workspace workflow checks
On actual Better Sidebar 0.32.1: open from native More or Workspace Mermaid Studio, navigate existing folders, Save to Workspace with a new filename and open copy. Verify existing name refusal, original draft preserved and no write outside chosen destination. From a Markdown file action select a fence, save and inspect all surrounding text and other fences; edit document externally and ensure Save refuses. Test re-selection and mobile picker. Mock CI does not establish actual host atomicity.

### Session 014 interaction and productivity
Retest on actual desktop and iOS: quick add, selection toolbar, edit label, connected next/previous, insert, reverse/reconnect, deletion, tap-to-connect, hold node/hold add, group selection, scoped shortcuts and command palette. Each successful composite edit is one undo; no extra fixed canvas rows. Check recent paths remain session-scoped, default Save As parent, Save and open, unified import, template search/favorites, structured Jump to add and named/rapid entry/table edits. Compare actual action counts; automated click/tap paths are not user research. Preserve Tab focus navigation and test keyboard accessibility.

### Session 021 desktop docked pane
Resize actual DSH right pane through approximately 780, 960 and 1100 CSS px wide, including short panes. Check default canvas occupies full width and most height; Elements/Inspector are side overlays that do not resize canvas. More, Tools, Search, Save and quick actions remain accessible. Expand/Restore is directly available on desktop; wide workbench Focus canvas toggle keeps document and selection. Verify actual DSH fullscreen stacking, pointer and keyboard behavior, and mobile regression. Chromium fixture checks geometry but does not establish host stacking acceptance.

### Session 023 Inspector
In a docked desktop and on mobile, select node/edge, open Inspector, verify compact header and close, label/shape/class and color controls remain available, Apply updates source and Undo, Save remains explicit, Connect selection works, no overflow or canvas geometry change. Test touch keyboard and long group/ID names. CI measures default node panel width/height and source changes on mock desktop; actual DSH/iOS retest required.

### Session 024 Inspector width
Verify side panel defaults to 200px, drag and keyboard resize 180–300px, double-click/reset, no canvas resize, horizontal orientation keeps edited but unapplied field values, and Apply remains explicit. Verify long names, mobile sheet, and actual DSH pane stacking. Chromium test measures side and horizontal geometry; actual host acceptance remains separate.

### Product release gate
See [release readiness](RELEASE_READINESS.md) for P1–P6 status and the final decision record. CI includes Linux/Windows build/unit/pack and all-family narrow Chromium preview checks; actual DSH and mobile remain separate. Do not mark an unrun test passed.

### Session 027 catalog
Open catalog from standalone and workspace; verify 28 entries, group and text search, local example render, narrow back navigation, close/focus and unchanged source/undo. Create independent new tabs with Better Sidebar, including same-family duplicates, verify current file untouched and Save remains explicit. Actual DSH tab behavior separate from fixture coverage.

### Session 028 preferences
Set Vietnamese/dark theme, reload, open another Studio tab/file, confirm values; switch language in another browser tab, verify synchronization. Change panel width/orientation, snap/map and favorites, reload; check reset, denied/corrupt storage fallback and unchanged diagram files. Mobile actual host and desktop webview acceptance separate.

### Advanced Design (AD-09)
Use the Workflow design template inspired by the supplied visible reference, not a copy of its obscured text. In an actual disposable DSH workspace on desktop and mobile: edit node size and coordinates, group color/minimum dimensions, edge ports/orthogonal offset and pattern, title/note, grid; apply, save, reopen, verify relative positions and readable labels in Studio Preview and SVG/PNG. Verify undo/redo and standard Mermaid auto layout separately (editor-only metadata ignored). Record exact SHA and results. Direct resize, waypoint drag and smart guides require actual pointer acceptance. Bounded automatic routing checks candidate orthogonal lanes against node rectangles; unresolved routes are reported. No ELK or guaranteed obstacle avoidance claim. Actual host acceptance pending.

### Connection ports (CP-07)
In disposable actual DSH desktop/mobile profiles, verify 4 visible default ports on all 13 shapes, 2/8 settings and previously connected ports retained; drag from all sides or tap two ports; select an edge and reconnect both endpoints using native reconnect control. Save, reopen, verify source metadata and Studio Preview/SVG/PNG anchors, undo/redo, parallel edges and resize. Confirm official Mermaid still renders semantic edges. Record exact commit, device and results separately from Chromium emulation.

### Group usability (GR-05)
Verify direct members in a single Livechat group; selected group must not implicitly become a new group's parent. Explicitly create a child group, move it via Parent selector, and use drag-to-group mode to move a node or group into and out of a valid parent. Normal drag must preserve membership; reject cycles and moves leaving an empty group. Collapse/expand must not change Mermaid source, preview or exported SVG/PNG. Test hierarchy, context actions, mobile selection and Save/reopen in actual DSH. Record results separately from Chromium.
