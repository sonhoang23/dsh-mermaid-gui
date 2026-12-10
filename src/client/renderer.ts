import mermaid from 'mermaid'
import DOMPurify from 'dompurify'

let ready = false
let counter = 0
let queue: Promise<unknown> = Promise.resolve()

// Conservative initial policy: no user configuration overrides, links,
// external resources or HTML in diagram source. Review before widening.
export function assertRenderSafe(source: string): void {
  if (source.length > 100_000) throw new Error('Diagram exceeds 100 KB.')
  if (/^\s*---|%%\s*\{|(?:https?|ftp|file|data|javascript):|\/\/|<\s*\/?[a-z][^>]*>|\bclick\s+|\b(?:img|image)\s*:/im.test(source)) {
    throw new Error('Preview disabled for configuration, HTML, URLs or interactive directives in untrusted source.')
  }
}

function run<T>(source: string, job: () => Promise<T>): Promise<T> {
  const task = queue.then(async () => {
    assertRenderSafe(source)
    if (!ready) {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
        flowchart: { htmlLabels: false } })
      ready = true
    }
    return job()
  })
  queue = task.catch(() => {})
  return task
}

export function validate(source: string): Promise<void> {
  return run(source, async () => { await mermaid.parse(source) })
}

export function render(source: string): Promise<string> {
  return run(source, async () => {
    await mermaid.parse(source)
    const { svg } = await mermaid.render('dshMermaid' + (++counter), source)
    return DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['foreignObject', 'a', 'image', 'script'] })
  })
}
