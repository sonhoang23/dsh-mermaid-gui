import {emptyDesign,nodeSize} from './diagram-design'
import type {DiagramDesign} from './diagram-design'
import type { MermaidIR, Positions } from './ir-types'
import { descendantNodeIds } from './subgraph-actions'
type Point={x:number;y:number}
type Positioned={id:string;position:Point}
export interface GroupFrame {id:string;label:string;x:number;y:number;width:number;height:number}
const PAD=24,HEADER=30
/** Compute inner frames first, then enclose them in parents. All coordinates are absolute. */
export function groupFrames(ir:MermaidIR,nodes:readonly Positioned[],design:DiagramDesign=emptyDesign()):GroupFrame[]{
  const positions=new Map(nodes.map(n=>[n.id,n.position])),frames=new Map<string,GroupFrame>(),active=new Set<string>()
  function frame(id:string):GroupFrame|undefined{
    if(frames.has(id))return frames.get(id)
    if(active.has(id))return
    const g=ir.subgraphs.find(g=>g.id===id)
    if(!g)return
    active.add(id)
    const rects=ir.nodes.filter(n=>n.subgraph===id).flatMap(n=>{
      const p=positions.get(n.id)
      return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?[{...p,...nodeSize(design,n.id)}]:[]
    })
    for(const child of ir.subgraphs.filter(g=>g.parent===id)){const r=frame(child.id);if(r)rects.push(r)}
    active.delete(id)
    if(!rects.length)return
    const x=Math.min(...rects.map(r=>r.x))-PAD,y=Math.min(...rects.map(r=>r.y))-PAD-HEADER
    const right=Math.max(...rects.map(r=>r.x+r.width))+PAD,bottom=Math.max(...rects.map(r=>r.y+r.height))+PAD
    const result={id,label:g.label??id,x,y,width:Math.max(right-x,design.groups[id]?.width??0),height:Math.max(bottom-y,design.groups[id]?.height??0)}
    frames.set(id,result);return result
  }
  for(const g of ir.subgraphs)frame(g.id)
  return [...frames.values()].reverse()
}
export function translateMembers(ir:MermaidIR,nodes:readonly Positioned[],id:string,dx:number,dy:number):Positions{
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return {}
  const ids=new Set(descendantNodeIds(ir,id))
  return Object.fromEntries(nodes.filter(n=>ids.has(n.id)).map(n=>[n.id,{x:n.position.x+dx,y:n.position.y+dy}]))
}
