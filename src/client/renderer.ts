import {createRenderQueue} from '../core/render-queue'
let runtime:Promise<typeof import('mermaid')['default']>|undefined
const getMermaid=()=>runtime??=import('mermaid').then(m=>m.default)
import {sanitizeStaticSvg} from './svg-safety'

let ready = false
let counter = 0
const enqueue=createRenderQueue()

import {assertRenderSafe} from '../core/render-policy'
export {assertRenderSafe} from '../core/render-policy'

function run<T>(source: string, job: (mermaid:Awaited<ReturnType<typeof getMermaid>>)=>Promise<T>,signal?:AbortSignal): Promise<T> {
  return enqueue(async () => {
    assertRenderSafe(source)
    const mermaid=await getMermaid();signal?.throwIfAborted()
    if (!ready) {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
        maxTextSize: 100_000, maxEdges: 1000, flowchart: { htmlLabels: false } })
      ready = true
    }
    return job(mermaid)
  },signal)
}

export function validate(source: string,signal?:AbortSignal): Promise<void> {
  return run(source, async mermaid => { await mermaid.parse(source) },signal)
}

export function render(source: string,signal?:AbortSignal): Promise<string> {
  return run(source, async mermaid => {
    await mermaid.parse(source);signal?.throwIfAborted()
    const { svg } = await mermaid.render('dshMermaid' + (++counter), source)
    signal?.throwIfAborted();return sanitizeStaticSvg(svg)
  },signal)
}
