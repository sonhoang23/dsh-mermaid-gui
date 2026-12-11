import {ensureTextSize} from './workspace'
import {splitStyle,withStyle} from './diagram-style'
import type {MermaidIR} from './ir-types'
import {PORT_IDS,defaultPorts} from './connection-ports'
import type {PortId,PortCount,PortEdit} from './connection-ports'

export type NodeDesign={ports?:PortCount;width?:number;height?:number;radius?:number;fill?:string;stroke?:string;ink?:string;fontSize?:number;strokeWidth?:number;align?:'left'|'center'|'right'}
export type GroupDesign={width?:number;height?:number;fill?:string;stroke?:string;ink?:string;radius?:number;strokeWidth?:number}
export type Waypoint={x:number;y:number}
export type EdgeDesign={waypoints?:Waypoint[];color?:string;width?:number;route?:'straight'|'orthogonal'|'curve'|'avoid';offset?:number;labelColor?:string;sourceSide?:'auto'|PortId;targetSide?:'auto'|PortId;dash?:'solid'|'dashed'|'dotted'}
export type Annotation={id:string;text:string;x:number;y:number;width:number;height:number;kind:'title'|'note'|'text'|'divider';fill:string;stroke:string;ink:string;fontSize:number}
export type DiagramDesign={nodes:Record<string,NodeDesign>;groups:Record<string,GroupDesign>;edges:Record<string,EdgeDesign>;annotations:Annotation[]}
export const emptyDesign=():DiagramDesign=>({nodes:{},groups:{},edges:{},annotations:[]})
const prefix='%% dsh-mermaid-design-v1 '
const object=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v)
const id=(v:string)=>/^[A-Za-z][A-Za-z0-9_]{0,249}$/.test(v)&&!Object.hasOwn(Object.prototype,v)
const hex=(v:unknown)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)
const range=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi
const choice=(...values:string[])=>(v:unknown)=>typeof v==='string'&&values.includes(v)
const number=(lo:number,hi:number)=>(v:unknown)=>range(v,lo,hi)
const text=(v:unknown)=>typeof v==='string'&&v.length<=2000&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v)
type Rule=(v:unknown)=>boolean
const nodeRules={ports:(v:unknown)=>v===2||v===4||v===8,width:number(60,1200),height:number(30,800),radius:number(0,60),fill:hex,stroke:hex,ink:hex,fontSize:number(8,40),strokeWidth:number(.5,8),align:choice('left','center','right')}
const groupRules={width:number(100,4000),height:number(80,4000),fill:hex,stroke:hex,ink:hex,radius:number(0,60),strokeWidth:number(.5,8)}
const edgeRules={waypoints:(v:unknown)=>Array.isArray(v)&&v.length<=12&&v.every(p=>object(p)&&Object.keys(p).length===2&&range(p.x,-1000000,1000000)&&range(p.y,-1000000,1000000)),color:hex,width:number(.5,8),route:choice('straight','orthogonal','curve','avoid'),offset:number(-2000,2000),labelColor:hex,sourceSide:choice('auto',...PORT_IDS),targetSide:choice('auto',...PORT_IDS),dash:choice('solid','dashed','dotted')}
const noteRules={id:(v:unknown)=>typeof v==='string'&&id(v),text,x:number(-1000000,1000000),y:number(-1000000,1000000),width:number(20,4000),height:number(10,4000),kind:choice('title','note','text','divider'),fill:hex,stroke:hex,ink:hex,fontSize:number(8,48)}
function checkedRecord(v:unknown,rules:Record<string,Rule>,required=false){
  if(!object(v)||Object.keys(v).some(k=>!Object.hasOwn(rules,k)||!rules[k](v[k]))||required&&Object.keys(v).length!==Object.keys(rules).length)throw Error('Invalid design properties.')
  return Object.fromEntries(Object.entries(v))
}
function checkedMap<T>(v:unknown,rules:Record<string,Rule>):Record<string,T>{
  if(!object(v)||Object.keys(v).length>500)throw Error('Invalid design object map.')
  return Object.fromEntries(Object.entries(v).map(([k,value])=>{if(!id(k))throw Error('Invalid design object ID.');return [k,checkedRecord(value,rules) as T]}))
}
export function checkedDesign(v:unknown):DiagramDesign{
  if(!object(v)||Object.keys(v).length!==4||!Array.isArray(v.annotations)||v.annotations.length>100)throw Error('Invalid diagram design.')
  const annotations=v.annotations.map(a=>checkedRecord(a,noteRules,true) as Annotation)
  if(new Set(annotations.map(a=>a.id)).size!==annotations.length)throw Error('Duplicate annotation ID.')
  return {nodes:checkedMap<NodeDesign>(v.nodes,nodeRules),groups:checkedMap<GroupDesign>(v.groups,groupRules),edges:checkedMap<EdgeDesign>(v.edges,edgeRules),annotations}
}
export function splitDesign(source:string):{body:string;design:DiagramDesign}{
  const lines=source.split(/\r?\n/),reserved=lines.filter(l=>l.trimStart().startsWith('%% dsh-mermaid-design-'))
  if(!reserved.length)return {body:source,design:emptyDesign()}
  if(reserved.length!==1||!lines[0].startsWith(prefix)||lines[0].length>85000)throw Error('Invalid or duplicate design metadata.')
  const design=checkedDesign(JSON.parse(lines[0].slice(prefix.length)))
  return {body:source.slice(lines[0].length+(source[lines[0].length]==='\r'?2:source[lines[0].length]==='\n'?1:0)),design}
}
export const diagramBody=(source:string)=>splitDesign(splitStyle(source).body).body
export const readDesign=(source:string)=>splitDesign(splitStyle(source).body).design
export const hasDesign=(d:DiagramDesign)=>!!(Object.keys(d.nodes).length||Object.keys(d.groups).length||Object.keys(d.edges).length||d.annotations.length)
export function withDesign(source:string,design:DiagramDesign):string{
  const {body,style}=splitStyle(source),clean=splitDesign(body).body,d=checkedDesign(design)
  const line=prefix+JSON.stringify(d)
  if(line.length>85000)throw Error('Design metadata exceeds 85 KB.')
  const next=withStyle(hasDesign(d)?line+(source.includes('\r\n')?'\r\n':'\n')+clean:clean,style)
  ensureTextSize(next);return next
}
/** Drop deleted object IDs; ambiguous parallel edge edits must not transfer styles. */
export function reconcileDesign(design:DiagramDesign,before:MermaidIR,after:MermaidIR):DiagramDesign{
  const retain=<T>(map:Record<string,T>,ids:Set<string>)=>Object.fromEntries(Object.entries(map).filter(([k])=>ids.has(k)))
  const signature=(e:MermaidIR['edges'][number])=>JSON.stringify([e.source,e.target,e.label??'',e.style,e.head,e.length])
  const edges:Record<string,EdgeDesign>={}
  for(const old of before.edges){
    const style=design.edges[old.id];if(!style)continue
    const matches=after.edges.filter(e=>signature(e)===signature(old))
    const previous=before.edges.filter(e=>signature(e)===signature(old))
    const endpointMatches=after.edges.filter(e=>e.source===old.source&&e.target===old.target),endpointPrevious=before.edges.filter(e=>e.source===old.source&&e.target===old.target)
    if(endpointMatches.length===1&&endpointPrevious.length===1)edges[endpointMatches[0].id]=style
    else if(matches.length===1&&previous.length===1)edges[matches[0].id]=style
    else if(matches.length===previous.length&&matches.every((e,i)=>e.id===previous[i].id)&&matches.some(e=>e.id===old.id))edges[old.id]=style
  }
  return {...design,nodes:retain(design.nodes,new Set(after.nodes.map(n=>n.id))),groups:retain(design.groups,new Set(after.subgraphs.map(g=>g.id))),edges}
}
export const nodeSize=(d:DiagramDesign,id:string)=>({width:d.nodes[id]?.width??160,height:d.nodes[id]?.height??60})
export const nodeSizes=(d:DiagramDesign)=>Object.fromEntries(Object.keys(d.nodes).map(id=>[id,nodeSize(d,id)]))
export function gridPositions(ids:readonly string[],design:DiagramDesign,columns:number,x=0,y=0,gap=30){
  if(!Number.isInteger(columns)||columns<1||columns>20||!range(x,-1000000,1000000)||!range(y,-1000000,1000000)||!range(gap,10,300))throw Error('Invalid grid settings.')
  const w=Math.max(160,...ids.map(id=>nodeSize(design,id).width)),h=Math.max(60,...ids.map(id=>nodeSize(design,id).height))
  return Object.fromEntries(ids.map((id,i)=>[id,{x:x+(i%columns)*(w+gap),y:y+Math.floor(i/columns)*(h+gap)}]))
}
export type RoutingObstacle={x:number;y:number;width:number;height:number}
type RouteResult={x:number;y:number;d:string;points:Waypoint[];blocked?:boolean}
const pointPath=(p:Waypoint[])=>'M'+p[0].x+' '+p[0].y+p.slice(1).map(q=>' L'+q.x+' '+q.y).join('')
/** Bounded orthogonal search over candidate lanes. No guarantee for mazes or
 * overlapping nodes; report unresolved routes instead of claiming avoidance. */
export function avoidRoute(a:Waypoint,b:Waypoint,obstacles:readonly RoutingObstacle[],horizontal:boolean):RouteResult{
  const margin=14
  const boxes=obstacles.map(o=>({left:o.x-margin,right:o.x+o.width+margin,top:o.y-margin,bottom:o.y+o.height+margin}))
  const clear=(p:Waypoint,q:Waypoint)=>boxes.every(r=>p.x===q.x?(p.x<=r.left||p.x>=r.right||Math.max(p.y,q.y)<=r.top||Math.min(p.y,q.y)>=r.bottom):(p.y<=r.top||p.y>=r.bottom||Math.max(p.x,q.x)<=r.left||Math.min(p.x,q.x)>=r.right))
  const length=(p:Waypoint[])=>p.slice(1).reduce((s,q,i)=>s+Math.abs(q.x-p[i].x)+Math.abs(q.y-p[i].y),0)
  const candidates:Waypoint[][]=[]
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2
  const near=[...boxes].sort((r,s)=>Math.abs((r.left+r.right)/2-mx)+Math.abs((r.top+r.bottom)/2-my)-Math.abs((s.left+s.right)/2-mx)-Math.abs((s.top+s.bottom)/2-my)).slice(0,48)
  const xs=[mx,a.x,b.x,...near.flatMap(r=>[r.left,r.right])],ys=[my,a.y,b.y,...near.flatMap(r=>[r.top,r.bottom])]
  if(boxes.length){xs.push(Math.min(...boxes.map(r=>r.left)),Math.max(...boxes.map(r=>r.right)));ys.push(Math.min(...boxes.map(r=>r.top)),Math.max(...boxes.map(r=>r.bottom)))}
  const h=Array.from(new Set(xs)).map(x=>[a,{x,y:a.y},{x,y:b.y},b])
  const v=Array.from(new Set(ys)).map(y=>[a,{x:a.x,y},{x:b.x,y},b])
  candidates.push(...(horizontal?[...h,...v]:[...v,...h]))
  let best:Waypoint[]|undefined,bestLength=Infinity
  for(const p of candidates){const l=length(p);if(l<bestLength&&p.slice(1).every((q,i)=>clear(p[i],q))){best=p;bestLength=l}}
  const p=best??(horizontal?h[0]:v[0])
  return {x:(p[1].x+p[2].x)/2,y:(p[1].y+p[2].y)/2,d:pointPath(p),points:p,blocked:!best}
}
export function connectorPath(ax:number,ay:number,bx:number,by:number,horizontal:boolean,route:EdgeDesign['route']='curve',offset=0,waypoints:readonly Waypoint[]=[],obstacles:readonly RoutingObstacle[]=[]):RouteResult{
  const a={x:ax,y:ay},b={x:bx,y:by}
  if(waypoints.length){
    const points=[a,...waypoints,b]
    const expanded=[a]
    let d='M'+ax+' '+ay
    for(let i=1;i<points.length;i++){const p=points[i],q=points[i-1];d+=horizontal?' H'+p.x+' V'+p.y:' V'+p.y+' H'+p.x;expanded.push(horizontal?{x:p.x,y:q.y}:{x:q.x,y:p.y},p)}
    const middle=waypoints[Math.floor(waypoints.length/2)]
    return {x:middle.x,y:middle.y,d,points:expanded}
  }
  if(route==='avoid')return avoidRoute(a,b,obstacles,horizontal)
  const mx=(ax+bx)/2+(horizontal?offset:0),my=(ay+by)/2+(horizontal?0:offset)
  const controls=horizontal?[a,{x:mx,y:ay},{x:mx,y:by},b]:[a,{x:ax,y:my},{x:bx,y:my},b]
  return {x:mx,y:my,points:route==='straight'?[a,b]:controls,d:route==='straight'?`M${ax} ${ay} L${bx} ${by}`:route==='orthogonal'?(horizontal?`M${ax} ${ay} H${mx} V${by} H${bx}`:`M${ax} ${ay} V${my} H${bx} V${by}`):`M${ax} ${ay} C${horizontal?mx:ax} ${horizontal?ay:my} ${horizontal?mx:bx} ${horizontal?by:my} ${bx} ${by}`}
}

export type ConnectorSide='top'|'right'|'bottom'|'left'
export function connectorSides(direction:MermaidIR['direction'],edge?:EdgeDesign):{source:PortId;target:PortId}{
  const [a,b]=defaultPorts(direction)
  return {source:edge?.sourceSide&&edge.sourceSide!=='auto'?edge.sourceSide:a,target:edge?.targetSide&&edge.targetSide!=='auto'?edge.targetSide:b}
}
/** Map design through the exact validated writer order, never guess by an
 * endpoint string when parallel edges exist. Explicit reconnect carries style. */
export function designAfterGraphWrite(design:DiagramDesign,before:MermaidIR,draft:MermaidIR,parsed:MermaidIR,edit?:PortEdit):DiagramDesign{
  const result=reconcileDesign(design,before,draft)
  if(draft.edges.length!==parsed.edges.length||draft.edges.some((e,i)=>e.source!==parsed.edges[i].source||e.target!==parsed.edges[i].target||e.label!==parsed.edges[i].label||e.head!==parsed.edges[i].head||e.style!==parsed.edges[i].style||e.length!==parsed.edges[i].length))throw Error('Connection order changed during source validation.')
  const edges:Record<string,EdgeDesign>={}
  for(let i=0;i<draft.edges.length;i++){
    const e=draft.edges[i],old=before.edges.find(x=>x.id===e.id)
    const unique=draft.edges.filter(x=>x.id===e.id).length===1
    const existing=unique&&old&&(old.source===e.source&&old.target===e.target||edit?.index===i)?design.edges[old.id]:undefined
    const value=existing??result.edges[e.id]
    if(edit?.index===i)edges[parsed.edges[i].id]={...value,sourceSide:edit.source,targetSide:edit.target}
    else if(value)edges[parsed.edges[i].id]=value
  }
  return {...result,edges}
}
export function connectorAnchor(rect:{x:number;y:number;width:number;height:number},side:ConnectorSide){
  return {x:rect.x+(side==='left'?0:side==='right'?rect.width:rect.width/2),y:rect.y+(side==='top'?0:side==='bottom'?rect.height:rect.height/2)}
}

/** Snap one moved rectangle to nearby edges/centres. Opt-in and deterministic. */
export function alignedPosition(moved:{id:string;x:number;y:number;width:number;height:number},others:readonly {id:string;x:number;y:number;width:number;height:number}[],threshold=8){
  let dx=threshold+1,dy=threshold+1,gx:number|undefined,gy:number|undefined
  for(const other of others){
    if(other.id===moved.id)continue
    for(const x of [moved.x,moved.x+moved.width/2,moved.x+moved.width])for(const target of [other.x,other.x+other.width/2,other.x+other.width])if(Math.abs(target-x)<Math.abs(dx)){dx=target-x;gx=target}
    for(const y of [moved.y,moved.y+moved.height/2,moved.y+moved.height])for(const target of [other.y,other.y+other.height/2,other.y+other.height])if(Math.abs(target-y)<Math.abs(dy)){dy=target-y;gy=target}
  }
  return {x:moved.x+(Math.abs(dx)<=threshold?dx:0),y:moved.y+(Math.abs(dy)<=threshold?dy:0),guideX:Math.abs(dx)<=threshold?gx:undefined,guideY:Math.abs(dy)<=threshold?gy:undefined}
}
