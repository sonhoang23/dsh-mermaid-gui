import { parseMermaid } from './parser'
import { generateMermaid } from './generator'
import type { MermaidIR, NodeShape } from './ir-types'

// An explicit grammar fence for the first visual editor. The upstream parser
// accepts much more than we can safely round-trip; do not infer support from
// parse success. Source remains untouched until an explicit GUI mutation.
export const EDITABLE_SHAPES = ['rect', 'round', 'rhombus', 'stadium'] as const satisfies readonly NodeShape[]
export const safeLabel = (s: string) => /^[\p{L}\p{M}\p{N} .,:?!_/-]{1,160}$/u.test(s) && s.trim() === s
const id = '[A-Za-z][A-Za-z0-9_]*'
const label = '[\\p{L}\\p{M}\\p{N} .,:?!_/-]{1,160}'
const shaped = '(?:\\[' + label + '\\]|\\(' + label + '\\)|\\{' + label + '\\}|\\(\\[' + label + '\\]\\))'
const node = id + '(?:' + shaped + ')?'
const definition = new RegExp('^' + id + shaped + '$', 'u')
const connection = new RegExp('^' + node + '(?:\\s+-->\\s+' + node + ')+$', 'u')
export type SafeFlow = { ok: true; ir: MermaidIR } | { ok: false; reason: string }

export function readEditableFlow(source: string): SafeFlow {
  const lines = source.trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean)
  if (!/^(flowchart|graph)\s+(TD|TB|LR|RL|BT)$/.test(lines[0] ?? '')) {
    return { ok: false, reason: 'Visual MVP supports explicit flowchart directions only. Use Source / Preview.' }
  }
  if (lines.slice(1).some(s => !definition.test(s) && !connection.test(s))) {
    return { ok: false, reason: 'This source contains syntax outside the visual MVP (comments, groups, styles, labels or advanced links). It is preserved in Source.' }
  }
  const parsed = parseMermaid(source)
  if (!parsed.ok) return { ok: false, reason: parsed.message }
  const { ir, warnings } = parsed
  if (warnings.length || ir.rawLines.length || ir.leadingRawLines.length || ir.subgraphs.length ||
      ir.nodes.some(n => !EDITABLE_SHAPES.some(s => s === n.shape) || !safeLabel(n.label)) ||
      ir.edges.some(e => e.style !== 'solid' || e.head !== 'arrow' || e.label)) {
    return { ok: false, reason: 'Unsupported visual syntax; source is unchanged.' }
  }
  return { ok: true, ir }
}

export function writeEditableFlow(ir: MermaidIR): string {
  const source = generateMermaid(ir, { inferBareNodes: false })
  if (!readEditableFlow(source).ok) throw new Error('Generated source exceeds visual MVP capabilities.')
  return source
}

export function nextNodeId(ir: MermaidIR): string {
  let i = 1
  while (ir.nodes.some(n => n.id === 'N' + i)) i++
  return 'N' + i
}
