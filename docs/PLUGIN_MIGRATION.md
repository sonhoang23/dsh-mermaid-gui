# Installed identity migration — candidate, not accepted

| Layer | Current main | Candidate |
| --- | --- | --- |
| Package | dsh-mermaid-gui | dsh-mermaid-studio |
| Cordis id/name | dsh-mermaid-gui | dsh-mermaid-studio |
| Server export name | dsh-mermaid-gui | dsh-mermaid-studio |
| Client module loader | dsh-mermaid-gui | dsh-mermaid-studio |
| Native and Better Sidebar tab/action IDs | dsh-mermaid-gui:* | unchanged |
| Layout/draft formats | dsh-mermaid-layout / dsh-mermaid-draft | unchanged |

The legacy namespace is deliberate: IDs may be stored in host tab state. Preserving them does not prove restoration, and both packages must not be active at once. The package version remains experimental.

## Live acceptance gate (all pending)

- Record DSH and Better Sidebar versions, active test profile, old working revision and candidate SHA. Back up profile settings and export unsaved drafts; use a disposable workspace. Do not copy private credentials into test evidence.
- Fresh install in a separate disposable profile with no old plugin. Build, install, restart; verify only one new module and Cordis entry. Open native Studio without Better Sidebar.
- Upgrade: record open native and workspace tabs, export drafts, stop DSH, disable/remove the old plugin using the installed host's supported plugin UI or commands confirmed by its help. Verify the old entry is inactive before installing the candidate. Do not edit the user's production profile or guess CLI removal commands.
- Restart; verify the old saved native/workspace tabs restore, or document an explicit reopening path if the host requires it. Verify Files actions, Markdown fences, save/reopen node positions, conflict handling, and no duplicate actions or plugin/module registration errors.
- Check desktop and actual mobile. Repeat restart and verify files remain unchanged unless deliberately saved.
- Rollback: disable/remove candidate using the confirmed host method, reinstall recorded old checkout, restore backed-up test profile settings if required and verify tabs and files. Never remove workspace documents.
- Record results against the exact candidate SHA. Merge only after automated CI and live clean install, upgrade and rollback pass; no stable release before broader acceptance.

## Automated checks

Package verification asserts identity across package, Cordis, server export and built client module. Standard typecheck, unit, build and browser checks remain required. Browser mocks do not certify host migration.

This candidate is synchronized with the current product QA/distribution work; verify the exact new CI SHA before acceptance. Package verification includes platform-neutral identity checks and candidate manifest integrity.
