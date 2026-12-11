# Product completion and release readiness

This checklist complements the existing technical roadmap; it does not replace task IDs or certify live tests. No stable publication, npm publish, tag or Plugin Market submission before acceptance.

| Product phase | Repository deliverables | External/acceptance gate |
| --- | --- | --- |
| P1 Identity | Bilingual README, logo, product identity checklist, metadata in package | GitHub About/topics settings, actual DSH screenshots/GIF |
| P2 Rename | Isolated candidate PR #1, package/Cordis/server/client identity assertions, unchanged persisted tab and file formats | Clean install, upgrade, rollback, saved-tab restoration in actual DSH; merge against current main after resolving drift |
| P3 UX | Canvas-first docked layout, resizable side/horizontal inspector, shared section/add navigation, inline preview preserving forms | Real desktop/mobile UX review; remaining family-specific issues from evidence |
| P4 QA | Linux/Windows build/unit/pack matrix, Chromium desktop and narrow-touch templates, existing mutation/workspace/safety regressions | Latest candidate CI must pass; actual host filesystem/conflict, mobile, performance and accessibility checks |
| P5 Distribution | Frozen source install/update, reproducible private tarball, exact commit and checksum verification, documented rollback | Host-supported package installation/update/removal verified; Market eligibility confirmed |
| P6 Release | Draft release notes, acceptance checklist and final gate | All release-blocking roadmap tasks and actual DSH acceptance resolved; maintainer approves version/publication |

## Candidate workflow

1. Select an exact commit from main with all CI jobs green. A migration candidate is separate; do not mix both installed plugin identities.
2. Download the experimental-package artifact from that CI run. Windows build has a separately named artifact. Do not assume byte equality across OS builds.
3. Extract the ZIP into a disposable folder and run the artifact integrity check documented in [distribution](DISTRIBUTION.md).
4. Run the [live acceptance checklist](ACCEPTANCE.md) in an isolated DSH profile. Record DSH/Better Sidebar versions, OS/device/browser, exact commit, artifact SHA-256 and Pass/Fail/Not run for each case. Export drafts; no production file tests.
5. Review blockers, rollback evidence and security/API limitations. Agent integration and chat interception must not be claimed as implemented. See [host API audit](HOST_API_AUDIT.md).
6. Only after all gates pass, choose a version, finalize changelog, review public release notes and distribution method, then publish deliberately.

## Draft release notes — not published

DSH Mermaid Studio is a native Mermaid diagram plugin for DeepSeek Harness. It includes a graphical flowchart workbench, bounded editors for 28 diagram families, local official preview, source-safe editing, optional Better Sidebar workspace/Markdown workflows, explicit Save and conflict review, and desktop/mobile-oriented interaction.

Known limitations: advanced grammar remains source-only; localization is incremental; layout metadata is Studio-specific; real DSH integration and Windows filesystem behavior require acceptance. No stable or Market listing claim.

## Evidence record

| Field | Value |
| --- | --- |
| Candidate commit and CI run | Not yet recorded |
| Artifact SHA-256 and platform | Not yet recorded |
| Actual DSH clean install / upgrade / rollback | Not run |
| Actual DSH desktop / mobile | Not run |
| Release-blocking tasks resolved | Not accepted |
| Maintainer release decision | Pending |
