# Target host API audit (Session 011)

Target: DSH >=0.2.2-0 <0.3.0; optional Better Sidebar 0.32.1. This audit distinguishes source evidence, mock evidence and runtime evidence.

| Surface | Evidence | Decision |
|---|---|---|
| Native sidebar | Existing client registration and user-reported baseline integration | Preserve existing optional native contract; retest current SHA |
| Mermaid files | Pinned Better Sidebar 0.32.1 types; scoped fs.read and write implementation, mock route tests | Preserve extension allowlist and exact baseline/mtime checks; actual server atomicity unverified |
| Markdown/chat | Pure scanner and standalone local import/export; no verified target interception contract | No host Markdown/chat registration |
| New file / Save As | No verified atomic create-if-absent/overwrite policy | No host create or path expansion |
| Explorer / recent | No verified target listing or change-subscription contract | No host polling, cross-session recent cache or silent reload |
| Agent | User fork sonhoang23/deepseek-harness master at 2f8182017dc69d4fa818f8cface9e9c3cdb10945 documents ctx.tools.register and defineTool; package version is 0.1.7-alpha.2, not target 0.2.2 | No tool registration based on mismatched version; explicit source-only core and Review UI available |

Reference sources: https://github.com/sonhoang23/deepseek-harness/blob/2f8182017dc69d4fa818f8cface9e9c3cdb10945/docs/cookbook/adding-a-tool.md and package.json; https://github.com/omdsh-dev/DSH-better-sidebar/releases (compatibility table). Public tag-specific docs for dsh-v0.2.2-rc.2 and Better Sidebar v0.32.1 could not be retrieved in this session. Main-branch guides are not sufficient evidence of target runtime behavior. The fork's main branch did not contain the expected source paths.

Before enabling new host integration: obtain exact deployed host/version source or installed declaration and runtime evidence; implement smallest optional surface with fail-closed behavior; add mock and actual host tests. Agent proposals must pass explicit scope/revision/preview/confirm, never write automatically. Do not infer privileges from a method name.

## Session 013 — exact Better Sidebar source found
Tag v0.32.1 resolves to commit 06d21351a50b60063010c178590fc24ecd76fb74. Sources: https://github.com/omdsh-dev/DSH-better-sidebar/tree/06d21351a50b60063010c178590fc24ecd76fb74 (src/client/api.ts, service.ts, src/index.ts, fs-operations.ts, tests/fs-create-file.spec.ts and fs-write-route.spec.ts). session.cwd/fs.tree/fs.createFile verified; create is exclusive wx, write checks expectedMtimeMs before temp-write/rename (not atomic CAS). Host removed general containment, so picker restricts traversal to direct non-symlink listed children; this is not a security sandbox. File/tab actions and scoped openTab verified. DW-03 explicit Markdown file action and DW-04/05 picker now implemented; chat-inline hook, file-change subscriptions, actual DSH host and Agent acceptance remain pending.
