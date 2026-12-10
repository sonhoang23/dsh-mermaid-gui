import mermaid from 'mermaid'
import DOMPurify from 'dompurify'

let ready = false
let counter = 0
let queue: Promise<unknown> = Promise.resolve()

import {assertRenderSafe} from '../core/render-policy'
export {assertRenderSafe} from '../core/render-policy'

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
