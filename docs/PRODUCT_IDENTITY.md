# Product identity and media checklist

Canonical product: **DSH Mermaid Studio** — the native Mermaid diagram studio plugin for DeepSeek Harness (DSH).

## GitHub About (manual repository settings)

Description:

> Native Mermaid Studio plugin for DeepSeek Harness (DSH) — visual diagram editing, live preview, workspace integration and Markdown support.

Topics: `dsh`, `dsh-plugin`, `deepseek-harness`, `mermaid`, `mermaid-editor`, `diagram-editor`, `flowchart`, `mindmap`, `visual-editor`, `markdown`.

Use the About gear on the repository page. The connected API does not expose repository metadata writes.

## Demo media

Reuse the existing [plugin icon](../src/assets/icon.svg). The [latest browser smoke runs](https://github.com/sonhoang23/dsh-mermaid-studio/actions/workflows/ci.yml) include screenshot artifacts from standalone Chromium and mocked workspace tests. These are not screenshots of actual DSH integration.

Capture in a real DSH web profile with a disposable workspace and no private paths, chats or credentials:

| Asset | Capture |
| --- | --- |
| Desktop hero | Full DSH shell, Mermaid Studio tab selected, flowchart with palette/canvas/inspector |
| Mobile | Actual narrow/mobile DSH view, canvas and compact toolbar |
| Workspace | Open example .mmd from Files, modify, Save, reopen |
| Short demo GIF | Open Studio → create a node → connect → Preview → Save (bound file) |

Prefer readable cropped screenshots, optimized PNG/WebP and short GIF; place approved media in docs/media/ and link both READMEs. Mark screenshots with host and Studio revision in this guide. No fabricated host imagery. Until then use the rendered Mermaid examples and CI evidence links.

## Release boundaries

Keep the package experimental until upgrade/rollback and real DSH/mobile acceptance pass. See [integration](DSH_INTEGRATION.md) and [acceptance](ACCEPTANCE.md).
