import {emptyDesign,withDesign} from './diagram-design'
import {withStyle,PRESETS} from './diagram-style'
import {writeEmbeddedLayout} from './layout-codec'
import {readDiagram} from './diagram-registry'
import type {Positions} from './ir-types'
/** Original generic example inspired by the reference's visible structure,
 * not a transcription of the obscured notes or an operational Ads AI system. */
export function workflowDesignTemplate():string{
  const body='flowchart LR\n  subgraph Ads["Ads channels"]\n    Meta[Meta]\n    Search[Search ads]\n    Video[Video ads]\n  end\n  subgraph Chat["Livechat channels"]\n    Page[Page]\n    Email[Email]\n    Website[Website]\n    Call[Call center]\n  end\n  subgraph Data["Customer data"]\n    Analytics[Analytics]\n    CRM[CRM]\n  end\n  Pull{Collect data}\n  DB[(Database)]\n  Review{Analyze results}\n  Continue[Continue campaign]\n  Pause[Pause and review]\n  Notice[Notification]\n  Meta --> Pull\n  Search --> Pull\n  Video --> Pull\n  Page --> Pull\n  Email --> Pull\n  Website --> Pull\n  Call --> Pull\n  Analytics --> DB\n  CRM --> DB\n  Pull --> DB\n  DB --> Review\n  Review -->|Yes| Continue\n  Review -->|No| Pause\n  Pause --> Notice\n  Continue -.-> Review\n'
  const parsed=readDiagram(body)
  if(!parsed.ok||parsed.kind!=='flowchart')throw Error('Invalid reference template.')
  const design=emptyDesign()
  const positions:Positions={Meta:{x:0,y:90},Search:{x:0,y:165},Video:{x:0,y:240},Page:{x:190,y:90},Email:{x:335,y:90},Website:{x:190,y:165},Call:{x:335,y:165},Analytics:{x:540,y:90},CRM:{x:540,y:165},Pull:{x:270,y:350},DB:{x:540,y:350},Review:{x:540,y:530},Continue:{x:800,y:480},Pause:{x:800,y:600},Notice:{x:1040,y:600}}
  for(const node of parsed.ir.nodes)design.nodes[node.id]={width:['Pull','DB','Review','Continue','Pause','Notice'].includes(node.id)?180:120,height:55,radius:4,fontSize:14,fill:['Pull','Review'].includes(node.id)?'#fde8e8':node.id==='DB'?'#dcfce7':'#eef3fa',stroke:'#6886ab',ink:'#26384d'}
  for(const group of parsed.ir.subgraphs)design.groups[group.id]={fill:'#f0f4fa',stroke:'#6886ab',radius:4,strokeWidth:1}
  for(const edge of parsed.ir.edges)design.edges[edge.id]={route:'orthogonal',color:'#6886ab',width:1.5}
  design.annotations=[{id:'Title',kind:'title',text:'Workflow design example',x:-24,y:-70,width:1260,height:60,fill:'#fce4e4',stroke:'#b87b7b',ink:'#26384d',fontSize:25},{id:'Guide',kind:'note',text:'Example only. Collect and clean data. Review results before changing campaigns. Verify changes and notify the responsible person.',x:760,y:30,width:450,height:220,fill:'#fff7d9',stroke:'#d8c78b',ink:'#655a38',fontSize:16}]
  return writeEmbeddedLayout(withDesign(withStyle(body,PRESETS.Nordic),design),{direction:'LR',positions})
}
