import {readDesign,hasDesign} from './diagram-design'
import {splitStyle,withStyle} from './diagram-style'
import {readDiagram,writeDiagram} from './diagram-registry'
import {safeId} from './safe-flowchart'
import {emptyIR} from './ir-types'
import type {NodeShape,MermaidIR} from './ir-types'
import type {MindmapNode,MindmapShape} from './safe-mindmap'
import {assertRenderSafe} from './render-policy'
export type ConversionTarget='flowchart'|'mindmap'
export interface ConversionProposal{
  version:1;from:ConversionTarget;to:ConversionTarget;source:string
  losses:string[];idChanges:{from:string;to:string}[]
}
const toFlow:Record<MindmapShape,NodeShape>={plain:'rect',square:'rect',round:'round',circle:'circle',hexagon:'hexagon'}
const toMind:Partial<Record<NodeShape,MindmapShape>>={rect:'square',round:'round',circle:'circle',hexagon:'hexagon'}
function mindmapToFlow(tree:MindmapNode):ConversionProposal{
  const ir=emptyIR('TD'),used=new Set<string>(),reserved=new Set<string>(),idChanges:ConversionProposal['idChanges']=[];let serial=0,plain=0
  function reserve(node:MindmapNode){if(safeId(node.id))reserved.add(node.id);node.children.forEach(reserve)}
  reserve(tree)
  function walk(node:MindmapNode,parent?:string){
    let id=node.id
    if(!safeId(id)||used.has(id)){do{id='Node'+(++serial)}while(used.has(id)||reserved.has(id));idChanges.push({from:node.id,to:id})}
    used.add(id)
    if(node.shape==='plain')plain++
    ir.nodes.push({id,label:node.label,shape:toFlow[node.shape]})
    if(parent)ir.edges.push({id:'e_'+ir.edges.length,source:parent,target:id,style:'solid',head:'arrow',length:2})
    node.children.forEach(child=>walk(child,id))
  }
  walk(tree)
  const losses=['Mindmap hierarchy becomes directed parent-to-child flowchart links; this is not a process model.','Mindmap radial layout and visual sibling placement are not preserved.']
  if(plain)losses.push(plain+' plain mindmap node(s) become rectangular flowchart nodes.')
  if(idChanges.length)losses.push(idChanges.length+' node ID(s) must be remapped to valid flowchart identifiers.')
  return {version:1,from:'mindmap',to:'flowchart',source:writeDiagram('flowchart',ir),losses,idChanges}
}
function flowToMindmap(ir:MermaidIR):ConversionProposal{
  if(ir.subgraphs.length||ir.classes?.length||ir.comments?.leading.length||ir.comments?.body.length||ir.rawLines.length||ir.leadingRawLines.length||ir.nodes.some(n=>n.color||n.borderColor||n.className||n.subgraph))throw Error('Styled, grouped or commented flowcharts cannot be converted without losing metadata.')
  if(ir.edges.some(e=>e.label!==undefined||e.style!=='solid'||e.head!=='arrow'||e.length!==2))throw Error('Conversion requires plain directed links without labels or custom styling.')
  if(ir.nodes.some(n=>!toMind[n.shape]||n.id.toLowerCase()==='mindmap'))throw Error('Conversion requires a supported mindmap shape and ID for every node.')
  if(!ir.nodes.length||ir.edges.length!==ir.nodes.length-1)throw Error('Flowchart must be a single rooted tree.')
  const incoming=new Map(ir.nodes.map(n=>[n.id,0])),children=new Map<string,string[]>()
  for(const e of ir.edges){
    if(!incoming.has(e.source)||!incoming.has(e.target)||e.source===e.target)throw Error('Invalid tree edge.')
    const degree=incoming.get(e.target)!+1
    if(degree>1)throw Error('Each non-root node must have exactly one parent.')
    incoming.set(e.target,degree);children.set(e.source,[...(children.get(e.source)??[]),e.target])
  }
  const roots=ir.nodes.filter(n=>incoming.get(n.id)===0),byId=new Map(ir.nodes.map(n=>[n.id,n])),visited=new Set<string>()
  if(roots.length!==1)throw Error('Exactly one root is required.')
  function walk(id:string,depth:number):MindmapNode{
    if(depth>12||visited.has(id))throw Error('Cycle or mindmap depth limit.')
    visited.add(id);const node=byId.get(id)!
    return {id,label:node.label,shape:toMind[node.shape]!,children:(children.get(id)??[]).map(child=>walk(child,depth+1))}
  }
  const tree=walk(roots[0].id,1)
  if(visited.size!==ir.nodes.length)throw Error('Disconnected or cyclic flowchart.')
  return {version:1,from:'flowchart',to:'mindmap',source:writeDiagram('mindmap',{kind:'mindmap',tree}),losses:['Flowchart arrows become hierarchy branches; process/transition direction is not represented by arrows.','Flowchart direction '+ir.direction+' and graph layout are replaced by mindmap layout.'],idChanges:[]}
}
/** Explicit conversions only. Unmodeled data or ambiguous topology is refused. */
export function convertDiagram(source:string,target:ConversionTarget):ConversionProposal{
  assertRenderSafe(source)
  if(hasDesign(readDesign(source)))throw Error('Reset advanced design explicitly before converting diagram families.')
  const parsed=readDiagram(source)
  if(!parsed.ok)throw Error('Conversion unavailable for source-only syntax.')
  const proposal=parsed.kind==='mindmap'&&target==='flowchart'?mindmapToFlow(parsed.ir.tree):parsed.kind==='flowchart'&&target==='mindmap'?flowToMindmap(parsed.ir):undefined
  if(proposal)return {...proposal,source:withStyle(proposal.source,splitStyle(source).style)}
  throw Error('This diagram conversion is not supported.')
}
