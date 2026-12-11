import type { MermaidIR } from './ir-types'
import { safeLabel } from './safe-flowchart'
export function groupPath(ir:MermaidIR,id:string):string{
  const parts:string[]=[],seen=new Set<string>()
  let current:string|undefined=id
  while(current&&!seen.has(current)){
    seen.add(current)
    const group=ir.subgraphs.find(g=>g.id===current)
    if(!group)break
    parts.unshift(group.label??group.id);current=group.parent??undefined
  }
  return parts.join(' / ')
}
export function moveNodesToGroup(ir:MermaidIR,ids:readonly string[],group?:string):MermaidIR|null{
  if(group&&!ir.subgraphs.some(g=>g.id===group))return null
  const wanted=new Set(ids),next=structuredClone(ir)
  if(!next.nodes.some(n=>wanted.has(n.id)))return null
  for(const node of next.nodes)if(wanted.has(node.id)){
    if(group)node.subgraph=group
    else delete node.subgraph
  }
  return next
}
export function createSubgraph(ir:MermaidIR,ids:readonly string[],label:string,parent?:string):{ir:MermaidIR;id:string}|null{
  if(!safeLabel(label)||ir.subgraphs.length>=64||(parent&&!ir.subgraphs.some(g=>g.id===parent)))return null
  let i=1
  while(ir.nodes.some(n=>n.id==='G'+i)||ir.subgraphs.some(g=>g.id==='G'+i))i++
  const id='G'+i,next=structuredClone(ir)
  next.subgraphs.push({id,label,...(parent?{parent}:{})})
  const result=moveNodesToGroup(next,ids,id)
  return result?{ir:result,id}:null
}
export function dissolveSubgraph(ir:MermaidIR,id:string):MermaidIR{
  const next=structuredClone(ir),group=next.subgraphs.find(g=>g.id===id)
  if(!group)return next
  next.subgraphs=next.subgraphs.filter(g=>g.id!==id)
  for(const node of next.nodes)if(node.subgraph===id){if(group.parent)node.subgraph=group.parent;else delete node.subgraph}
  for(const child of next.subgraphs)if(child.parent===id){if(group.parent)child.parent=group.parent;else delete child.parent}
  return next
}

/** Descendant membership in source order, including nested groups. */
export function descendantNodeIds(ir:MermaidIR,id:string):string[]{
  const groups=new Set([id])
  let changed=true
  while(changed){changed=false;for(const g of ir.subgraphs)if(g.parent&&groups.has(g.parent)&&!groups.has(g.id)){groups.add(g.id);changed=true}}
  return ir.nodes.filter(n=>n.subgraph&&groups.has(n.subgraph)).map(n=>n.id)
}
export function reparentSubgraph(ir:MermaidIR,id:string,parent?:string):MermaidIR|null{
  if(!ir.subgraphs.some(g=>g.id===id)||parent&&!ir.subgraphs.some(g=>g.id===parent))return null
  const seen=new Set([id]);let cursor=parent
  while(cursor){if(seen.has(cursor))return null;seen.add(cursor);cursor=ir.subgraphs.find(g=>g.id===cursor)?.parent??undefined}
  const next=structuredClone(ir),group=next.subgraphs.find(g=>g.id===id)!
  if(parent)group.parent=parent;else delete group.parent
  return next
}

/** Drop into the deepest visible eligible group using its pre-drag frame.
 * Moving a frame must never select itself or any of its descendants. */
export function groupDropTarget(ir:MermaidIR,frames:readonly {id:string;x:number;y:number;width:number;height:number}[],point:{x:number;y:number},movingGroup?:string):string|undefined{
  const valid=frames.filter(f=>point.x>=f.x&&point.x<=f.x+f.width&&point.y>=f.y&&point.y<=f.y+f.height&&(!movingGroup||Boolean(reparentSubgraph(ir,movingGroup,f.id))))
  const depth=(id:string)=>{let d=0,g=ir.subgraphs.find(x=>x.id===id);const seen=new Set<string>();while(g&&!seen.has(g.id)){seen.add(g.id);d++;g=ir.subgraphs.find(x=>x.id===g?.parent)}return d}
  return valid.sort((a,b)=>depth(b.id)-depth(a.id)||a.width*a.height-b.width*b.height||a.id.localeCompare(b.id))[0]?.id
}
export function hiddenByGroups(ir:MermaidIR,collapsed:ReadonlySet<string>){
  const nodes=new Set<string>(),groups=new Set<string>()
  for(const id of collapsed){for(const node of descendantNodeIds(ir,id))nodes.add(node);for(const g of ir.subgraphs){let p=g.parent;const seen=new Set<string>();while(p&&!seen.has(p)){if(p===id){groups.add(g.id);break}seen.add(p);p=ir.subgraphs.find(x=>x.id===p)?.parent}}}
  return {nodes,groups}
}
