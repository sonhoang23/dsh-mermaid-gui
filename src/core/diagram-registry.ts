import { readEditableFlow,writeEditableFlow } from './safe-flowchart'
import type { MermaidIR } from './ir-types'
import { readSequence,writeSequence } from './safe-sequence'
import type { SequenceIR } from './safe-sequence'
import { readRecord,writeRecord } from './safe-record-diagram'
import type { RecordIR } from './safe-record-diagram'
import {readState,writeState} from './safe-state'
import type {StateIR} from './safe-state'
import {readMindmap,writeMindmap} from './safe-mindmap'
import type {MindmapIR} from './safe-mindmap'
import {readGantt,writeGantt,readKanban,writeKanban} from './safe-planning'
import type {PlanningIR,GanttIR,KanbanIR} from './safe-planning'

import {readArchitecture,readBlock,writeLayout} from './safe-layout-diagram'
import type {LayoutIR,ArchitectureIR,BlockIR} from './safe-layout-diagram'

import {readChart,writeChart} from './safe-chart'
import type {ChartIR} from './safe-chart'

export type DiagramKind='flowchart'|'sequence'|'class'|'er'|'state'|'mindmap'|'gantt'|'kanban'|'architecture'|'block'|'pie'|'xy'|'radar'|'sankey'|'quadrant'|'unknown'
export interface DiagramTemplate {id:string;label:string;source:string}
export interface DiagramDescriptor {
  kind:Exclude<DiagramKind,'unknown'>;label:string;header:RegExp;visual:boolean;template?:DiagramTemplate
}
export const DIAGRAMS:readonly DiagramDescriptor[]=[
  {kind:'flowchart',label:'Flowchart',header:/^(?:flowchart|graph)(?:\s|$)/,visual:true,template:{id:'flowchart-basic',label:'Basic flowchart',source:'flowchart TD\n  A[Start] --> B{Valid?}\n  B --> C[Finish]\n'}},
  {kind:'sequence',label:'Sequence',header:/^sequenceDiagram(?:\s|$)/,visual:true,template:{id:'sequence-basic',label:'Request and response',source:'sequenceDiagram\n  participant Client\n  participant Server\n  Client->>Server: Request\n  Server-->>Client: Response\n'}},
  {kind:'class',label:'Class',header:/^classDiagram(?:-v2)?(?:\s|$)/,visual:true,template:{id:'class-basic',label:'Class relationship',source:'classDiagram\n  class User\n  class Order\n  User --> Order\n'}},
  {kind:'er',label:'Entity relationship',header:/^erDiagram(?:\s|$)/,visual:true,template:{id:'er-basic',label:'Customer and order',source:'erDiagram\n  CUSTOMER {\n    int id PK\n  }\n  ORDER {\n    int id PK\n  }\n  CUSTOMER ||--o{ ORDER : places\n'}},
  {kind:'state',label:'State',header:/^stateDiagram(?:-v2)?(?:\s|$)/,visual:true,template:{id:'state-basic',label:'State transition',source:'stateDiagram-v2\n  state Idle\n  state Active\n  [*] --> Idle\n  Idle --> Active\n  Active --> [*]\n'}},
  {kind:'mindmap',label:'Mindmap',header:/^mindmap(?:\s|$)/,visual:true,template:{id:'mindmap-basic',label:'Idea map',source:'mindmap\n  root((Idea))\n    Context\n    Actions\n'}},
  {kind:'gantt',label:'Gantt',header:/^gantt(?:\s|$)/,visual:true,template:{id:'gantt-basic',label:'Project schedule',source:'gantt\n  title Project plan\n  dateFormat YYYY-MM-DD\n  section Planning\n    Research :t1, 2026-01-01, 3d\n    Design :t2, after t1, 2d\n'}},
  {kind:'kanban',label:'Kanban',header:/^kanban(?:\s|$)/,visual:true,template:{id:'kanban-basic',label:'Task board',source:'kanban\n  Todo[To do]\n    Task1[Plan work]\n  Doing[In progress]\n    Task2[Build feature]\n'}},
  {kind:'architecture',label:'Architecture',header:/^architecture-beta(?:\s|$)/,visual:true,template:{id:'architecture-basic',label:'Service architecture',source:'architecture-beta\n  group api(cloud)[API]\n  service app(server)[App] in api\n  service db(database)[Database] in api\n  app:R --> L:db\n'}},
  {kind:'block',label:'Block',header:/^block(?:-beta)?(?:\s|$)/,visual:true,template:{id:'block-basic',label:'Block grid',source:'block-beta\n  columns 2\n  A["Input"]\n  B["Output"]\n  A --> B\n'}},
  {kind:'pie',label:'Pie',header:/^pie(?:\s|$)/,visual:true,template:{id:'pie-basic',label:'Work distribution',source:"pie showData title Work\n  \"Focus\" : 40\n  \"Meetings\" : 20\n"}},
  {kind:'xy',label:'XY chart',header:/^xychart(?:-beta)?(?:\s|$)/,visual:true,template:{id:'xy-basic',label:'Revenue chart',source:"xychart-beta\n  title \"Revenue\"\n  x-axis [Q1, Q2, Q3]\n  y-axis \"Sales\" 0 --> 100\n  bar [30, 50, 70]\n"}},
  {kind:'radar',label:'Radar',header:/^radar-beta(?:\s|$)/,visual:true,template:{id:'radar-basic',label:'Team score',source:"radar-beta\n  axis Speed, Cost, Quality\n  curve TeamA{3, 4, 5}\n  max 5\n"}},
  {kind:'sankey',label:'Sankey',header:/^sankey(?:-beta)?(?:\s|$)/,visual:true,template:{id:'sankey-basic',label:'Resource flow',source:"sankey-beta\n\nInput,Process,10\nProcess,Output,8\n"}},
  {kind:'quadrant',label:'Quadrant',header:/^quadrantChart(?:\s|$)/,visual:true,template:{id:'quadrant-basic',label:'Priority matrix',source:"quadrantChart\n  title Priorities\n  x-axis Low effort --> High effort\n  y-axis Low impact --> High impact\n  quadrant-1 Strategic\n  TaskA: [0.2, 0.8]\n"}}
]
export const DEFAULT_TEMPLATE=DIAGRAMS[0].template!
/** Header detection is descriptive only; the local renderer and adapter remain authoritative. */
export function detectDiagram(source:string):DiagramDescriptor|undefined{
  const header=source.split(/\r?\n/).map(line=>line.trim()).find(line=>line&&!line.startsWith('%%'))
  return header?DIAGRAMS.find(d=>d.header.test(header)):undefined
}
export type DiagramResult=
  |{ok:true;kind:'flowchart';label:string;ir:MermaidIR}
  |{ok:true;kind:'sequence';label:string;ir:SequenceIR}
  |{ok:true;kind:'class'|'er';label:string;ir:RecordIR}
  |{ok:true;kind:'state';label:string;ir:StateIR}
  |{ok:true;kind:'mindmap';label:string;ir:MindmapIR}
  |{ok:true;kind:'gantt';label:string;ir:GanttIR}
  |{ok:true;kind:'kanban';label:string;ir:KanbanIR}
  |{ok:true;kind:'architecture';label:string;ir:ArchitectureIR}
  |{ok:true;kind:'block';label:string;ir:BlockIR}
  |{ok:true;kind:'pie';label:string;ir:ChartIR<'pie'>}
  |{ok:true;kind:'xy';label:string;ir:ChartIR<'xy'>}
  |{ok:true;kind:'radar';label:string;ir:ChartIR<'radar'>}
  |{ok:true;kind:'sankey';label:string;ir:ChartIR<'sankey'>}
  |{ok:true;kind:'quadrant';label:string;ir:ChartIR<'quadrant'>}
  |{ok:false;kind:DiagramKind;label:string;reason:string}
export function readDiagram(source:string):DiagramResult{
  const descriptor=detectDiagram(source)
  if(descriptor?.kind==='flowchart'){
    const result=readEditableFlow(source)
    return {...result,kind:'flowchart',label:descriptor.label}
  }
  if(descriptor?.kind==='sequence')return {...readSequence(source),kind:'sequence',label:descriptor.label}
  if(descriptor?.kind==='class'||descriptor?.kind==='er')return {...readRecord(source,descriptor.kind),kind:descriptor.kind,label:descriptor.label}
  if(descriptor?.kind==='state')return {...readState(source),kind:'state',label:descriptor.label}
  if(descriptor?.kind==='mindmap')return {...readMindmap(source),kind:'mindmap',label:descriptor.label}
  if(descriptor?.kind==='gantt')return {...readGantt(source),kind:'gantt',label:descriptor.label}
  if(descriptor?.kind==='kanban')return {...readKanban(source),kind:'kanban',label:descriptor.label}
  if(descriptor?.kind==='architecture')return {...readArchitecture(source),kind:'architecture',label:descriptor.label}
  if(descriptor?.kind==='block')return {...readBlock(source),kind:'block',label:descriptor.label}
  if(descriptor?.kind==='pie')return {...readChart(source,'pie'),kind:'pie',label:descriptor.label}
  if(descriptor?.kind==='xy')return {...readChart(source,'xy'),kind:'xy',label:descriptor.label}
  if(descriptor?.kind==='radar')return {...readChart(source,'radar'),kind:'radar',label:descriptor.label}
  if(descriptor?.kind==='sankey')return {...readChart(source,'sankey'),kind:'sankey',label:descriptor.label}
  if(descriptor?.kind==='quadrant')return {...readChart(source,'quadrant'),kind:'quadrant',label:descriptor.label}
  return {ok:false,kind:descriptor?.kind??'unknown',label:descriptor?.label??'Unknown diagram',reason:descriptor?descriptor.label+' visual editing is not implemented yet. Original source is preserved. Use Source / Preview.':'Diagram kind is not recognized. Original source is preserved. Use Source / Preview.'}
}
export type DiagramIR=MermaidIR|SequenceIR|RecordIR|StateIR|MindmapIR|PlanningIR|LayoutIR|ChartIR
export function writeDiagram(kind:DiagramKind,ir:DiagramIR):string{
  if(kind==='flowchart'&&'nodes' in ir)return writeEditableFlow(ir)
  if(kind==='sequence'&&'participants' in ir)return writeSequence(ir)
  if((kind==='class'||kind==='er')&&'entities' in ir&&ir.kind===kind)return writeRecord(ir)
  if(kind==='state'&&'root' in ir&&ir.kind==='state')return writeState(ir)
  if(kind==='mindmap'&&'tree' in ir&&ir.kind==='mindmap')return writeMindmap(ir)
  if(kind==='gantt'&&'sections' in ir&&ir.kind==='gantt')return writeGantt(ir)
  if(kind==='kanban'&&'columns' in ir&&ir.kind==='kanban')return writeKanban(ir)
  if((kind==='architecture'||kind==='block')&&'rows' in ir&&ir.kind===kind)return writeLayout(ir)
  if('chartRows' in ir&&ir.kind===kind)return writeChart(ir)
  throw Error('Visual adapter or model does not match this diagram kind.')
}
