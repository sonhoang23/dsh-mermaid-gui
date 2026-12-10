import type { IRNode, IREdge, MermaidIR, Positions } from './ir-types'
import { nextNodeId } from './safe-flowchart'

export interface GraphFragment {nodes:IRNode[];edges:IREdge[]}
export type Arrangement='align-x'|'align-y'|'distribute-x'|'distribute-y'
/** The clipboard contains selected nodes and only edges with both ends selected. */
export function copyFragment(ir:MermaidIR,ids:readonly string[]):GraphFragment{
  const wanted=new Set(ids)
  const nodes=ir.nodes.filter(n=>wanted.has(n.id))
  const existing=new Set(nodes.map(n=>n.id))
  return structuredClone({nodes,edges:ir.edges.filter(e=>existing.has(e.source)&&existing.has(e.target))})
}
/** A single source candidate; the caller must pass it through the semantic and Mermaid gates. */
export function pasteFragment(ir:MermaidIR,fragment:GraphFragment):{ir:MermaidIR;ids:string[]}|null{
  if(!fragment.nodes.length||ir.nodes.length+fragment.nodes.length>500||ir.edges.length+fragment.edges.length>1000)return null
  const next=structuredClone(ir),mapping=new Map<string,string>(),ids:string[]=[]
  for(const node of fragment.nodes){
    if(mapping.has(node.id))return null
    const id=nextNodeId(next)
    mapping.set(node.id,id);ids.push(id);next.nodes.push({...node,id})
  }
  const used=new Set(next.edges.map(e=>e.id))
  let i=0
  for(const edge of fragment.edges){
    const source=mapping.get(edge.source),target=mapping.get(edge.target)
    if(!source||!target)return null
    let id:string
    do{id='copy-edge-'+(++i)}while(used.has(id))
    used.add(id);next.edges.push({...edge,id,source,target})
  }
  return {ir:next,ids}
}
export function deleteNodes(ir:MermaidIR,ids:readonly string[]):MermaidIR{
  const selected=new Set(ids),next=structuredClone(ir)
  next.nodes=next.nodes.filter(n=>!selected.has(n.id))
  next.edges=next.edges.filter(e=>!selected.has(e.source)&&!selected.has(e.target))
  return next
}
/** Coordinates only; no Mermaid source or graph history change. */
export function arrangeNodes(nodes:readonly {id:string;position:{x:number;y:number}}[],ids:readonly string[],action:Arrangement):Positions|null{
  const wanted=new Set(ids)
  const items=nodes.filter(n=>wanted.has(n.id)&&Number.isFinite(n.position.x)&&Number.isFinite(n.position.y))
  const distribute=action.startsWith('distribute'),axis=action.endsWith('x')?'x':'y'
  if(items.length<(distribute?3:2))return null
  const sorted=[...items].sort((a,b)=>a.position[axis]-b.position[axis]||a.id.localeCompare(b.id))
  const start=sorted[0].position[axis],end=sorted[sorted.length-1].position[axis]
  return Object.fromEntries(sorted.map((n,index)=>[n.id,{...n.position,[axis]:distribute?start+(end-start)*index/(sorted.length-1):start}]))
}
