import {detectDiagram,readDiagram} from './diagram-registry'
import type {DiagramKind,DiagramResult} from './diagram-registry'
import type {SequenceItem} from './safe-sequence'
import type {StateScope} from './safe-state'
import type {MindmapNode} from './safe-mindmap'
import {assertRenderSafe} from './render-policy'
import {diagnosticLine} from './editor-helpers'
import {MAX_SOURCE_BYTES} from './workspace'
export interface InspectionDiagnostic{stage:'security'|'adapter'|'renderer';code:string;message:string;line?:number}
export interface DiagramInspection{
  version:1;kind:DiagramKind;label:string
  bytes:number;lines:number
  security:'allowed'|'blocked'
  adapter:'editable-subset'|'source-only'|'not-checked'
  renderer:'not-checked'|'valid'|'invalid'|'blocked'
  metrics:Record<string,number>
  diagnostics:InspectionDiagnostic[]
  insights:string[]
}
type Parsed=Extract<DiagramResult,{ok:true}>
function sequenceMetrics(items:SequenceItem[]):{messages:number;fragments:number}{
  let messages=0,fragments=0
  for(const item of items){if(item.kind==='message')messages++;else{fragments++;for(const branch of item.branches){const m=sequenceMetrics(branch.items);messages+=m.messages;fragments+=m.fragments}}}
  return {messages,fragments}
}
function stateMetrics(scope:StateScope):{states:number;composites:number;transitions:number}{
  let states=scope.states.length,composites=0,transitions=scope.transitions.length
  for(const state of scope.states)if(state.scope){composites++;const m=stateMetrics(state.scope);states+=m.states;composites+=m.composites;transitions+=m.transitions}
  return {states,composites,transitions}
}
function treeMetrics(node:MindmapNode,depth=1):{nodes:number;depth:number}{
  let nodes=1,maxDepth=depth
  for(const child of node.children){const m=treeMetrics(child,depth+1);nodes+=m.nodes;maxDepth=Math.max(maxDepth,m.depth)}
  return {nodes,depth:maxDepth}
}
function metrics(parsed:Parsed):Record<string,number>{
  switch(parsed.kind){
    case 'flowchart':{
      const ir=parsed.ir,used=new Set(ir.edges.flatMap(e=>[e.source,e.target]))
      return {nodes:ir.nodes.length,edges:ir.edges.length,groups:ir.subgraphs.length,isolated:ir.nodes.filter(n=>!used.has(n.id)).length,selfLoops:ir.edges.filter(e=>e.source===e.target).length}
    }
    case 'sequence':return {participants:parsed.ir.participants.length,...sequenceMetrics(parsed.ir.items)}
    case 'class':case 'er':return {entities:parsed.ir.entities.length,members:parsed.ir.entities.reduce((n,e)=>n+e.members.length,0),relationships:parsed.ir.links.length}
    case 'state':return stateMetrics(parsed.ir.root)
    case 'mindmap':return treeMetrics(parsed.ir.tree)
    case 'gantt':return {sections:parsed.ir.sections.length,tasks:parsed.ir.sections.reduce((n,s)=>n+s.tasks.length,0)}
    case 'kanban':return {columns:parsed.ir.columns.length,cards:parsed.ir.columns.reduce((n,c)=>n+c.cards.length,0)}
    case 'architecture':return {groups:parsed.ir.rows.filter(r=>r.type==='group').length,services:parsed.ir.rows.filter(r=>r.type==='service').length,junctions:parsed.ir.rows.filter(r=>r.type==='junction').length,links:parsed.ir.rows.filter(r=>r.type==='archLink').length}
    case 'block':return {columns:parsed.ir.columns,blocks:parsed.ir.rows.filter(r=>r.type==='block').length,spaces:parsed.ir.rows.filter(r=>r.type==='space').length,links:parsed.ir.rows.filter(r=>r.type==='blockLink').length}
    case 'pie':return {slices:parsed.ir.chartRows.filter(r=>r.type==='slice').length}
    case 'xy':return {series:parsed.ir.chartRows.filter(r=>r.type==='bar'||r.type==='line').length,categories:parsed.ir.chartRows.find(r=>r.type==='categories')?.cells[0].split(',').length??0}
    case 'radar':return {curves:parsed.ir.chartRows.filter(r=>r.type==='curve').length,axes:parsed.ir.chartRows.find(r=>r.type==='axes')?.cells[0].split(',').length??0}
    case 'sankey':{
      const rows=parsed.ir.chartRows.filter(r=>r.type==='flow')
      return {flows:rows.length,nodes:new Set(rows.flatMap(r=>r.cells.slice(0,2))).size}
    }
    case 'quadrant':return {points:parsed.ir.chartRows.filter(r=>r.type==='point').length}
    case 'journey':return {sections:parsed.ir.sections.length,tasks:parsed.ir.sections.reduce((n,s)=>n+s.entries.length,0),actors:new Set(parsed.ir.sections.flatMap(s=>s.entries.flatMap(e=>e.details))).size}
    case 'requirement':return {requirements:parsed.ir.nodes.filter(n=>n.type!=='element').length,elements:parsed.ir.nodes.filter(n=>n.type==='element').length,relationships:parsed.ir.links.length}
    case 'c4':return {elements:parsed.ir.nodes.length,relationships:parsed.ir.links.length}
    case 'gitgraph':return {commits:parsed.ir.dataRows.filter(r=>r.type==='commit').length,branches:1+parsed.ir.dataRows.filter(r=>r.type==='branch').length,merges:parsed.ir.dataRows.filter(r=>r.type==='merge').length}
    case 'packet':return {fields:parsed.ir.dataRows.length,bits:Number(parsed.ir.dataRows.at(-1)?.cells[1]??-1)+1}
    case 'treemap':return {sections:parsed.ir.dataRows.filter(r=>r.type==='section').length,leaves:parsed.ir.dataRows.filter(r=>r.type==='leaf').length,depth:Math.max(0,...parsed.ir.dataRows.map(r=>Number(r.cells[0])+1))}
    case 'wardley':return {statements:parsed.ir.betaRows.length}
    case 'venn':return {statements:parsed.ir.betaRows.length}
    case 'ishikawa':return {statements:parsed.ir.betaRows.length}
    case 'eventmodeling':return {statements:parsed.ir.betaRows.length}
    case 'railroad':return {statements:parsed.ir.betaRows.length}
    case 'swimlane':return {statements:parsed.ir.betaRows.length}
    case 'timeline':return {sections:parsed.ir.sections.filter(s=>s.label).length,periods:parsed.ir.sections.reduce((n,s)=>n+s.entries.length,0),events:parsed.ir.sections.reduce((n,s)=>n+s.entries.reduce((a,e)=>a+e.details.length,0),0)}
  }
}
function messageOf(err:unknown):string{return String(err instanceof Error?err.message:err).slice(0,2000)}
/** Bounded, read-only inspection of explicit source. No file paths, source echo or host effects. */
export function inspectDiagram(source:string):DiagramInspection{
  const bytes=new TextEncoder().encode(source).length
  const descriptor=bytes<=MAX_SOURCE_BYTES?detectDiagram(source):undefined
  const report:DiagramInspection={version:1,kind:descriptor?.kind??'unknown',label:descriptor?.label??'Unknown diagram',bytes,lines:source.split(/\r\n|\n|\r/).length,security:'allowed',adapter:'not-checked',renderer:'not-checked',metrics:{},diagnostics:[],insights:[]}
  try{assertRenderSafe(source)}catch(err){
    report.security='blocked';report.renderer='blocked';report.diagnostics.push({stage:'security',code:'render-policy',message:'Source is oversized or blocked by the local render policy.'});return report
  }
  const parsed=readDiagram(source)
  if(!parsed.ok){
    report.adapter='source-only'
    const line=diagnosticLine(parsed.reason,source)
    report.diagnostics.push({stage:'adapter',code:'unsupported-subset',message:'Diagram is outside the supported lossless visual subset. Use Source / Preview.',...(line?{line}:{})})
  }else{report.adapter='editable-subset';report.metrics=metrics(parsed)}
  return report
}
export function analyzeDiagram(source:string):DiagramInspection{
  const report=inspectDiagram(source)
  if(report.adapter==='editable-subset'&&report.kind==='flowchart'){
    if(report.metrics.isolated)report.insights.push('Some flowchart nodes have no incident links; review whether they are intentionally standalone.')
    if(report.metrics.selfLoops)report.insights.push('Some flowchart links return to their own node; review whether this is intentional.')
  }
  if(report.adapter==='source-only')report.insights.push('The visual adapter cannot guarantee lossless edits. Keep the original source and use Source / Preview.')
  if(report.security==='blocked')report.insights.push('The local security policy prevents rendering; no renderer call was made.')
  return report
}
/** Validation is supplied by the verified local renderer; absence is never a pass. */
export async function validateDiagram(source:string,validator?:(source:string)=>Promise<void>):Promise<DiagramInspection>{
  const report=analyzeDiagram(source)
  if(report.security==='blocked'||!validator)return report
  try{await validator(source);report.renderer='valid'}
  catch(err){report.renderer='invalid';const message=messageOf(err),line=diagnosticLine(message,source);report.diagnostics.push({stage:'renderer',code:'renderer-validation',message:'Local renderer validation failed. Inspect the indicated source line in Studio.',...(line?{line}:{})})}
  return report
}
