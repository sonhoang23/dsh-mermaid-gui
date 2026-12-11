# DSH integration — experimental v0.1.1

## Repository rename and compatibility

The canonical repository is [dsh-mermaid-studio](https://github.com/sonhoang23/dsh-mermaid-studio). Existing clones can update their remote without recloning:

    git remote set-url origin https://github.com/sonhoang23/dsh-mermaid-studio.git

The installed package, Cordis plugin and tab registration IDs intentionally retain `dsh-mermaid-gui` for now. Do not install a second renamed package alongside the old one. The diagnostics below use the actual installed name. A future identifier migration needs live DSH and Better Sidebar upgrade/rollback checks.

### Future installed-identifier migration (not executed)

Before changing the legacy installed identity:

1. Use a disposable DSH profile with the current package; record plugin config, native and Better Sidebar tab restoration, and existing workspace files.
2. Audit the package name, Cordis patch, server name, client module/registration IDs, docs, host references, and persisted host tab state. Preserve existing layout/draft file format markers.
3. Test clean installation and upgrade as separate cases. Disable/remove the old registration using the actual host-supported command before enabling a replacement; never register both sets simultaneously. Verify tab restore or document how to reopen tabs.
4. Validate native and optional workspace paths (open/edit/save/conflict/Markdown), desktop/mobile, and restart. Check rollback to the known working package/profile backup.
5. Only after recorded live acceptance, change the installed identifier in one coherent migration commit and update installation diagnostics. Do not publish a stable release before acceptance.

## Install on Windows (PowerShell)
From your existing local clone; preserve local changes, do not reset.

    git status -sb
    git pull --ff-only origin main
    dsh --version
    node -v
    pnpm install
    pnpm check

DSH >=0.2.2-0 <0.3.0, Node >=24.9.0. For optional Better Sidebar 0.32.1 use DSH 0.2.2-rc.2+ within 0.2.2. Stop on a failed check.

    dsh plugin --profile web add .
    dsh plugin --profile web install

Fully restart your existing dsh web process, hard refresh (Ctrl+F5). Open the right-sidebar new-tab menu → Mermaid Studio. No Better Sidebar required for the standalone tab. If using Better Sidebar, open examples/basic.mmd in a workspace Files view; select Open in Mermaid Studio if needed.

## Workspace behavior
- Native standalone Studio: import/download, no direct workspace save.
- File-backed viewer and dedicated tab: edit original .mmd/.mermaid; Save or Ctrl+S; Reload; download a draft without overwriting. File name/path displayed. No automatic save. Explicit workspace creation and Save As are available via the optional picker (see below).
- Authenticated session-bound read/write routes from Better Sidebar. Verify expectedMtimeMs enforcement in the live host; preflight is not an atomic compare-and-swap.
- Unsupported valid Mermaid stays source-only; source editing and saving remain available even if preview is invalid. No markdown viewer interception.
- Save disabled if baseline mtime missing; on conflict the draft remains editable/exportable. Reload after resolving or exporting the draft.

## Acceptance checklist (not executed in live host yet)
Automated browser tests use a mock route service and are not a substitute for the following real-host checks. Use a disposable workspace test copy, never a production document.
1. Native Studio opens with Better Sidebar disabled. Visual, Source, Split and Preview work; add a node and export MMD/SVG.
2. Enable Better Sidebar 0.32.1. Open a test copy of examples/basic.mmd from Files; both normal viewer and context action open correct diagram.
3. Change label, press Save, independently read file on disk and confirm content; close/reopen and confirm same content.
4. Modify file externally while draft dirty, then Save; expect conflict and preserved draft, no overwrite.
5. Cancel Reload on dirty file, then export draft and confirm Reload. Verify latest disk text.
6. Test missing mtime, binary, oversized file, inaccessible session, unsupported syntax, closing dirty tab, mobile narrow pane, theme and native tab independently.
7. Record DSH version, Better Sidebar version, commit, browser and results; no claim of stable integration until checks pass.

## Diagnostics
    Test-Path .\lib\index.js
    Test-Path .\lib\client.js
    $profile = Join-Path $env:USERPROFILE '.dsh\profiles\web'
    Test-Path (Join-Path $profile 'node_modules\dsh-mermaid-gui\package.json')
    dsh web --dump-config | Select-String 'dsh-mermaid-gui'

If plugin unavailable: check active profile and build output; do not bypass engine version checks. If client fails to load: copy exact browser console error and DSH host log (redact credentials). ReactDOM module resolution requires actual DSH runtime verification.

## Markdown fence workflow (experimental)
The DW-02 helper is used by explicit Better Sidebar Markdown file/tab actions and standalone import/export. It edits one supported top-level fence with whole-document snapshot/mtime checks. No automatic Markdown viewer interception or chat-inline editing; live acceptance remains outstanding.

## Conflict review (experimental)
After a stale save, select Compare disk, inspect original/current/draft, then manually resolve overlap or review a non-overlapping merge. Adopt resolved draft rereads the file and updates only local draft/baseline; it never writes. Verify that Save separately checks the latest revision and that another external edit after review is rejected. This is tested against mock host routes; live Better Sidebar atomicity remains unverified.

## Standalone Markdown and recovery
Import Markdown opens one supported top-level Mermaid fence; Export updated Markdown downloads a copy with only that body changed. Lists, blockquotes and raw HTML are conservatively refused. Backup draft exports explicit JSON; Recover draft restores a standalone draft and original baseline, not workspace access. Keep backup files private. No new host endpoints.

For the full live acceptance/rollback checklist see [ACCEPTANCE.md](ACCEPTANCE.md). For source/runtime distinctions and blocked APIs see [HOST_API_AUDIT.md](HOST_API_AUDIT.md).

## Workspace picker and Markdown blocks (Session 013)
With Better Sidebar 0.32.1, native Studio's More menu offers Open from Workspace / Save to Workspace (file-backed: Save As), or open the Workspace Mermaid Studio tab. Browse session folders, choose .mmd/.mermaid or .md/.markdown, or enter a new single Mermaid filename. Save As creates a separate copy and keeps current draft. Existing names are refused. A failed second-stage write may leave an empty file; inspect Files, do not blindly retry. On Markdown files choose Edit Mermaid blocks in Files or the file tab action; select one supported fence, edit and Save. Whole-document external changes require export/reopen; Choose Mermaid block reloads the document after explicit dirty-discard confirmation. Default Markdown viewer stays intact. Source-verified against v0.32.1; live host tests remain required.

## Windows atomic-save contention
If Save encounters an explicit Better Sidebar EPERM/EBUSY temp-file rename failure, Studio retries up to three times (100/250/500 ms) after verifying the exact original disk snapshot. It never bypasses expectedMtimeMs. Other write errors and conflicts are not retried. If the file is still locked, the draft remains available: close other editors, check read-only/permissions, then Save again, or export MMD / Save As. For a disposable Windows test file, hold a sharing-denied lock during Save and release it promptly; verify success when the lock clears, no overwrite if the file changes, and draft retention if the lock persists. This is a client mitigation, not a change to Better Sidebar or a guarantee against all filesystem races.

## Save availability
The file header explains whether Save is ready, applying a visual edit, performing I/O, missing a reliable file revision, or unchanged. A label/property form must be applied before saving; adding/removing nodes and connections changes Mermaid text. Dragging nodes in a bound workspace flowchart updates the in-file layout metadata draft and enables Save. For standalone or Markdown diagrams, use canvas Tools → Layout ↓ to export separate layout JSON (Layout ↑ to restore). Reload a missing revision only after exporting any unsaved draft. Save As is an explicit alternative and never overwrites an existing name. A disabled Save is not evidence that a rename retry failed: the write route is only called after a committed source change with a valid original revision.

## Saving flowchart positions (Session 017)
For workspace .mmd/.mermaid flowcharts, drag nodes or change layout, then press the same Save button. Studio stores positions in a versioned inert Mermaid comment in the original file and restores them when reopened. No additional file is created. The official Mermaid preview and external renderers still use their own automatic layout. Markdown blocks and standalone diagrams retain separate manual layout JSON export/import. This behavior applies to workspace Mermaid flowchart files only.

See [distribution and checksum verification](DISTRIBUTION.md) and [release readiness](RELEASE_READINESS.md).
