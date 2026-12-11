# Project instructions

Read docs/MASTER_PLAN.md, docs/PROGRESS.md, docs/DESIGN_CONTRACT.md and docs/UPSTREAM.md before changing code. Use the latest main checkpoint, not a stale chat summary. Work by task ID, preserve existing files and user changes, and update progress in the same commit. Keep Mermaid source authoritative; never silently drop unsupported syntax. No host-specific imports in core; no external renderer or CDN. Avoid unsafe HTML, network access from diagrams, and silent file overwrites. Keep upstream MIT notices. Test typecheck, unit tests, build, and live DSH/mobile acceptance separately; never mark unexecuted tests passed. Record blockers and next task in PROGRESS. Do not publish a stable release before acceptance.

## Multi-session development and Git history (required)
Before editing, read docs/ROADMAP.md, docs/PROGRESS.md, docs/DESIGN_CONTRACT.md, docs/UPSTREAM.md and docs/MASTER_PLAN.md. Resolve HEAD on main, inspect recent commits and CI. Use the roadmap IDs (FP, DW, SD, ED, AI, QP, RL); maintain the original MG mapping. Do not assume a prior chat's checkpoint is current. Preserve local/user commits; never force push. Update PROGRESS in each meaningful implementation commit, recording the session, task status, verification evidence, remaining limitations and next task. A checkpoint inside a commit must refer to the previous SHA or to that commit by git log (a commit cannot contain its own SHA).

Commit in coherent, reviewable increments; do not squash away implementation history or use vague messages like "update", "fix" or "continue". English Conventional Commit subject with scope and task IDs, followed by a detailed multiline body:
- Why: problem / user benefit and relevant decision.
- Changes: specific modules, behavior and tests.
- Validation: actual commands/results and CI URL if known; otherwise state pending. Distinguish CI, local demo and live DSH.
- Limitations / next: deferred scope, known risks, next task.
- Roadmap: task IDs and tracker changes.
No fabricated checks. Never amend/rewrite an already pushed commit merely to add a CI result; record the result in the next progress update. Check remote HEAD after each push.

Example:
    feat(flowchart): [FP-02] add draggable shape palette
     
    Why: reduce friction when constructing a diagram.
    Changes:
    - Add palette and pointer/keyboard-friendly insertion.
    - Validate generated source before applying node placement.
    Validation: unit tests added; CI pending; live DSH not run.
    Limitations: multi-select and group editing deferred.
    Roadmap: FP-02 implemented; FP-03 next; update PROGRESS.

## Mermaid First / Library First / Custom Last (required)
Use native Mermaid syntax for semantic structure and supported portable style/config where the security contract permits. Reuse pinned library capabilities (React Flow Handle/reconnect/resize, Dagre, official Mermaid rendering) before writing custom interaction or rendering code. Only store genuinely editor-only features as versioned validated comments; never make Studio metadata a prerequisite for a valid standalone Mermaid diagram. When existing Studio-only styling overlaps native Mermaid capabilities, track a compatibility migration rather than silently changing saved files or allowing arbitrary directives. Preserve unsupported input, legacy IDs and metadata; verify actual library version and APIs. CP, AD and ST tasks follow this policy.
