import { emptyIR } from './ir-types'
import type { Direction, EdgeHead, EdgeStyle, IRNode, IRSubgraph, MermaidIR, NodeShape, SafeClass } from './ir-types'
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
function readFlatFlow(source: string): SafeFlow {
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

function writeFlatFlow(ir: MermaidIR): string {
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
  const check=readFlatFlow(source)
  if(!check.ok||signature(check.ir)!==signature(ir))throw new Error('Generated source failed semantic round-trip.')
  return source
}

export function nextNodeId(ir: MermaidIR): string {
  let i=1
  while(ir.nodes.some(n=>n.id==='N'+i)||ir.subgraphs.some(g=>g.id==='N'+i))i++
  return 'N'+i
}

export function setEdgeKind(edge:MermaidIR['edges'][number], style:EdgeStyle, head:'arrow'|'none'):void {
  const c=connectors.find(c=>c.style===style&&c.head===head)!
  Object.assign(edge,{style,head,length:c.length})
}


// FP-05: deliberately narrow grouped grammar. Definitions are explicit,
// edges are root-level references, and no group styling/implicit membership is inferred.
const GROUP_LIMIT=64
const GROUP_DEPTH=8
const groupStart=/^subgraph\s+([A-Za-z][A-Za-z0-9_]{0,79})\s*\[\s*"([^"]+)"\s*\]$/
function readGraph(source:string):SafeFlow{
  if(!/^\s*subgraph\b/m.test(source))return readFlatFlow(source)
  if(source.length>100_000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),header=lines.findIndex(s=>s.trim()!=='')
  if(!/^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)$/.test(lines[header]?.trim()??''))return fail(Math.max(1,header+1),'Expected a flowchart with an explicit direction.')
  const flat=[lines[header]],groups:IRSubgraph[]=[],stack:IRSubgraph[]=[]
  const membership=new Map<string,string|undefined>(),used=new Set<string>(),content=new Set<string>()
  let linksStarted=false
  for(let i=header+1;i<lines.length;i++){
    const s=lines[i].trim(),parent=stack.at(-1)
    if(!s)continue
    if(/^subgraph\b/.test(s)){
      const m=groupStart.exec(s)
      if(!m||!safeId(m[1])||!safeLabel(m[2])||used.has(m[1])||linksStarted||groups.length>=GROUP_LIMIT||stack.length>=GROUP_DEPTH)
        return fail(i+1,'Unsupported, duplicate or over-limit subgraph. Use explicit ID["Label"] before root links.')
      const group:IRSubgraph={id:m[1],label:m[2],...(parent?{parent:parent.id}:{})}
      if(parent)content.add(parent.id)
      groups.push(group);stack.push(group);used.add(group.id);continue
    }
    if(s==='end'){
      if(!parent||!content.has(parent.id))return fail(i+1,'Unexpected end or empty subgraph.')
      stack.pop();continue
    }
    if(/^direction\b/.test(s)){
      const m=/^direction\s+(TD|TB|LR|RL|BT)$/.exec(s)
      if(!parent||!m||parent.direction||content.has(parent.id))return fail(i+1,'Group direction must precede its contents.')
      parent.direction=m[1] as Direction;continue
    }
    const n=readNode(s,0)
    if(n?.explicit&&n.end===s.length){
      if(linksStarted||used.has(n.id))return fail(i+1,'Grouped diagrams require unique node definitions before root links.')
      used.add(n.id);membership.set(n.id,parent?.id);if(parent)content.add(parent.id)
      flat.push(s);continue
    }
    if(parent)return fail(i+1,'Declare nodes inside groups; put all connections and node styles at root.')
    if(/^style\s+/.test(s)){
      linksStarted=true;flat.push(s);continue
    }
    if(!n||n.explicit||!connectors.some(c=>s.slice(n.end).trimStart().startsWith(c.token))||/[\[\](){}]/.test(s))
      return fail(i+1,'Grouped diagrams require explicit node declarations and root-level links.')
    linksStarted=true;flat.push(s)
  }
  if(stack.length)return fail(lines.length,'Unclosed subgraph.')
  const parsed=readFlatFlow(flat.join('\n'))
  if(!parsed.ok)return fail(1,'Unsupported node, style or link in grouped diagram.')
  if(parsed.ir.nodes.length!==membership.size||parsed.ir.nodes.some(n=>!membership.has(n.id)))
    return fail(1,'Group endpoints and implicit nodes are not editable.')
  parsed.ir.subgraphs=groups
  for(const node of parsed.ir.nodes){const group=membership.get(node.id);if(group)node.subgraph=group}
  return parsed
}
function groupSignature(ir:MermaidIR):string{
  // Keep node and group sibling order; moving a node between scopes may
  // intentionally change its global declaration order.
  const scopes=[null,...ir.subgraphs.map(g=>g.id).sort()]
  return JSON.stringify({
    direction:ir.direction,
    scopes:scopes.map(scope=>[
      scope,
      ir.subgraphs.filter(g=>(g.parent??null)===scope).map(g=>[g.id,g.label,g.direction??null]),
      ir.nodes.filter(n=>(n.subgraph??null)===scope).map(n=>[n.id,n.label,n.shape,n.color?.toLowerCase()??null,n.borderColor?.toLowerCase()??null])
    ]),
    edges:ir.edges.map(e=>[e.source,e.target,e.style,e.head,e.label??null,e.length])
  })
}
function writeGraph(ir:MermaidIR):string{
  if(!ir.subgraphs.length)return writeFlatFlow(ir)
  const groups=ir.subgraphs,groupIds=new Set(groups.map(g=>g.id)),nodeIds=new Set(ir.nodes.map(n=>n.id))
  if(groups.length>GROUP_LIMIT||groupIds.size!==groups.length||groups.some(g=>!safeId(g.id)||!g.label||!safeLabel(g.label)||nodeIds.has(g.id)||g.color!==undefined||g.borderColor!==undefined||(g.parent&&!groupIds.has(g.parent))||(g.direction&&!['TD','TB','LR','RL','BT'].includes(g.direction)))||ir.nodes.some(n=>n.subgraph&&!groupIds.has(n.subgraph)))
    throw new Error('Unsupported group metadata, membership or ID.')
  const plain=structuredClone(ir)
  plain.subgraphs=[];plain.nodes.forEach(n=>{delete n.subgraph})
  const flat=writeFlatFlow(plain).trimEnd().split('\n'),lines=[flat[0]],seen=new Set<string>()
  const definitions=new Map(ir.nodes.map((n,i)=>[n.id,flat[i+1].trim()]))
  function emit(scope:string|null,depth:number){
    const pad='  '.repeat(depth)
    for(const node of ir.nodes.filter(n=>(n.subgraph??null)===scope))lines.push(pad+definitions.get(node.id)!)
    for(const group of groups.filter(g=>(g.parent??null)===scope)){
      if(seen.has(group.id)||depth>GROUP_DEPTH)throw new Error('Cyclic or over-depth subgraph.')
      seen.add(group.id);lines.push(pad+'subgraph '+group.id+'["'+group.label+'"]')
      if(group.direction)lines.push(pad+'  direction '+group.direction)
      emit(group.id,depth+1);lines.push(pad+'end')
    }
  }
  emit(null,1)
  if(seen.size!==groups.length)throw new Error('Cyclic or unreachable subgraph.')
  lines.push(...flat.slice(ir.nodes.length+1))
  const source=lines.join('\n')+'\n',check=readGraph(source)
  if(!check.ok||groupSignature(check.ir)!==groupSignature(ir))throw new Error(check.ok?'Grouped source failed semantic round-trip.':check.reason)
  return source
}


// FP-06: comments and a deliberately bounded class grammar. Keep arbitrary CSS,
// directives and inline shorthand out of the editable subset.
const plainComment=(line:string)=>/^\s*%%(?:[ \t]+[^{}\r\n]*|[ \t]*)$/.test(line)&&!line.trimStart().slice(2).includes('%%')
function parseClass(name:string,properties:string):SafeClass|null{
  if(!safeId(name))return null
  const item:SafeClass={name}
  for(const field of properties.split(',')){
    const m=/^(fill|stroke)\s*:\s*(#[0-9a-f]{6})$/i.exec(field.trim())
    if(!m)return null
    const key=m[1].toLowerCase() as 'fill'|'stroke'
    if(item[key]!==undefined)return null
    item[key]=m[2].toLowerCase()
  }
  return item
}
export function readEditableFlow(source:string):SafeFlow{
  if(source.length>100_000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),clean:string[]=[],leading:string[]=[],body:string[]=[]
  const classes:SafeClass[]=[],assignments:{ids:string[];name:string}[]=[]
  let header=false,tail=false,depth=0
  for(let i=0;i<lines.length;i++){
    const line=lines[i],s=line.trim()
    if(s.startsWith('%%')){
      if(!plainComment(line))return fail(i+1,'Unsupported comment or configuration directive.')
      ;(header?body:leading).push(line);continue
    }
    if(!s){clean.push(line);continue}
    if(!header){header=true;clean.push(line);continue}
    if(/^classDef\s+/.test(s)||/^class\s+/.test(s)){
      if(depth)return fail(i+1,'Class declarations must be at root after graph statements.')
      tail=true
      const def=/^classDef\s+([A-Za-z][A-Za-z0-9_]*)\s+(.+)$/.exec(s)
      if(def){
        const item=parseClass(def[1],def[2])
        if(!item||classes.length>=64||classes.some(c=>c.name===item.name))return fail(i+1,'Unsupported, duplicate or over-limit class definition.')
        classes.push(item);continue
      }
      const assignment=/^class\s+([A-Za-z][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z][A-Za-z0-9_]*)*)\s+([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(!assignment)return fail(i+1,'Unsupported class membership.')
      assignments.push({ids:assignment[1].split(',').map(id=>id.trim()),name:assignment[2]});continue
    }
    if(tail)return fail(i+1,'Place class declarations after nodes, groups, links and styles.')
    if(/^subgraph\b/.test(s))depth++
    if(s==='end')depth--
    clean.push(line)
  }
  const result=readGraph(clean.join('\n'))
  if(!result.ok)return result
  const ir=result.ir
  for(const {ids,name} of assignments){
    if(!classes.some(c=>c.name===name))return fail(1,'Class must reference a defined safe class.')
    for(const id of ids){
      const n=ir.nodes.find(n=>n.id===id)
      if(!n||n.className||n.color!==undefined||n.borderColor!==undefined)return fail(1,'Class membership must reference an existing node without another class or direct style.')
      n.className=name
    }
  }
  if(classes.length)ir.classes=classes
  if(leading.length||body.length)ir.comments={leading,body}
  return result
}
export function writeEditableFlow(ir:MermaidIR):string{
  const classes=ir.classes??[],comments=ir.comments??{leading:[],body:[]}
  if(classes.length>64||new Set(classes.map(c=>c.name)).size!==classes.length||![...comments.leading,...comments.body].every(plainComment))
    throw new Error('Unsupported class or comment metadata.')
  const classLines:string[]=[]
  for(const c of classes){
    const fields:string[]=[]
    if(c.fill!==undefined)fields.push('fill:'+c.fill)
    if(c.stroke!==undefined)fields.push('stroke:'+c.stroke)
    if(!parseClass(c.name,fields.join(',')))throw new Error('Class accepts only six-digit hex fill and stroke.')
    classLines.push('  classDef '+c.name+' '+fields.join(','))
  }
  for(const n of ir.nodes){
    if(n.className===undefined)continue
    if(!classes.some(c=>c.name===n.className)||n.color!==undefined||n.borderColor!==undefined)
      throw new Error('Use either a defined class or direct node styling, not both.')
    classLines.push('  class '+n.id+' '+n.className)
  }
  const graph=structuredClone(ir)
  delete graph.classes;delete graph.comments
  graph.nodes.forEach(n=>{delete n.className})
  const base=writeGraph(graph)
  const source=[...comments.leading,base.trimEnd(),...classLines,...comments.body].join('\n')+'\n'
  const check=readEditableFlow(source)
  const metadata=(value:MermaidIR)=>JSON.stringify({
    classes:(value.classes??[]).map(c=>[c.name,c.fill?.toLowerCase()??null,c.stroke?.toLowerCase()??null]),
    comments:value.comments??{leading:[],body:[]},
    memberships:value.nodes.filter(n=>n.className!==undefined).map(n=>[n.id,n.className]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))
  })
  if(!check.ok||metadata(ir)!==metadata(check.ir))throw new Error(check.ok?'Class/comment round-trip failed.':check.reason)
  return source
}
