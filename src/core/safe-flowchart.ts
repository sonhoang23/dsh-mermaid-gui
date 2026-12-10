import { emptyIR } from './ir-types'
import type { Direction, EdgeHead, EdgeStyle, IRNode, MermaidIR, NodeShape } from './ir-types'
import { SHAPE_BRACKETS, SHAPE_BY_KEY } from './shapes'

export const EDITABLE_SHAPES = [
  'rect','round','stadium','rhombus','subroutine','cylinder','circle','hexagon',
  'asymmetric','parallelogram','parallelogram_alt','trapezoid','trapezoid_alt',
] as const satisfies readonly NodeShape[]
export const safeLabel = (s: string) => /^[\p{L}\p{M}\p{N} .,:?!_/-]{1,160}$/u.test(s) && s.trim() === s
export const safeColor = (s: string) => /^#[0-9a-f]{6}$/i.test(s)
const reserved = new Set(['end','graph','flowchart','subgraph','direction','style','class','classdef','linkstyle','click','default','constructor','prototype','tostring','valueof','hasownproperty','isprototypeof','propertyisenumerable','tolocalestring'])
export const safeId = (s: string) => /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(s) && !reserved.has(s.toLowerCase())
const ID = /^[A-Za-z][A-Za-z0-9_]{0,79}/
const connectors: readonly { token: string; style: EdgeStyle; head: EdgeHead; length: number }[] = [
  {token:'-.->',style:'dotted',head:'arrow',length:3},
  {token:'-.-',style:'dotted',head:'none',length:3},
  {token:'-->',style:'solid',head:'arrow',length:2},
  {token:'---',style:'solid',head:'none',length:3},
  {token:'==>',style:'thick',head:'arrow',length:2},
  {token:'===',style:'thick',head:'none',length:3},
]
export type SafeFlow = { ok: true; ir: MermaidIR } | { ok: false; reason: string }
type Token = { id: string; shape: NodeShape; label: string; explicit: boolean; end: number }

function readNode(s: string, offset: number): Token | null {
  let i = offset
  while (/\s/.test(s[i] ?? '') && i < s.length) i++
  const m = ID.exec(s.slice(i))
  if (!m || !safeId(m[0])) return null
  const id = m[0]; i += id.length
  for (const shape of SHAPE_BRACKETS) {
    if (!s.startsWith(shape.open, i)) continue
    const start = i + shape.open.length
    const quoted = s[start] === '"'
    const finish = quoted ? s.indexOf('"', start + 1) : s.indexOf(shape.close, start)
    if (finish < 0) continue
    const label = s.slice(start + (quoted ? 1 : 0), finish)
    const closeStart = finish + (quoted ? 1 : 0)
    if (!safeLabel(label) || !s.startsWith(shape.close, closeStart)) continue
    return { id, shape: shape.shape, label, explicit: true, end: closeStart + shape.close.length }
  }
  return { id, shape: 'rect', label: id, explicit: false, end: i }
}

function fail(line: number, message: string): SafeFlow {
  return { ok:false, reason:'Line '+line+': '+message+' Original source is preserved. Use Source / Preview.' }
}

// Deliberately independent strict grammar, not the upstream permissive parser.
// Accept only statements whose semantic model we can reproduce. Comments,
// classes, directives, groups and unsupported link lengths remain source-only.
export function readEditableFlow(source: string): SafeFlow {
  if (source.length > 100_000) return fail(1,'Diagram exceeds 100 KB.')
  const lines = source.split(/\r?\n/)
  const header = lines.findIndex(s => s.trim() !== '')
  const match = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)$/.exec(lines[header]?.trim() ?? '')
  if (!match) return fail(Math.max(1,header+1),'Expected a flowchart with an explicit direction.')
  const ir = emptyIR(match[1] as Direction)
  const definitions = new Set<string>()
  const nodes = new Map<string,IRNode>()
  const edgeCount = new Map<string,number>()
  function upsert(t:Token): boolean {
    const previous=nodes.get(t.id)
    if (previous && t.explicit && definitions.has(t.id)) {
      if (previous.label!==t.label || previous.shape!==t.shape) return false
    }
    if (!previous) {
      const n={id:t.id,shape:t.shape,label:t.label};nodes.set(t.id,n);ir.nodes.push(n)
    } else if (t.explicit) {
      previous.label=t.label;previous.shape=t.shape
    }
    if(t.explicit)definitions.add(t.id)
    return true
  }
  for(let line=header+1;line<lines.length;line++){
    const s=lines[line].trim()
    if(!s)continue
    const style=/^style\s+([A-Za-z][A-Za-z0-9_]*)\s+(.+)$/.exec(s)
    if(style){
      const n=nodes.get(style[1])
      if(!n)return fail(line+1,'Style must reference an already defined node.')
      for(const part of style[2].split(',')){
        const m=/^(fill|stroke)\s*:\s*(#[0-9a-f]{6})$/i.exec(part.trim())
        if(!m)return fail(line+1,'Only six-digit hex fill and stroke styles are editable.')
        const field=m[1].toLowerCase()==='fill'?'color':'borderColor'
        if(n[field]!==undefined)return fail(line+1,'Repeated style property.')
        n[field]=m[2].toLowerCase()
      }
      continue
    }
    let current=readNode(s,0)
    if(!current||!upsert(current))return fail(line+1,'Unsupported or conflicting node definition.')
    let rest=s.slice(current.end).trimStart()
    while(rest){
      const conn=connectors.find(c=>rest.startsWith(c.token))
      if(!conn)return fail(line+1,'Unsupported flowchart statement or connector.')
      rest=rest.slice(conn.token.length).trimStart()
      let label:string|undefined
      if(rest.startsWith('|')){
        const end=rest.indexOf('|',1)
        if(end<0)return fail(line+1,'Unclosed edge label.')
        label=rest.slice(1,end)
        if(!safeLabel(label))return fail(line+1,'Unsupported edge label.')
        rest=rest.slice(end+1).trimStart()
      }
      const target=readNode(rest,0)
      if(!target||!upsert(target))return fail(line+1,'Missing or conflicting edge target.')
      const key=current.id+'_'+target.id
      const count=(edgeCount.get(key)??0)+1
      edgeCount.set(key,count)
      ir.edges.push({id:'edge_'+current.id.length+'_'+key+'_'+count,source:current.id,target:target.id,
        style:conn.style,head:conn.head,length:conn.length,...(label?{label}:{})})
      current=target;rest=rest.slice(target.end).trimStart()
    }
  }
  if(ir.nodes.length>500||ir.edges.length>1000)return fail(1,'Visual editor limit: 500 nodes / 1000 edges.')
  return {ok:true,ir}
}

function signature(ir: MermaidIR): string {
  return JSON.stringify({
    direction:ir.direction,
    nodes:ir.nodes.map(n=>[n.id,n.label,n.shape,n.color?.toLowerCase()??null,n.borderColor?.toLowerCase()??null]),
    edges:ir.edges.map(e=>[e.source,e.target,e.style,e.head,e.label??null,e.length]),
  })
}

export function writeEditableFlow(ir: MermaidIR): string {
  if(ir.rawLines.length||ir.leadingRawLines.length||ir.subgraphs.length||ir.curve!=='basis'||ir.nodes.some(n=>n.subgraph)){
    throw new Error('Unsupported graph metadata.')
  }
  if(new Set(ir.nodes.map(n=>n.id)).size!==ir.nodes.length)throw new Error('Duplicate node IDs.')
  const lines=['flowchart '+ir.direction]
  for(const n of ir.nodes){
    const shape=SHAPE_BY_KEY[n.shape]
    if(!shape||!safeId(n.id)||!safeLabel(n.label))throw new Error('Invalid node ID, label or shape.')
    lines.push('  '+n.id+shape.open+'"'+n.label+'"'+shape.close)
  }
  for(const e of ir.edges){
    const c=connectors.find(c=>c.style===e.style&&c.head===e.head&&c.length===e.length)
    if(!c||(e.label!==undefined&&!safeLabel(e.label)))throw new Error('Unsupported edge.')
    lines.push('  '+e.source+' '+c.token+(e.label?'|'+e.label+'|':'')+' '+e.target)
  }
  for(const n of ir.nodes){
    const fields:string[]=[]
    if(n.color!==undefined){if(!safeColor(n.color))throw new Error('Invalid fill color.');fields.push('fill:'+n.color)}
    if(n.borderColor!==undefined){if(!safeColor(n.borderColor))throw new Error('Invalid border color.');fields.push('stroke:'+n.borderColor)}
    if(fields.length)lines.push('  style '+n.id+' '+fields.join(','))
  }
  const source=lines.join('\n')+'\n'
  const check=readEditableFlow(source)
  if(!check.ok||signature(check.ir)!==signature(ir))throw new Error('Generated source failed semantic round-trip.')
  return source
}

export function nextNodeId(ir: MermaidIR): string {
  let i=1
  while(ir.nodes.some(n=>n.id==='N'+i))i++
  return 'N'+i
}

export function setEdgeKind(edge:MermaidIR['edges'][number], style:EdgeStyle, head:'arrow'|'none'):void {
  const c=connectors.find(c=>c.style===style&&c.head===head)!
  Object.assign(edge,{style,head,length:c.length})
}
