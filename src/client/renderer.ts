import {diagramBody} from '../core/diagram-design'
import {createRenderQueue} from '../core/render-queue'
let runtime:Promise<typeof import('mermaid')['default']>|undefined
const getMermaid=()=>runtime??=import('mermaid').then(m=>m.default)
import {sanitizeStaticSvg} from './svg-safety'

let counter = 0
const enqueue=createRenderQueue()

import {splitStyle,styleConfig} from '../core/diagram-style'
import {assertRenderSafe} from '../core/render-policy'
export {assertRenderSafe} from '../core/render-policy'

function run<T>(source: string, job: (mermaid:Awaited<ReturnType<typeof getMermaid>>)=>Promise<T>,signal?:AbortSignal): Promise<T> {
  return enqueue(async () => {
    assertRenderSafe(source)
    const mermaid=await getMermaid();signal?.throwIfAborted()
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
        maxTextSize: 100_000, maxEdges: 1000, htmlLabels: false, flowchart: { htmlLabels: false }, ...styleConfig(splitStyle(source).style) } as Parameters<typeof mermaid.initialize>[0])
    return job(mermaid)
  },signal)
}

export function validate(source: string,signal?:AbortSignal): Promise<void> {
  return run(source, async mermaid => { await mermaid.parse(diagramBody(source)) },signal)
}

export function render(source: string,signal?:AbortSignal): Promise<string> {
  return run(source, async mermaid => {
    await mermaid.parse(diagramBody(source));signal?.throwIfAborted()
    const { svg } = await mermaid.render('dshMermaid' + (++counter), diagramBody(source))
    signal?.throwIfAborted();return sanitizeStaticSvg(svg)
  },signal)
}
