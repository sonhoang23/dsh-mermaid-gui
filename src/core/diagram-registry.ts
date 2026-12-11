import {diagramBody} from './diagram-design'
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

import {readStory,writeStory} from './safe-story'
import type {StoryIR} from './safe-story'

import {readDataDiagram,writeDataDiagram} from './safe-data-diagram'
import type {DataIR} from './safe-data-diagram'

import {readSystem,writeSystem} from './safe-system'
import type {SystemIR} from './safe-system'

import {readBeta,writeBeta} from './safe-beta'
import type {BetaIR} from './safe-beta'

export type DiagramKind='flowchart'|'sequence'|'class'|'er'|'state'|'mindmap'|'gantt'|'kanban'|'architecture'|'block'|'pie'|'xy'|'radar'|'sankey'|'quadrant'|'journey'|'timeline'|'gitgraph'|'requirement'|'c4'|'packet'|'treemap'|'wardley'|'venn'|'ishikawa'|'eventmodeling'|'railroad'|'swimlane'|'unknown'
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
  {kind:'quadrant',label:'Quadrant',header:/^quadrantChart(?:\s|$)/,visual:true,template:{id:'quadrant-basic',label:'Priority matrix',source:"quadrantChart\n  title Priorities\n  x-axis Low effort --> High effort\n  y-axis Low impact --> High impact\n  quadrant-1 Strategic\n  TaskA: [0.2, 0.8]\n"}},
  {kind:'journey',label:'Journey',header:/^journey(?:\s|$)/,visual:true,template:{id:'journey-basic',label:'User onboarding',source:"journey\n  title Onboarding\n  section Start\n    Register : 4 : User\n    Confirm : 3 : User, Team\n"}},
  {kind:'timeline',label:'Timeline',header:/^timeline(?:\s|$)/,visual:true,template:{id:'timeline-basic',label:'Project history',source:"timeline\n  title Project history\n  section Planning\n    2026 : Research : Design\n    2027 : Release\n"}},
  {kind:'gitgraph',label:'Git graph',header:/^gitGraph(?:\s|:|$)/,visual:true,template:{id:'gitgraph-basic',label:'Branch history',source:"gitGraph\n  commit id: \"Initial\"\n  branch feature\n  commit id: \"Feature\"\n  checkout main\n  merge feature\n"}},
  {kind:'requirement',label:'Requirement',header:/^requirementDiagram(?:\s|$)/,visual:true,template:{id:'requirement-basic',label:'System requirement',source:"requirementDiagram\n  requirement access {\n    id: 1\n    text: Users authenticate\n    risk: medium\n    verifymethod: test\n  }\n  element service {\n    type: service\n  }\n  service - satisfies -> access\n"}},
  {kind:'c4',label:'C4',header:/^C4(?:Context|Container|Component|Dynamic|Deployment)(?:\s|$)/,visual:true,template:{id:'c4-basic',label:'Service context',source:"C4Context\n  title Service context\n  Person(user, \"User\")\n  System(app, \"Application\", \"Handles requests\")\n  Rel(user, app, \"Uses\")\n"}},
  {kind:'packet',label:'Packet',header:/^packet(?:-beta)?(?:\s|$)/,visual:true,template:{id:'packet-basic',label:'Packet fields',source:"packet-beta\n  0-7: \"Header\"\n  8-15: \"Payload\"\n"}},
  {kind:'treemap',label:'Treemap',header:/^treemap(?:-beta)?(?:\s|$)/,visual:true,template:{id:'treemap-basic',label:'Project allocation',source:"treemap-beta\n\"Project\"\n  \"Design\": 20\n  \"Build\": 50\n"}},
  {kind:'wardley',label:'Wardley map',header:/^wardley-beta(?:\s|$)/,visual:true,template:{id:'wardley-basic',label:'Service map',source:"wardley-beta\n  anchor Customer [0.9, 0.8]\n  component Service [0.5, 0.6]\n  Customer -> Service\n"}},
  {kind:'venn',label:'Venn',header:/^venn-beta(?:\s|$)/,visual:true,template:{id:'venn-basic',label:'Team overlap',source:"venn-beta\n  set Frontend[\"UI\"]:20\n  set Backend[\"API\"]:12\n  union Frontend,Backend[\"Shared\"]:3\n"}},
  {kind:'ishikawa',label:'Ishikawa',header:/^ishikawa-beta(?:\s|$)/,visual:true,template:{id:'ishikawa-basic',label:'Cause analysis',source:"ishikawa-beta\n  Delivery delay\n  Process\n    Missing checks\n  Equipment\n    Slow tools\n"}},
  {kind:'eventmodeling',label:'Event modeling',header:/^eventmodeling(?:-beta)?(?:\s|$)/,visual:true,template:{id:'eventmodeling-basic',label:'Order events',source:"eventmodeling\n  tf 01 ui OrderUI\n  tf 02 cmd SubmitOrder\n  tf 03 evt OrderSubmitted\n"}},
  {kind:'railroad',label:'Railroad',header:/^railroad(?:-ebnf|-abnf|-peg)?-beta(?:\s|$)/,visual:true,template:{id:'railroad-basic',label:'Status grammar',source:"railroad-ebnf-beta\n  status = \"open\" | \"closed\" ;\n"}},
  {kind:'swimlane',label:'Swimlane',header:/^swimlane-beta(?:\s|$)/,visual:true,template:{id:'swimlane-basic',label:'Order handoff',source:"swimlane-beta LR\n  subgraph Sales\n    Quote[\"Prepare quote\"]\n  end\n  subgraph Finance\n    Review[\"Review quote\"]\n  end\n  Quote --> Review\n"}}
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
  |{ok:true;kind:'journey';label:string;ir:StoryIR<'journey'>}
  |{ok:true;kind:'timeline';label:string;ir:StoryIR<'timeline'>}
  |{ok:true;kind:'gitgraph';label:string;ir:DataIR<'gitgraph'>}
  |{ok:true;kind:'packet';label:string;ir:DataIR<'packet'>}
  |{ok:true;kind:'treemap';label:string;ir:DataIR<'treemap'>}
  |{ok:true;kind:'requirement';label:string;ir:SystemIR<'requirement'>}
  |{ok:true;kind:'c4';label:string;ir:SystemIR<'c4'>}
  |{ok:true;kind:'wardley';label:string;ir:BetaIR<'wardley'>}
  |{ok:true;kind:'venn';label:string;ir:BetaIR<'venn'>}
  |{ok:true;kind:'ishikawa';label:string;ir:BetaIR<'ishikawa'>}
  |{ok:true;kind:'eventmodeling';label:string;ir:BetaIR<'eventmodeling'>}
  |{ok:true;kind:'railroad';label:string;ir:BetaIR<'railroad'>}
  |{ok:true;kind:'swimlane';label:string;ir:BetaIR<'swimlane'>}
  |{ok:false;kind:DiagramKind;label:string;reason:string}
export function readDiagram(source:string):DiagramResult{
  try{source=diagramBody(source)}catch{return {ok:false,kind:'unknown',label:'Unknown diagram',reason:'Invalid diagram style or design metadata. Resolve it in Source.'}}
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
  if(descriptor?.kind==='journey')return {...readStory(source,'journey'),kind:'journey',label:descriptor.label}
  if(descriptor?.kind==='timeline')return {...readStory(source,'timeline'),kind:'timeline',label:descriptor.label}
  if(descriptor?.kind==='gitgraph')return {...readDataDiagram(source,'gitgraph'),kind:'gitgraph',label:descriptor.label}
  if(descriptor?.kind==='packet')return {...readDataDiagram(source,'packet'),kind:'packet',label:descriptor.label}
  if(descriptor?.kind==='treemap')return {...readDataDiagram(source,'treemap'),kind:'treemap',label:descriptor.label}
  if(descriptor?.kind==='requirement')return {...readSystem(source,'requirement'),kind:'requirement',label:descriptor.label}
  if(descriptor?.kind==='c4')return {...readSystem(source,'c4'),kind:'c4',label:descriptor.label}
  if(descriptor?.kind==='wardley')return {...readBeta(source,'wardley'),kind:'wardley',label:descriptor.label}
  if(descriptor?.kind==='venn')return {...readBeta(source,'venn'),kind:'venn',label:descriptor.label}
  if(descriptor?.kind==='ishikawa')return {...readBeta(source,'ishikawa'),kind:'ishikawa',label:descriptor.label}
  if(descriptor?.kind==='eventmodeling')return {...readBeta(source,'eventmodeling'),kind:'eventmodeling',label:descriptor.label}
  if(descriptor?.kind==='railroad')return {...readBeta(source,'railroad'),kind:'railroad',label:descriptor.label}
  if(descriptor?.kind==='swimlane')return {...readBeta(source,'swimlane'),kind:'swimlane',label:descriptor.label}
  return {ok:false,kind:descriptor?.kind??'unknown',label:descriptor?.label??'Unknown diagram',reason:descriptor?descriptor.label+' visual editing is not implemented yet. Original source is preserved. Use Source / Preview.':'Diagram kind is not recognized. Original source is preserved. Use Source / Preview.'}
}
export type DiagramIR=MermaidIR|SequenceIR|RecordIR|StateIR|MindmapIR|PlanningIR|LayoutIR|ChartIR|StoryIR|DataIR|SystemIR|BetaIR
export function writeDiagram(kind:DiagramKind,ir:DiagramIR):string{
  if(kind==='flowchart'&&'direction' in ir)return writeEditableFlow(ir)
  if(kind==='sequence'&&'participants' in ir)return writeSequence(ir)
  if((kind==='class'||kind==='er')&&'entities' in ir&&ir.kind===kind)return writeRecord(ir)
  if(kind==='state'&&'root' in ir&&ir.kind==='state')return writeState(ir)
  if(kind==='mindmap'&&'tree' in ir&&ir.kind==='mindmap')return writeMindmap(ir)
  if(kind==='gantt'&&'sections' in ir&&ir.kind==='gantt')return writeGantt(ir)
  if(kind==='kanban'&&'columns' in ir&&ir.kind==='kanban')return writeKanban(ir)
  if((kind==='architecture'||kind==='block')&&'rows' in ir&&ir.kind===kind)return writeLayout(ir)
  if('chartRows' in ir&&ir.kind===kind)return writeChart(ir)
  if((kind==='journey'||kind==='timeline')&&'sections' in ir&&ir.kind===kind)return writeStory(ir)
  if('dataRows' in ir&&ir.kind===kind)return writeDataDiagram(ir)
  if((kind==='requirement'||kind==='c4')&&'nodes' in ir&&'kind' in ir&&ir.kind===kind)return writeSystem(ir)
  if('betaRows' in ir&&ir.kind===kind)return writeBeta(ir)
  throw Error('Visual adapter or model does not match this diagram kind.')
}
