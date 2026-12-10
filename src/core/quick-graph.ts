import type {MermaidIR,IRNode,IREdge,NodeShape} from './ir-types'
import {nextNodeId,safeLabel} from './safe-flowchart'
export type AddMode='standalone'|'next'|'previous'|'insert'|'duplicate-connected'
export type Selection={kind:'node'|'edge';id:string}
const arrow=(source:string,target:string):IREdge=>({id:'new-edge',source,target,style:'solid',head:'arrow',length:2})
export function quickAdd(ir:MermaidIR,mode:AddMode,selected:Selection|null,shape:NodeShape,label:string):{ir:MermaidIR;id:string}{
  if(!safeLabel(label))throw Error('Use a plain-text label.')
  const draft=structuredClone(ir),id=nextNodeId(draft)
  const node=selected?.kind==='node'?draft.nodes.find(n=>n.id===selected.id):undefined
  const edge=selected?.kind==='edge'?draft.edges.find(e=>e.id===selected.id):undefined
  if(mode==='insert'&&(!edge||edge.head!=='arrow'))throw Error('Select a directed connection to insert a node.')
  if(mode!=='standalone'&&mode!=='insert'&&!node)throw Error('Select a node first.')
  const from=edge?draft.nodes.find(n=>n.id===edge.source):undefined,to=edge?draft.nodes.find(n=>n.id===edge.target):undefined
  const group=mode==='standalone'?undefined:node?.subgraph??(from?.subgraph===to?.subgraph?from?.subgraph:undefined)
  const newNode:IRNode=mode==='duplicate-connected'&&node?{...node,id,label}:{id,label,shape,...(group?{subgraph:group}:{})}
  draft.nodes.push(newNode)
  if(mode==='next'||mode==='duplicate-connected')draft.edges.push(arrow(node!.id,id))
  if(mode==='previous')draft.edges.push(arrow(id,node!.id))
  if(mode==='insert'){const i=draft.edges.indexOf(edge!);draft.edges.splice(i,1,{...edge!,target:id},arrow(id,edge!.target))}
  return {ir:draft,id}
}
export function quickConnect(ir:MermaidIR,from:string,to:string):MermaidIR{
  if(from===to||!ir.nodes.some(n=>n.id===from)||!ir.nodes.some(n=>n.id===to)||ir.edges.some(e=>e.source===from&&e.target===to))throw Error('Choose a different node without an existing connection.')
  const draft=structuredClone(ir);draft.edges.push(arrow(from,to));return draft
}
export function changeEndpoints(ir:MermaidIR,id:string,from:string,to:string):MermaidIR{
  if(from===to||!ir.nodes.some(n=>n.id===from)||!ir.nodes.some(n=>n.id===to)||ir.edges.some(e=>e.id!==id&&e.source===from&&e.target===to))throw Error('Choose valid distinct endpoints without a duplicate connection.')
  const draft=structuredClone(ir),edge=draft.edges.find(e=>e.id===id)
  if(!edge)throw Error('Connection no longer exists.')
  edge.source=from;edge.target=to;delete edge.sourceHandle;delete edge.targetHandle;return draft
}
