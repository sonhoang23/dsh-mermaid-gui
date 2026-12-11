import { useEffect, useMemo, useRef, useState } from 'react'
import type { MutableRefObject, CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type {Command} from './command-palette'
import { PanelResize } from './panel-resize'
import {useStudioPreference} from './studio-settings-store'
import { ReactFlow, Background, Controls, MiniMap, ViewportPortal, MarkerType, applyNodeChanges, Handle, Position, ConnectionMode, useUpdateNodeInternals } from '@xyflow/react'
import type { Node, Edge, NodeProps, Connection, ReactFlowInstance } from '@xyflow/react'
import {SHAPE_POLYGONS,portPoint,portSide,visiblePorts,isPort,portEdit} from '../core/connection-ports'
import type {PortId,PortEdit} from '../core/connection-ports'
import type { MermaidIR, IRNode, Direction, EdgeStyle } from '../core/ir-types'
import {canvasAppearance,splitStyle} from '../core/diagram-style'
import {DesignPanel} from './design-panel'
import {readDesign,nodeSize,nodeSizes,emptyDesign,connectorPath,connectorSides,alignedPosition} from '../core/diagram-design'
import type {DiagramDesign,NodeDesign,EdgeDesign,Waypoint,RoutingObstacle} from '../core/diagram-design'
import { BaseEdge, EdgeLabelRenderer, NodeResizer, useReactFlow } from '@xyflow/react'
import type {EdgeProps} from '@xyflow/react'
import { computeLayout } from '../core/dagre'
import { EDITABLE_SHAPES, nextNodeId, safeLabel, safeColor, safeId, setEdgeKind } from '../core/safe-flowchart'
import { reconcilePositions, recordLayout, stepLayout } from '../core/layout-memory'
import { exportLayout, importLayout, LAYOUT_LIMIT } from '../core/layout-codec'
import type { LayoutMemory, LayoutHistory, NodePlacement } from '../core/layout-memory'
import { Palette, SHAPE_NAMES, SHAPE_MIME, isPaletteShape, shapeLabel } from './palette'
import {quickAdd,quickConnect,changeEndpoints} from '../core/quick-graph'
import type {AddMode} from '../core/quick-graph'
import { findNodes, canvasCommand } from '../core/canvas-commands'
import { copyFragment, pasteFragment, deleteNodes, arrangeNodes } from '../core/graph-actions'
import {GroupTree} from './group-tree'
import { createSubgraph, moveNodesToGroup, dissolveSubgraph, groupPath, descendantNodeIds, reparentSubgraph,groupDropTarget,hiddenByGroups } from '../core/subgraph-actions'
import { groupFrames, translateMembers } from '../core/group-frames'
import type {GroupFrame} from '../core/group-frames'
import type { GraphFragment, Arrangement } from '../core/graph-actions'
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react'

type VisualNode = Node<{ label: string; shape: IRNode['shape']; direction: Direction; color?:string; borderColor?:string; group?:string;design?:NodeDesign;usedPorts?:PortId[];portEnabled?:boolean;resize?:(width:number,height:number,x:number,y:number)=>void }, 'mermaidNode'>
const polygon=SHAPE_POLYGONS
function MermaidNode({ id,data, selected,isConnectable }: NodeProps<VisualNode>) {
  const update=useUpdateNodeInternals()
  const ports=visiblePorts(data.design?.ports??4,data.direction,data.usedPorts)
  const portsKey=ports.join(',')
  useEffect(()=>{update(id)},[id,data.direction,data.shape,data.design?.width,data.design?.height,data.design?.radius,portsKey,update])
  const points=polygon[data.shape]
  const vector=Boolean(points)||data.shape==='cylinder'||data.shape==='circle'||data.shape==='subroutine'
  return <div title={data.group?data.group+' / '+data.label:data.label} className={'mg-node mg-shape-' + data.shape + (vector?' mg-vector':'')+(selected ? ' mg-selected' : '')}
    style={{width:data.design?.width,height:data.design?.height,color:data.design?.ink,borderRadius:vector?undefined:data.design?.radius,borderWidth:vector?undefined:data.design?.strokeWidth,...(vector?{}:{backgroundColor:data.design?.fill??data.color,borderColor:data.design?.stroke??data.borderColor})}}>
    {data.resize&&<NodeResizer isVisible={selected} minWidth={60} minHeight={30} maxWidth={1200} maxHeight={800} onResizeEnd={(_,p)=>data.resize?.(p.width,p.height,p.x,p.y)}/>}
    {vector && <svg className="mg-shape-svg" viewBox="0 0 160 60" aria-hidden="true" preserveAspectRatio="none" style={{fill:data.design?.fill??data.color,stroke:data.design?.stroke??data.borderColor,strokeWidth:data.design?.strokeWidth}}>
      {points?<polygon points={points}/>:data.shape==='circle'?<circle cx="80" cy="30" r="28"/>:data.shape==='cylinder'?<><path d="M1 10 Q80 -7 159 10 V50 Q80 67 1 50 Z"/><path d="M1 10 Q80 27 159 10" fill="none"/></>:<><rect x="1" y="1" width="158" height="58" rx="4"/><path d="M14 1V59M146 1V59" fill="none"/></>}
    </svg>}
    <div className="mg-node-label" style={{fontSize:data.design?.fontSize,textAlign:data.design?.align,width:data.design?.align?'100%':undefined,maxWidth:data.design?.width?data.design.width*.8:undefined}}>{data.label}</div>{data.group&&<span className="mg-node-group" title={data.group}>{data.group}</span>}
    {ports.map(port=>{const side=portSide(port),point=portPoint(data.shape,port,data.design?.width??160,data.design?.height??60,data.design?.radius),position={top:Position.Top,right:Position.Right,bottom:Position.Bottom,left:Position.Left}[side];return <Handle key={port} id={port} type="source" position={position} className="mg-connection-port" data-port={port} aria-label={data.label+' '+port+' connection port'} isConnectable={isConnectable&&data.portEnabled!==false} style={{left:point.x,top:point.y,right:'auto',bottom:'auto'}}/>})}
  </div>
}
const nodeTypes = { mermaidNode: MermaidNode }
function DesignEdge(p:EdgeProps){
  const d=(p.data?.design??{}) as EdgeDesign
  const onRoute=p.data?.onRoute as ((points:Waypoint[])=>void)|undefined
  const flow=useReactFlow()
  const [drag,setDrag]=useState<{index:number;points:Waypoint[]}>()
  const latest=useRef<Waypoint[]>([])
  const horizontal=Boolean(p.data?.horizontal)
  const points=drag?.points??d.waypoints??[]
  const r=connectorPath(p.sourceX,p.sourceY,p.targetX,p.targetY,horizontal,d.route,d.offset,points,(p.data?.obstacles??[]) as RoutingObstacle[])
  const controls=points.length?points:[{x:r.x,y:r.y}]
  return <><BaseEdge path={r.d} markerEnd={p.markerEnd} style={p.style} interactionWidth={p.interactionWidth}/>{p.label&&<EdgeLabelRenderer><span className="mg-design-edge-label" style={{transform:'translate(-50%, -50%) translate('+r.x+'px,'+(r.y-12)+'px)',color:d.labelColor??'#334155'}}>{p.label}</span></EdgeLabelRenderer>}
    {r.blocked&&<EdgeLabelRenderer><span className="mg-design-edge-label" title="Automatic route unresolved; adjust ports or waypoints" style={{transform:'translate(-50%, -50%) translate('+r.x+'px,'+(r.y+12)+'px)'}}>Route needs adjustment</span></EdgeLabelRenderer>}
    {p.selected&&onRoute&&<EdgeLabelRenderer>{controls.map((point,i)=><button key={i} type="button" className="mg-route-handle nodrag nopan" aria-label={'Drag connector point '+(i+1)} title="Drag bend; edit exact points in Advanced Design" style={{transform:'translate(-50%, -50%) translate('+point.x+'px,'+point.y+'px)'}} onPointerDown={e=>{if(e.button!==0)return;e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);latest.current=controls.map(w=>({...w}));setDrag({index:i,points:latest.current})}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;e.stopPropagation();const pos=flow.screenToFlowPosition({x:e.clientX,y:e.clientY});latest.current=latest.current.map((w,j)=>j===i?{x:Math.round(pos.x),y:Math.round(pos.y)}:w);setDrag({index:i,points:latest.current})}} onPointerUp={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;e.stopPropagation();setDrag(undefined);onRoute(latest.current)}} onPointerCancel={()=>setDrag(undefined)}/>)}</EdgeLabelRenderer>}
  </>
}
function BoxHandle({label,zoom,onCommit,resize=false}:{label:string;zoom:number;onCommit:(dx:number,dy:number)=>void;resize?:boolean}){
  const start=useRef<{x:number;y:number;zoom:number}|null>(null)
  return <button type="button" className={'mg-design-box-handle nodrag nopan'+(resize?' mg-design-resize':'')} title={label} aria-label={label} onPointerDown={e=>{if(e.button!==0)return;e.stopPropagation();start.current={x:e.clientX,y:e.clientY,zoom:Math.max(.01,zoom)};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={e=>{const p=start.current;start.current=null;if(!p)return;e.stopPropagation();const dx=Math.round((e.clientX-p.x)/p.zoom),dy=Math.round((e.clientY-p.y)/p.zoom);if(dx||dy)onCommit(dx,dy)}} onPointerCancel={()=>{start.current=null}}>{resize?'↘':'↔'}</button>
}
const designEdgeTypes={studioDesign:DesignEdge}
function layout(ir: MermaidIR, memory:LayoutMemory,design:DiagramDesign=emptyDesign()): VisualNode[] {
  const auto=computeLayout(ir.nodes, ir.edges, ir.subgraphs, ir.direction,undefined,nodeSizes(design))
  const pos=reconcilePositions(memory,ir.direction,auto)
  return ir.nodes.map(n => ({ id: n.id, type: 'mermaidNode', position: pos[n.id] ?? {x:0,y:0},
    data: { design:design.nodes[n.id],label: n.label, shape: n.shape, direction: ir.direction,color:n.color??ir.classes?.find(c=>c.name===n.className)?.fill,borderColor:n.borderColor??ir.classes?.find(c=>c.name===n.className)?.stroke,group:n.subgraph?groupPath(ir,n.subgraph):undefined } }))
}

export function Canvas({ ir, onChange, busy, memory, layoutHistory, source, compact=false,commandsRef,onLayoutChange,persistLayout=false,fitKey=false,onDesignChange }: { ir: MermaidIR; onChange: (next: MermaidIR,placement?:NodePlacement,ports?:PortEdit,groupPositions?:import('../core/ir-types').Positions) => Promise<boolean>; busy: boolean;memory:MutableRefObject<LayoutMemory>;layoutHistory:MutableRefObject<LayoutHistory>;source:string;compact?:boolean;commandsRef?:MutableRefObject<Command[]>;onLayoutChange?:()=>void;persistLayout?:boolean;fitKey?:boolean;onDesignChange:(design:DiagramDesign,positions?:import('../core/ir-types').Positions)=>boolean }) {
  const designKey=JSON.stringify(readDesign(source))
  const design=useMemo(()=>readDesign(source),[designKey])
  const [designOpen,setDesignOpen]=useState(false)
  const [smartAlign,setSmartAlign]=useState(false)
  const [guides,setGuides]=useState<{guideX?:number;guideY?:number}>({})
  const appearance=useMemo(()=>canvasAppearance(splitStyle(source).style),[source])
  const appearanceVars=appearance?{'--mg-diagram-fill':appearance.primaryColor,'--mg-diagram-ink':appearance.primaryTextColor,'--mg-diagram-border':appearance.primaryBorderColor,'--mg-diagram-line':appearance.lineColor,'--mg-diagram-secondary':appearance.secondaryColor,'--mg-diagram-tertiary':appearance.tertiaryColor,'--mg-diagram-background':appearance.background,'--mg-diagram-font':appearance.font,'--mg-diagram-size':appearance.size+'px'} as CSSProperties:undefined
  const [nodes, setNodes] = useState<VisualNode[]>(() => layout(ir,memory.current,design))
  const layoutInput=useRef<HTMLInputElement>(null)
  const latestSource=useRef(source);latestSource.current=source
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  const [,refreshHistory]=useState(0)
  const commitLayout=(next:LayoutMemory)=>{
    const previous=layoutHistory.current
    layoutHistory.current=recordLayout(previous,memory.current,next)
    memory.current=next;refreshHistory(v=>v+1)
    if(previous!==layoutHistory.current)onLayoutChange?.()
  }
  const navigateLayout=(direction:'undo'|'redo')=>{
    if(busy)return
    const result=stepLayout(layoutHistory.current,memory.current,direction)
    if(!result)return
    layoutHistory.current=result.history;memory.current=result.memory
    setNodes(layout(ir,memory.current,design));refreshHistory(v=>v+1);onLayoutChange?.()
  }
  const [selected, setSelected] = useState<{ kind:'node'|'edge'; id:string } | null>(null)
  const [issue, setIssue] = useState('')
  const canvasRef=useRef<HTMLDivElement>(null)
  const menuRef=useRef<HTMLDivElement>(null)
  const searchRef=useRef<HTMLInputElement>(null)
  const [query,setQuery]=useState('')
  const [groupMode,setGroupMode]=useState(false)
  const [groupsOpen,setGroupsOpen]=useState(false)
  const [classesOpen,setClassesOpen]=useState(false)
  const [groupTarget,setGroupTarget]=useState('')
  const [createParent,setCreateParent]=useState('')
  const [collapsed,setCollapsed]=useState<Set<string>>(()=>new Set())
  const [dropMembership,setDropMembership]=useState(false)
  const [dropHighlight,setDropHighlight]=useState<string>()
  const [groupContext,setGroupContext]=useState<string>()
  const nodeDrag=useRef<{frames:GroupFrame[];start:import('../core/ir-types').Positions}|null>(null)
  const hidden=useMemo(()=>hiddenByGroups(ir,collapsed),[ir,collapsed])
  const toggleCollapsed=(id:string)=>{setCollapsed(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next});setGroupIds([]);setSelected(null)}
  const dragFrame=useRef<{id:string;pointer:number;x:number;y:number;zoom:number;start:Record<string,{x:number;y:number}>;frames:GroupFrame[]}|null>(null)
  const [newGroupLabel,setNewGroupLabel]=useState('')
  const groupNameInput=useRef<HTMLInputElement>(null)
  const [groupIds,setGroupIds]=useState<string[]>([])
  const [clipboard,setClipboard]=useState<GraphFragment|null>(null)
  const usedPorts=useMemo(()=>{const byId=new Map<string,PortId[]>();for(const e of ir.edges){const sides=connectorSides(ir.direction,design.edges[e.id]);for(const [id,port] of [[e.source,sides.source],[e.target,sides.target]] as const){const list=byId.get(id)??[];if(!list.includes(port))list.push(port);byId.set(id,list)}}return byId},[ir,design])
  const displayNodes=useMemo(()=>nodes.map(n=>({...n,hidden:hidden.nodes.has(n.id),data:{...n.data,usedPorts:usedPorts.get(n.id),portEnabled:!busy,resize:!busy&&!groupMode&&selected?.kind==='node'&&selected.id===n.id?(width:number,height:number,x:number,y:number)=>{const next=structuredClone(design);next.nodes[n.id]={...next.nodes[n.id],width:Math.round(width),height:Math.round(height)};if(!onDesignChange(next,{[n.id]:{x,y}}))setNodes(layout(ir,memory.current,design))}:undefined},selected:groupMode?groupIds.includes(n.id):selected?.kind==='node'&&selected.id===n.id})),[nodes,groupMode,groupIds,selected,busy,design,onDesignChange,ir,memory,usedPorts,hidden])
  useEffect(()=>{setGroupIds(prev=>prev.filter(id=>ir.nodes.some(n=>n.id===id)))},[ir])
  const [menu,setMenu]=useState<{kind:'node'|'edge';id:string;x:number;y:number}|null>(null)
  const matches=useMemo(()=>findNodes(ir.nodes,query),[ir.nodes,query])
  useEffect(()=>{
    if(!menu)return
    menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    const close=(e:PointerEvent)=>{if(e.target instanceof globalThis.Node && !menuRef.current?.contains(e.target))setMenu(null)}
    document.addEventListener('pointerdown',close,true)
    return ()=>document.removeEventListener('pointerdown',close,true)
  },[menu])
  useEffect(()=>{setMenu(null)},[ir])
  const [instance,setInstance]=useState<ReactFlowInstance<VisualNode,Edge>|null>(null)
  const [paletteOpen,setPaletteOpen]=useState(!compact)
  const [toolsOpen,setToolsOpen]=useState(false)
  const [searchOpen,setSearchOpen]=useState(false)
  const [panOnly,setPanOnly]=useState(false)
  const [selectionOpen,setSelectionOpen]=useState(true)
  const [connectTarget,setConnectTarget]=useState('')
  const [connecting,setConnecting]=useState<string>()
  const [quick,setQuick]=useState<'label'|'shape'|'more'|'endpoints'|'style'|'connections'>()
  const [namedAdd,setNamedAdd]=useState<AddMode>()
  const [quickGroup,setQuickGroup]=useState(false)
  const hold=useRef<{pointer:number;x:number;y:number;timer:ReturnType<typeof setTimeout>}|null>(null),held=useRef(false)
  const cancelHold=()=>{if(hold.current)clearTimeout(hold.current.timer);hold.current=null}
  useEffect(()=>()=>{if(hold.current)clearTimeout(hold.current.timer)},[])
  useEffect(()=>{if(!selected){setQuick(undefined);setConnecting(undefined)}},[selected])
  useEffect(()=>{setConnectTarget('')},[selected?.id])
  useEffect(()=>{if(!instance)return;const id=requestAnimationFrame(()=>void instance.fitView({padding:.2}));return ()=>cancelAnimationFrame(id)},[compact,instance,fitKey])
  useEffect(()=>{setPaletteOpen(!compact);setInspectorOpen(!compact);setToolsOpen(false);setSearchOpen(false);setGroupsOpen(false);setClassesOpen(false)},[compact])
  const [paletteWidth,setPaletteWidth]=useStudioPreference('paletteWidth')
  const [inspectorWidth,setInspectorWidth]=useStudioPreference('inspectorWidth')
  const [horizontalInspector,setHorizontalInspector]=useStudioPreference('horizontalInspector')
  const [inspectorOpen,setInspectorOpen]=useState(!compact)
  const [minimap,setMinimap]=useStudioPreference('minimap')
  const [snap,setSnap]=useStudioPreference('snap')
  const labelInput=useRef<HTMLInputElement>(null)
  const [focusRequest,setFocusRequest]=useState(0)
  useEffect(()=>{
    if(focusRequest>0&&inspectorOpen&&labelInput.current){
      labelInput.current.focus();labelInput.current.select()
    }
  },[focusRequest,inspectorOpen])
  useEffect(() => {
    if(memory.current.direction!==ir.direction)memory.current={direction:ir.direction,positions:{}}
    else memory.current={direction:ir.direction,positions:Object.fromEntries(Object.entries(memory.current.positions).filter(([id])=>ir.nodes.some(n=>n.id===id)))}
    setNodes(layout(ir,memory.current,design))
    setSelected(prev => prev && (prev.kind === 'node' ? ir.nodes : ir.edges).some(n => n.id === prev.id) ? prev : null)
  }, [ir,memory,design])
  const edges: Edge[] = useMemo(() => ir.edges.map(e => {const d=design.edges[e.id],sides=connectorSides(ir.direction,d),custom=Boolean(d)||selected?.kind==='edge'&&selected.id===e.id;return ({ id:e.id, source:e.source, target:e.target,hidden:hidden.nodes.has(e.source)||hidden.nodes.has(e.target),
    label:e.label, sourceHandle:sides.source,targetHandle:sides.target,reconnectable:!busy&&selected?.kind==='edge'&&selected.id===e.id,type:custom?'studioDesign':appearance?.edgeType,data:custom?{design:d??{route:appearance?.edgeType==='straight'?'straight':appearance?.edgeType==='smoothstep'?'orthogonal':'curve'},horizontal:portSide(sides.source)==='left'||portSide(sides.source)==='right',obstacles:d?.route==='avoid'?nodes.filter(n=>n.id!==e.source&&n.id!==e.target).map(n=>({...n.position,...nodeSize(design,n.id)})):[],onRoute:busy?undefined:(points:Waypoint[])=>{const next=structuredClone(design);next.edges[e.id]={...next.edges[e.id],waypoints:points};onDesignChange(next)}}:undefined, markerEnd:e.head==='arrow'?{type:MarkerType.ArrowClosed,color:d?.color??appearance?.lineColor}:undefined,
    labelStyle:appearance||d?{fill:d?.labelColor??appearance?.primaryTextColor??'#334155',fontFamily:appearance?.font,fontSize:appearance?.size}:undefined,
    labelBgStyle:appearance?{fill:appearance.background}:undefined,
    style:{stroke:d?.color??appearance?.lineColor,strokeDasharray:d?.dash==='dashed'?'8 5':d?.dash==='dotted'?'2 4':d?.dash==='solid'?undefined:e.style==='dotted'?'5 4':undefined,strokeWidth:d?.width??(e.style==='thick'?3:1.5)},
    interactionWidth:compact?32:20,ariaLabel:'Connection '+e.source+' to '+e.target,selected:selected?.kind==='edge' && selected.id===e.id })}), [ir, selected,compact,appearance,design,onDesignChange,busy,nodes,hidden])
  const node = selected?.kind==='node' ? ir.nodes.find(n => n.id===selected.id) : undefined
  const edge = selected?.kind==='edge' ? ir.edges.find(e => e.id===selected.id) : undefined
  const selectedNodeIds=groupMode?groupIds:node?[node.id]:[]
  const targetGroup=ir.subgraphs.find(g=>g.id===groupTarget)
  const frames=useMemo(()=>groupFrames(ir,nodes,design),[ir,nodes,design])
  useEffect(()=>{if(groupTarget&&!targetGroup)setGroupTarget('');if(createParent&&!ir.subgraphs.some(g=>g.id===createParent))setCreateParent('');setCollapsed(prev=>{const next=new Set([...prev].filter(id=>ir.subgraphs.some(g=>g.id===id)));return next.size===prev.size?prev:next})},[groupTarget,targetGroup,createParent,ir])
  const visibleFrames=frames.filter(f=>!hidden.groups.has(f.id))
  const moveMembership=async(ids:readonly string[],parent?:string)=>{if(busy||!ids.length)return false;const next=moveNodesToGroup(ir,ids,parent);if(!next)return false;const result=await onChange(next);if(result)setIssue('');return result}
  const showCreate=(parent='')=>{setCreateParent(parent);setGroupsOpen(true);setGroupContext(undefined);if(compact){setPaletteOpen(false);setInspectorOpen(false);setSelectionOpen(false);setToolsOpen(false)}requestAnimationFrame(()=>groupNameInput.current?.focus())}
  const mutate = async (fn: (draft: MermaidIR) => void,placement?:NodePlacement) => {
    if (busy) return false
    setIssue('')
    const next = structuredClone(ir); fn(next); return onChange(next,placement)
  }
  const add = async (shape:IRNode['shape'],point?:{x:number;y:number},original?:IRNode) => {
    if(busy)return
    const id=nextNodeId(ir)
    const placement=point?{id,x:point.x,y:point.y}:undefined
    if(await mutate(d=>{d.nodes.push(original?{...original,id}:{id,label:shapeLabel(shape),shape})},placement)){
      setGroupMode(false);setGroupIds([]);setSelected({kind:'node',id});if(compact){setPaletteOpen(false);setInspectorOpen(false)}else setInspectorOpen(true)
    }
  }
  const quickAction=async(mode:AddMode,shape:IRNode['shape']='rect',label=mode==='duplicate-connected'&&node?node.label:shapeLabel(shape))=>{
    if(busy)return
    try{const result=quickAdd(ir,mode,selected,shape,label)
      if(await onChange(result.ir)){setSelected({kind:'node',id:result.id});setGroupMode(false);setGroupIds([]);if(compact){setPaletteOpen(false);setInspectorOpen(false)}setQuick(undefined);setNamedAdd(undefined)}
    }catch(err){setIssue(String(err instanceof Error?err.message:err))}
  }
  const connectPick=async(id:string)=>{
    if(!connecting||busy)return
    try{if(await onChange(quickConnect(ir,connecting,id))){setConnecting(undefined);setSelected({kind:'node',id})}}catch(err){setIssue(String(err instanceof Error?err.message:err))}
  }
  const endpoints=async(from:string,to:string)=>{
    if(!edge||busy)return
    try{if(await onChange(changeEndpoints(ir,edge.id,from,to))){setQuick(undefined);setSelected(null)}}catch(err){setIssue(String(err instanceof Error?err.message:err))}
  }
  const autoLayout=()=>{if(busy)return;commitLayout({direction:ir.direction,positions:{}});setNodes(layout(ir,memory.current,design));requestAnimationFrame(()=>void instance?.fitView({padding:.2}))}
  const connect = async(c: Connection) => {
    if(busy||!c.source||!c.target||c.source===c.target||!isPort(c.sourceHandle)||!isPort(c.targetHandle))return
    const next=structuredClone(ir)
    next.edges.push({id:'new-edge',source:c.source,target:c.target,style:'solid',head:'arrow',length:2})
    try{await onChange(next,undefined,portEdit(next.edges.length-1,c.sourceHandle,c.targetHandle,next))}catch(e){setIssue(String(e))}
  }
  const reconnect=async(old:Edge,c:Connection)=>{
    if(busy||!c.source||!c.target||c.source===c.target||!isPort(c.sourceHandle)||!isPort(c.targetHandle))return
    const next=structuredClone(ir),index=next.edges.findIndex(e=>e.id===old.id)
    if(index<0)return
    const edge=next.edges[index];edge.source=c.source;edge.target=c.target
    try{if(await onChange(next,undefined,portEdit(index,c.sourceHandle,c.targetHandle,next)))setSelected(null)}catch(e){setIssue(String(e))}
  }
  const remove = async (target=selected) => {
    if(!target||busy)return
    if(await mutate(d => {
      if(target.kind==='node'){
        d.nodes=d.nodes.filter(n=>n.id!==target.id)
        d.edges=d.edges.filter(e=>e.source!==target.id&&e.target!==target.id)
      }else d.edges=d.edges.filter(e=>e.id!==target.id)
    }))setSelected(prev=>prev?.id===target.id&&prev.kind===target.kind?null:prev)
  }
  const selectNode=(id:string,edit=false)=>{
    setGroupMode(false);setGroupIds([])
    setSelected({kind:'node',id});setInspectorOpen(true);if(compact)setPaletteOpen(false)
    setNodes(prev=>prev.map(n=>({...n,selected:n.id===id})))
    if(edit)setFocusRequest(v=>v+1)
  }
  const locate=(id:string)=>{
    selectNode(id);setQuery('');setSearchOpen(false)
    void instance?.fitView({nodes:[{id}],padding:0.35,maxZoom:1.4,duration:200})
    canvasRef.current?.focus()
  }
  const openMenu=(event:ReactMouseEvent,kind:'node'|'edge',id:string)=>{
    event.preventDefault();event.stopPropagation()
    const bounds=canvasRef.current?.getBoundingClientRect()
    if(!bounds)return
    setGroupMode(false);setGroupIds([])
    setSelected({kind,id})
    setNodes(prev=>prev.map(n=>({...n,selected:kind==='node'&&n.id===id})))
    setMenu({kind,id,x:Math.max(0,Math.min(event.clientX-bounds.left,bounds.width-160)),y:Math.max(0,Math.min(event.clientY-bounds.top,bounds.height-125))})
  }
  const closeMenu=()=>{setMenu(null);canvasRef.current?.focus()}
  const toggleGroup=(id:string)=>setGroupIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id])
  const switchGroup=()=>{
    if(groupMode){setGroupMode(false);setGroupIds([])}
    else{setGroupIds(selected?.kind==='node'?[selected.id]:[]);setSelected(null);setGroupMode(true)}
    setMenu(null)
  }
  const copyGroup=()=>{
    if(!groupIds.length)return
    setClipboard(copyFragment(ir,groupIds));setIssue('')
  }
  const pasteGroup=async(fragment:GraphFragment|null=clipboard)=>{
    if(busy||!fragment)return
    const result=pasteFragment(ir,fragment)
    if(!result){setIssue('Paste would exceed the visual graph limits or contains no nodes.');return}
    if(await onChange(result.ir)){setGroupIds(result.ids);setGroupMode(true);setSelected(null);setIssue('')}
  }
  const deleteGroup=async()=>{
    if(busy||!groupIds.length)return
    if(await onChange(deleteNodes(ir,groupIds))){setGroupIds([]);setIssue('')}
  }
  const arrangeGroup=(action:Arrangement)=>{
    const result=arrangeNodes(nodes,groupIds,action)
    if(!result)return
    if(memory.current.direction!==ir.direction)memory.current={direction:ir.direction,positions:{}}
    commitLayout({direction:ir.direction,positions:{...memory.current.positions,...result}})
    setNodes(prev=>prev.map(n=>result[n.id]?{...n,position:result[n.id]}:n))
  }
  const startHold=(event:ReactPointerEvent<HTMLElement>)=>{
    if(event.pointerType!=='touch'){held.current=false;return}
    if(connecting)return
    if(hold.current){cancelHold();return}
    held.current=false
    const target=event.target instanceof Element?event.target:null
    if(!target||target.closest('input,select,textarea,button:not([aria-label="Quick add node"]),.react-flow__handle'))return
    const addButton=target.closest('[aria-label="Quick add node"]')
    const nodeEl=target.closest('.react-flow__node'),edgeEl=target.closest('.react-flow__edge')
    const id=(nodeEl??edgeEl)?.getAttribute('data-id')
    if(!addButton&&!id)return
    const x=event.clientX,y=event.clientY,pointer=event.pointerId
    hold.current={pointer,x,y,timer:setTimeout(()=>{
      hold.current=null;held.current=true
      if(addButton){setPaletteOpen(true);setInspectorOpen(false);setQuick(undefined);return}
      const bounds=canvasRef.current?.getBoundingClientRect();if(!bounds||!id)return
      const kind=nodeEl?'node':'edge'
      setGroupMode(false);setGroupIds([]);setConnecting(undefined);setQuick(undefined);setSelected({kind,id})
      setMenu({kind,id,x:Math.max(0,Math.min(x-bounds.left,bounds.width-160)),y:Math.max(0,Math.min(y-bounds.top,bounds.height-125))})
    },500)}
  }
  const moveHold=(event:ReactPointerEvent<HTMLElement>)=>{const h=hold.current;if(h&&(h.pointer!==event.pointerId||Math.hypot(event.clientX-h.x,event.clientY-h.y)>10))cancelHold()}
  const consumeHold=()=>{if(!held.current)return false;held.current=false;return true}
  useEffect(()=>{
    if(!commandsRef)return
    commandsRef.current=[
      {id:'canvas-named',label:'Add named node',disabled:busy,run:()=>{setNamedAdd('standalone');setQuick(undefined)}},
      {id:'canvas-add',label:'Add process',keywords:'node shape N',disabled:busy,run:()=>void quickAction('standalone')},
      {id:'canvas-named-next',label:'Add named connected node',disabled:busy||!node,run:()=>{setNamedAdd('next');setQuick(undefined)}},
      {id:'canvas-next',label:'Add connected node',keywords:'next branch',disabled:busy||!node,run:()=>void quickAction('next')},
      {id:'canvas-previous',label:'Add previous node',disabled:busy||!node,run:()=>void quickAction('previous')},
      {id:'canvas-insert',label:'Insert node between connection',disabled:busy||!edge||edge.head!=='arrow',run:()=>void quickAction('insert')},
      {id:'canvas-delete',label:'Delete selected '+(edge?'edge':'node'),disabled:busy||!selected,run:()=>void remove()},
      {id:'canvas-edit',label:'Edit selected label',disabled:busy||!selected,run:()=>setQuick('label')},
      {id:'canvas-connect',label:'Connect to another node',disabled:busy||!node,run:()=>{if(node){setConnecting(node.id);setQuick(undefined)}}},
      {id:'canvas-layout',label:'Auto layout',disabled:busy,run:autoLayout},
      {id:'canvas-fit',label:'Fit canvas',disabled:!instance,run:()=>void instance?.fitView({padding:.2})}
    ]
  })
  useEffect(()=>()=>{if(commandsRef)commandsRef.current=[]},[commandsRef])
  const keyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{
    const target=event.target
    if(!(target instanceof HTMLElement))return
    if(event.key==='Escape'&&(quick||connecting||namedAdd||quickGroup)){event.preventDefault();event.stopPropagation();setQuick(undefined);setConnecting(undefined);setNamedAdd(undefined);setQuickGroup(false);return}
    if(event.key==='Escape'&&menu){event.preventDefault();event.stopPropagation();closeMenu();return}
    if(event.key==='Escape'&&compact&&(toolsOpen||searchOpen||paletteOpen||inspectorOpen||groupsOpen||classesOpen||(groupMode&&selectionOpen))){event.preventDefault();event.stopPropagation();setToolsOpen(false);setSearchOpen(false);setPaletteOpen(false);setInspectorOpen(false);setGroupsOpen(false);setClassesOpen(false);setSelectionOpen(false);canvasRef.current?.focus();return}
    const editing=Boolean(target.closest('input,textarea,select,button,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'))
    if(!editing&&!event.nativeEvent.isComposing&&!event.repeat&&!event.altKey&&(event.ctrlKey||event.metaKey)&&event.key==='Enter'&&node&&!busy){event.preventDefault();event.stopPropagation();void quickAction(event.shiftKey?'previous':'next');return}
    const command=canvasCommand(event.nativeEvent,editing)
    if(!command)return
    if(command==='search'){event.preventDefault();event.stopPropagation();if(compact){setSearchOpen(true);setToolsOpen(false);requestAnimationFrame(()=>searchRef.current?.focus())}else searchRef.current?.focus();return}
    if(command==='clear'){event.preventDefault();event.stopPropagation();setSelected(null);setGroupIds([]);setNodes(prev=>prev.map(n=>({...n,selected:false})));return}
    if(groupMode){
      if(command==='copy'&&groupIds.length){event.preventDefault();event.stopPropagation();copyGroup()}
      if(command==='paste'&&clipboard&&!busy){event.preventDefault();event.stopPropagation();void pasteGroup()}
      if(command==='duplicate'&&groupIds.length&&!busy){event.preventDefault();event.stopPropagation();void pasteGroup(copyFragment(ir,groupIds))}
      if(command==='delete'&&groupIds.length&&!busy){event.preventDefault();event.stopPropagation();void deleteGroup()}
      return
    }
    if(command==='fit'){event.preventDefault();event.stopPropagation();void instance?.fitView({padding:.2});return}
    if(command==='add'&&!busy){event.preventDefault();event.stopPropagation();void quickAction('standalone');return}
    if(command==='connect'&&node&&!busy){event.preventDefault();event.stopPropagation();setConnecting(node.id);setQuick(undefined);return}
    if(!selected||busy)return
    if(command==='delete'){event.preventDefault();event.stopPropagation();void remove();return}
    if(command==='duplicate'&&node){event.preventDefault();event.stopPropagation();void add(node.shape,undefined,node);return}
    if(command==='edit'&&(node||edge)){event.preventDefault();event.stopPropagation();setQuick('label')}
  }
  const menuNode=menu?.kind==='node'?ir.nodes.find(n=>n.id===menu.id):undefined
  const selectFrame=(id:string)=>{
    setGroupTarget(id);setGroupsOpen(true);setMenu(null);if(compact){setPaletteOpen(false);setInspectorOpen(false);setClassesOpen(false);setSearchOpen(false)}
  }
  const nudgeFrame=(id:string,dx:number,dy:number)=>{
    if(busy)return
    const positions=translateMembers(ir,nodes,id,dx,dy)
    commitLayout({direction:ir.direction,positions:{...memory.current.positions,...positions}})
    setNodes(prev=>prev.map(n=>positions[n.id]?{...n,position:positions[n.id]}:n))
  }
  return <div className="mg-visual" onKeyDown={keyDown}>
    <div className="mg-toolbar mg-canvas-toolbar">
      <button aria-pressed={paletteOpen} onClick={()=>{setPaletteOpen(v=>!v);if(compact){setSelectionOpen(false);setInspectorOpen(false);setGroupsOpen(false);setClassesOpen(false);setSearchOpen(false)}}}>Elements</button>
      <button aria-pressed={inspectorOpen} onClick={()=>{setInspectorOpen(v=>!v);if(compact){setSelectionOpen(false);setPaletteOpen(false);setGroupsOpen(false);setClassesOpen(false);setSearchOpen(false)}}}>Inspector</button>
      <button disabled={!instance} onClick={()=>void instance?.fitView({padding:0.2})}>Fit</button>
      {compact&&<><button aria-expanded={searchOpen} onClick={()=>{setSearchOpen(v=>!v);if(!searchOpen)requestAnimationFrame(()=>searchRef.current?.focus());setSelectionOpen(false);setPaletteOpen(false);setInspectorOpen(false);setGroupsOpen(false);setClassesOpen(false)}}>Search</button><button aria-expanded={toolsOpen} aria-label="Canvas tools" onClick={()=>setToolsOpen(v=>!v)}>Tools</button></>}
      {compact&&toolsOpen&&<button type="button" className="mg-menu-backdrop" aria-label="Close canvas tools" onClick={()=>setToolsOpen(false)}/>}
      <div className="mg-canvas-tools" hidden={compact&&!toolsOpen} onClick={e=>{if(compact&&e.target instanceof Element&&e.target.closest('button:not(:disabled)'))setToolsOpen(false)}}>
      <button type="button" disabled={busy} onClick={()=>setDesignOpen(true)}>Advanced Design</button>
      <button aria-pressed={minimap} onClick={()=>setMinimap(v=>!v)}>Map</button>
      <button aria-pressed={snap} onClick={()=>setSnap(v=>!v)}>Snap</button>
      <button aria-pressed={smartAlign} onClick={()=>{setSmartAlign(v=>!v);setGuides({})}}>Smart guides</button>
      <button aria-pressed={groupMode} onClick={()=>{switchGroup();setSelectionOpen(!compact);if(compact){setPaletteOpen(false);setInspectorOpen(false);setGroupsOpen(false);setClassesOpen(false)}}}>Multi-select</button>
      <button aria-pressed={classesOpen} onClick={()=>{setClassesOpen(v=>!v);if(compact){setSelectionOpen(false);setGroupsOpen(false);setPaletteOpen(false);setInspectorOpen(false);setSearchOpen(false)}}}>Classes ({ir.classes?.length??0})</button>
      <button aria-pressed={dropMembership} onClick={()=>{setDropMembership(v=>!v);setDropHighlight(undefined)}} title="Opt in: dropping changes membership; off: only move positions">Drag into groups</button>
      <button aria-pressed={groupsOpen} onClick={()=>{setGroupsOpen(v=>!v);if(compact){setSelectionOpen(false);setClassesOpen(false);setPaletteOpen(false);setInspectorOpen(false);setSearchOpen(false)}}}>Groups ({ir.subgraphs.length})</button>
      <label className="mg-inline">Direction <select disabled={busy} value={ir.direction} onChange={e => mutate(d => {d.direction=e.target.value as Direction})}>
        {['TD','TB','LR','RL','BT'].map(s => <option key={s}>{s}</option>)}
      </select></label>
      <button disabled={busy} onClick={autoLayout}>Auto layout</button>
      <button disabled={busy||!layoutHistory.current.past.length} onClick={()=>navigateLayout('undo')}>Layout undo</button>
      <button disabled={busy||!layoutHistory.current.future.length} onClick={()=>navigateLayout('redo')}>Layout redo</button>
      <button disabled={busy} onClick={()=>{
        try{const data=exportLayout(source,ir.direction,ir.nodes.map(n=>n.id),memory.current),url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='diagram.layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setIssue(String(e instanceof Error?e.message:e))}
      }}>Layout ↓</button>
      <button disabled={busy} onClick={()=>layoutInput.current?.click()}>Layout ↑</button>
      <input ref={layoutInput} hidden type="file" accept=".json" onChange={async e=>{
        const el=e.currentTarget,file=el.files?.[0];el.value='';if(!file)return
        if(file.size>LAYOUT_LIMIT){setIssue('Layout file exceeds 100 KB.');return}
        const base=memory.current
        try{
          const text=await file.text()
          if(!mounted.current||latestSource.current!==source||memory.current!==base)return
          const next=importLayout(text,source,ir.direction,ir.nodes.map(n=>n.id))
          commitLayout(next);setNodes(layout(ir,next,design));setIssue('')
        }catch(e){if(mounted.current)setIssue(String(e instanceof Error?e.message:e))}
      }}/>

      {compact&&<button type="button" aria-pressed={panOnly} onClick={()=>setPanOnly(v=>!v)}>{panOnly?'Pan only: on':'Pan only: off'}</button>}
      {compact&&groupMode&&<button onClick={()=>{setSelectionOpen(v=>!v);setPaletteOpen(false);setInspectorOpen(false);setGroupsOpen(false);setClassesOpen(false);setSearchOpen(false)}}>Selection actions</button>}
      </div>
    </div>
    <div className="mg-search-bar" hidden={compact&&!searchOpen}>
      <label className="mg-inline">Find node <input ref={searchRef} value={query} placeholder="ID or label" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setQuery('');setSearchOpen(false);canvasRef.current?.focus()}
        if(e.key==='Enter'&&matches.length){e.preventDefault();e.stopPropagation();locate(matches[0].id)}
      }}/></label>
      {query.trim()&&<><small role="status">{matches.length} matches</small><button type="button" onClick={()=>setQuery('')}>Clear</button></>}
      {query.trim()&&matches.length>0&&<div className="mg-search-results" aria-label="Node search results">{matches.slice(0,20).map(n=><button key={n.id} type="button" onClick={()=>locate(n.id)} title={n.label}>{n.id} · {n.label}</button>)}{matches.length>20&&<small>Refine search to see more.</small>}</div>}
    </div>
    {groupMode&&(!compact||selectionOpen)&&<div className="mg-group-bar" aria-label="Group actions">{compact&&<button onClick={()=>setSelectionOpen(false)}>Hide selection actions</button>}
      <div className="mg-actions"><strong>{groupIds.length} selected</strong><button type="button" onClick={()=>setGroupIds(ir.nodes.map(n=>n.id))}>All</button><button type="button" onClick={()=>setGroupIds([])}>Clear</button>
      <button type="button" disabled={!groupIds.length} onClick={copyGroup}>Copy</button><button type="button" disabled={busy||!clipboard} onClick={()=>void pasteGroup()}>Paste</button>
      <button type="button" disabled={busy||!groupIds.length} onClick={()=>void pasteGroup(copyFragment(ir,groupIds))}>Duplicate</button>
      <button type="button" disabled={busy||!groupIds.length} onClick={()=>void deleteGroup()}>Delete</button>
      <button type="button" disabled={busy||groupIds.length<2} onClick={()=>arrangeGroup('align-x')}>Align left</button><button type="button" disabled={busy||groupIds.length<2} onClick={()=>arrangeGroup('align-y')}>Align top</button>
      <button type="button" disabled={busy||groupIds.length<3} onClick={()=>arrangeGroup('distribute-x')}>Space X</button><button type="button" disabled={busy||groupIds.length<3} onClick={()=>arrangeGroup('distribute-y')}>Space Y</button></div>
      <div className="mg-group-nodes" aria-label="Select nodes">{ir.nodes.map(n=><button key={n.id} type="button" aria-pressed={groupIds.includes(n.id)} onClick={()=>toggleGroup(n.id)} title={n.label}>{n.id} · {n.label}</button>)}</div>
      <small className="mg-muted">Click nodes to toggle selection. Copy is local to this canvas; only internal connections are copied.</small>
    </div>}
    {groupsOpen&&<div className="mg-group-bar" aria-label="Subgraph manager">{groupContext&&<div className="mg-actions" role="group" aria-label="Group context actions"><button type="button" onClick={()=>showCreate(groupContext)}>Create subgroup from selection</button><button type="button" onClick={()=>{void moveMembership(selectedNodeIds,groupContext);setGroupContext(undefined)}} disabled={busy||!selectedNodeIds.length}>Add nodes directly</button><button type="button" onClick={()=>setGroupContext(undefined)}>Close menu</button></div>}{compact&&<button onClick={()=>setGroupsOpen(false)}>Close groups</button>}
      <div className="mg-actions">
        <label className="mg-inline">Group <select aria-label="Group" value={targetGroup?.id??''} onChange={e=>setGroupTarget(e.target.value)}>
          <option value="">Root / ungrouped</option>{ir.subgraphs.map(g=><option key={g.id} value={g.id}>{groupPath(ir,g.id)}</option>)}
        </select></label>
        <button type="button" disabled={busy||!selectedNodeIds.length} onClick={()=>void moveMembership(selectedNodeIds,targetGroup?.id)}>{targetGroup?'Add selected nodes to group':'Move selected to root'}</button>
        <button type="button" disabled={!targetGroup} onClick={()=>{if(!targetGroup)return;setGroupMode(true);setSelected(null);setGroupIds(descendantNodeIds(ir,targetGroup.id))}}>Select members</button>
        <button type="button" disabled={busy||!targetGroup} onClick={()=>{if(targetGroup)void onChange(dissolveSubgraph(ir,targetGroup.id))}}>Dissolve group</button>
      </div>
      <GroupTree ir={ir} active={groupTarget} collapsed={collapsed} onGroup={id=>setGroupTarget(id)} onNode={id=>{setGroupMode(false);setGroupIds([]);setSelected({kind:'node',id});if(!hidden.nodes.has(id))void instance?.fitView({nodes:[{id}],padding:.35,maxZoom:1.4,duration:200})}} onToggle={toggleCollapsed}/>
      {targetGroup&&<div className="mg-actions"><button type="button" onClick={()=>showCreate(targetGroup.id)}>Create child group</button><button type="button" onClick={()=>toggleCollapsed(targetGroup.id)}>{collapsed.has(targetGroup.id)?'Expand group':'Collapse group'}</button></div>}
      {targetGroup&&<form className="mg-actions" key={targetGroup.id+targetGroup.label} onSubmit={e=>{e.preventDefault();const label=String(new FormData(e.currentTarget).get('groupLabel')).trim();if(!safeLabel(label)){setIssue('Use a plain-text group label.');return}void mutate(d=>{d.subgraphs.find(g=>g.id===targetGroup.id)!.label=label})}}>
        <label className="mg-inline">Label <input name="groupLabel" defaultValue={targetGroup.label} maxLength={160} required/></label><button disabled={busy}>Rename</button>
      </form>}
      {targetGroup&&<div className="mg-actions">
        <label className="mg-inline">Parent <select aria-label="Group parent" disabled={busy} value={targetGroup.parent??''} onChange={e=>{
          const next=reparentSubgraph(ir,targetGroup.id,e.target.value||undefined)
          if(next)void onChange(next);else setIssue('Cannot move a group inside itself or a descendant.')
        }}><option value="">Root</option>{ir.subgraphs.filter(g=>g.id!==targetGroup.id&&reparentSubgraph(ir,targetGroup.id,g.id)).map(g=><option key={g.id} value={g.id}>{groupPath(ir,g.id)}</option>)}</select></label>
        <label className="mg-inline">Group direction <select disabled={busy} value={targetGroup.direction??''} onChange={e=>{const direction=e.target.value as Direction|'';void mutate(d=>{const g=d.subgraphs.find(g=>g.id===targetGroup.id)!;if(direction)g.direction=direction;else delete g.direction})}}><option value="">Inherit</option>{['TD','TB','LR','RL','BT'].map(d=><option key={d}>{d}</option>)}</select></label>
        <button type="button" disabled={!instance} onClick={()=>void instance?.fitView({nodes:descendantNodeIds(ir,targetGroup.id).map(id=>({id})),padding:0.4,duration:200})}>Fit group</button>
        {([['←',-18,0],['↑',0,-18],['↓',0,18],['→',18,0]] as const).map(([label,dx,dy])=><button key={label} type="button" disabled={busy} aria-label={'Move group '+label} onClick={()=>nudgeFrame(targetGroup.id,dx,dy)}>{label}</button>)}
      </div>}
      <form className="mg-actions mg-group-create" onSubmit={async e=>{e.preventDefault();const result=createSubgraph(ir,selectedNodeIds,newGroupLabel.trim(),createParent||undefined);if(!result){setIssue('Select nodes and enter a valid group label.');return}if(await onChange(result.ir)){setNewGroupLabel('');setCreateParent('');setGroupTarget(result.id);setIssue('')}}}>
        <label className="mg-inline">Create inside <select aria-label="Create group inside" value={createParent} onChange={e=>setCreateParent(e.target.value)}><option value="">Root (new standalone group)</option>{ir.subgraphs.map(g=><option key={g.id} value={g.id}>{groupPath(ir,g.id)}</option>)}</select></label><label className="mg-inline">New group <input ref={groupNameInput} value={newGroupLabel} onChange={e=>setNewGroupLabel(e.target.value)} placeholder="Group name" maxLength={160} required/></label>
        <button disabled={busy||!selectedNodeIds.length}>{createParent?'Create subgroup':'Create group with selected nodes'}</button>
      </form>
      <small className="mg-muted">Add selected nodes to group adds direct members without creating a group. Create inside is independent of the selected group and defaults to Root. Dissolve moves direct children and nodes to the parent. Empty groups are rejected; dissolve before moving the final member. Drag a group header or use the arrow buttons to move all descendants. Auto layout clusters group members.</small>
    </div>}
    {classesOpen&&<div className="mg-group-bar" aria-label="Class manager">{compact&&<button onClick={()=>setClassesOpen(false)}>Close classes</button>}
      <form className="mg-actions" onSubmit={async e=>{
        e.preventDefault();const form=e.currentTarget,f=new FormData(form),name=String(f.get('name')).trim(),fill=String(f.get('fill')).trim(),stroke=String(f.get('stroke')).trim()
        if(!safeId(name)||(!fill&&!stroke)||(fill&&!safeColor(fill))||(stroke&&!safeColor(stroke))||ir.classes?.some(c=>c.name===name)){setIssue('Use a unique class ID and at least one #RRGGBB color.');return}
        if(await mutate(d=>{d.classes=[...(d.classes??[]),{name,...(fill?{fill}:{}),...(stroke?{stroke}:{})}]}))form.reset()
      }}>
        <label className="mg-inline">Class ID <input name="name" required maxLength={80}/></label>
        <label className="mg-inline">Fill <input name="fill" placeholder="#RRGGBB"/></label>
        <label className="mg-inline">Stroke <input name="stroke" placeholder="#RRGGBB"/></label>
        <button disabled={busy}>Add class</button>
      </form>
      {(ir.classes??[]).map(c=><form key={JSON.stringify(c)} className="mg-actions" onSubmit={e=>{
        e.preventDefault();const f=new FormData(e.currentTarget),fill=String(f.get('fill')).trim(),stroke=String(f.get('stroke')).trim()
        if((!fill&&!stroke)||(fill&&!safeColor(fill))||(stroke&&!safeColor(stroke))){setIssue('Use at least one #RRGGBB color.');return}
        void mutate(d=>{d.classes=d.classes?.map(item=>item.name===c.name?{name:c.name,...(fill?{fill}:{}),...(stroke?{stroke}:{})}:item)})
      }}>
        <strong>{c.name}</strong><label className="mg-inline">Fill <input name="fill" defaultValue={c.fill??''} placeholder="#RRGGBB"/></label><label className="mg-inline">Stroke <input name="stroke" defaultValue={c.stroke??''} placeholder="#RRGGBB"/></label>
        <button disabled={busy}>Update</button><button type="button" disabled={busy||ir.nodes.some(n=>n.className===c.name)} onClick={()=>void mutate(d=>{d.classes=d.classes?.filter(item=>item.name!==c.name)})}>Remove unused</button>
        <button type="button" disabled={busy||!selectedNodeIds.length} onClick={()=>void mutate(d=>{for(const n of d.nodes)if(selectedNodeIds.includes(n.id)){n.className=c.name;delete n.color;delete n.borderColor}})}>Apply to selected</button>
      </form>)}
      <small className="mg-muted">Applying a class replaces direct fill/stroke on selected nodes. Unassign in Properties. Only safe hex colors are supported.</small>
    </div>}
    <div className="mg-visual-body" data-inspector-horizontal={compact&&inspectorOpen&&horizontalInspector} style={{'--mg-palette-width':paletteWidth+'px','--mg-inspector-width':inspectorWidth+'px'} as CSSProperties}>
      {paletteOpen&&<><Palette busy={busy} onAdd={shape=>void add(shape)} onClose={compact?()=>setPaletteOpen(false):undefined}/><PanelResize panel="palette" width={paletteWidth} onResize={setPaletteWidth}/></>}
      <div className="mg-canvas" data-diagram-look={appearance?.look} style={appearanceVars} ref={canvasRef} tabIndex={0} aria-label="Flowchart canvas" onPointerDownCapture={startHold} onPointerMoveCapture={moveHold} onPointerUpCapture={cancelHold} onPointerCancelCapture={cancelHold} onDragOver={e=>{
        if(!busy&&e.dataTransfer.types.includes(SHAPE_MIME)){e.preventDefault();e.dataTransfer.dropEffect='copy'}
      }} onDrop={e=>{
        const shape=e.dataTransfer.getData(SHAPE_MIME)
        if(!isPaletteShape(shape)||!instance||busy)return
        e.preventDefault()
        const point=instance.screenToFlowPosition({x:e.clientX,y:e.clientY},{snapToGrid:snap,snapGrid:[18,18]})
        // Center the new node on the pointer. Position is applied only after successful validation.
        const x=point.x-80,y=point.y-30
        void add(shape,snap?{x:Math.round(x/18)*18,y:Math.round(y/18)*18}:{x,y})
      }}>
        <ReactFlow<VisualNode,Edge> nodes={displayNodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={designEdgeTypes} fitView onInit={setInstance}
          onNodesChange={changes => setNodes(prev => applyNodeChanges(changes.filter(c => c.type==='position'||c.type==='select'||c.type==='dimensions'),prev))}
          onNodeDragStart={()=>{nodeDrag.current={frames:visibleFrames.filter(f=>!collapsed.has(f.id)).map(f=>({...f})),start:Object.fromEntries(nodes.map(n=>[n.id,{...n.position}]))}}}
          onNodeDrag={(_,n)=>{if(dropMembership&&nodeDrag.current){const size=nodeSize(design,n.id);setDropHighlight(groupDropTarget(ir,nodeDrag.current.frames,{x:n.position.x+size.width/2,y:n.position.y+size.height/2}))}if(smartAlign){const aligned=alignedPosition({id:n.id,...n.position,...nodeSize(design,n.id)},nodes.map(v=>({id:v.id,...v.position,...nodeSize(design,v.id)})));setGuides(aligned)}}}
          onNodeDragStop={async(_,n,dragged)=>{const snapshot=nodeDrag.current;nodeDrag.current=null;setDropHighlight(undefined);const items=dragged?.length?dragged:[n],positions=Object.fromEntries(items.map(item=>[item.id,{...item.position}]));if(smartAlign&&items.length===1){const aligned=alignedPosition({id:n.id,...n.position,...nodeSize(design,n.id)},nodes.map(v=>({id:v.id,...v.position,...nodeSize(design,v.id)})));positions[n.id]={x:aligned.x,y:aligned.y};setNodes(prev=>prev.map(v=>v.id===n.id?{...v,position:positions[n.id]}:v))}setGuides({});
            if(dropMembership&&snapshot&&!busy){const size=nodeSize(design,n.id),p=positions[n.id],parent=groupDropTarget(ir,snapshot.frames,{x:p.x+size.width/2,y:p.y+size.height/2});if(items.some(item=>ir.nodes.find(v=>v.id===item.id)?.subgraph!==parent)){const next=moveNodesToGroup(ir,items.map(item=>item.id),parent);if(next&&await onChange(next,undefined,undefined,positions)){setIssue('');return}setNodes(prev=>prev.map(v=>snapshot.start[v.id]?{...v,position:snapshot.start[v.id]}:v));setIssue('Cannot change group membership. Empty groups are not supported; dissolve the group first.');return}}
            commitLayout({direction:ir.direction,positions:{...memory.current.positions,...positions}})
          }}
          connectionMode={ConnectionMode.Loose} connectOnClick onConnect={connect} onReconnect={reconnect} edgesReconnectable={!busy} isValidConnection={c=>!busy&&c.source!==c.target} nodesDraggable={!busy&&!connecting&&(!compact||!panOnly)} nodesConnectable={!busy&&!connecting&&(!compact||!panOnly)} deleteKeyCode={null} snapToGrid={snap} snapGrid={[18,18]}
          onNodeClick={(event,n)=>{if(consumeHold())return;setMenu(null);if(selected?.id!==n.id){setQuick(undefined);setNamedAdd(undefined)};if(connecting){void connectPick(n.id);return}if(event.shiftKey&&!groupMode){setGroupIds(prev=>[...new Set([...prev,...(node?[node.id]:[]),n.id])]);setSelected(null);setGroupMode(true);setSelectionOpen(!compact);return}if(groupMode)toggleGroup(n.id);else {setSelected({kind:'node',id:n.id});if(compact&&inspectorOpen)setPaletteOpen(false)}canvasRef.current?.focus()}}
          onNodeDoubleClick={(_,n)=>{if(held.current||connecting||groupMode)return;setSelected({kind:'node',id:n.id});setQuick('label')}}
          onEdgeClick={(_,e)=>{if(consumeHold())return;setNamedAdd(undefined);setMenu(null);setQuick(undefined);setConnecting(undefined);setGroupMode(false);setGroupIds([]);setSelected({kind:'edge',id:e.id});canvasRef.current?.focus()}}
          onNodeContextMenu={(event,n)=>openMenu(event,'node',n.id)}
          onEdgeContextMenu={(event,e)=>openMenu(event,'edge',e.id)}
          onPaneClick={()=>{setNamedAdd(undefined);setQuickGroup(false);setQuick(undefined);setConnecting(undefined);setSelected(null);setGroupIds([]);setMenu(null);if(compact){setPaletteOpen(false);setInspectorOpen(false);setSearchOpen(false)}canvasRef.current?.focus()}} minZoom={0.15} maxZoom={3}>
          <ViewportPortal>
            {guides.guideX!==undefined&&<div className="mg-smart-guide mg-smart-guide-x" style={{left:guides.guideX}}/>}{guides.guideY!==undefined&&<div className="mg-smart-guide mg-smart-guide-y" style={{top:guides.guideY}}/>}
            {design.annotations.map(a=><div key={a.id} data-annotation-id={a.id} className={'mg-design-annotation mg-annotation-'+a.kind} style={{left:a.x,top:a.y,width:a.width,height:a.height,background:a.kind==='text'?'transparent':a.fill,borderColor:a.kind==='text'?'transparent':a.stroke,color:a.ink,fontSize:a.fontSize}}>{a.text}{!busy&&<><BoxHandle label={'Move annotation '+a.id} zoom={instance?.getZoom()??1} onCommit={(dx,dy)=>{const next=structuredClone(design);next.annotations=next.annotations.map(n=>n.id===a.id?{...n,x:Math.max(-1000000,Math.min(1000000,n.x+dx)),y:Math.max(-1000000,Math.min(1000000,n.y+dy))}:n);onDesignChange(next)}}/><BoxHandle resize label={'Resize annotation '+a.id} zoom={instance?.getZoom()??1} onCommit={(dx,dy)=>{const next=structuredClone(design);next.annotations=next.annotations.map(n=>n.id===a.id?{...n,width:Math.max(20,Math.min(4000,n.width+dx)),height:Math.max(10,Math.min(4000,n.height+dy))}:n);onDesignChange(next)}}/></>}</div>)}
            {visibleFrames.map(frame=><div key={frame.id} className={'mg-group-frame'+(groupTarget===frame.id?' mg-frame-active':'')+(dropHighlight===frame.id?' mg-group-drop':'')+(collapsed.has(frame.id)?' mg-group-collapsed':'')} style={{left:frame.x,top:frame.y,width:collapsed.has(frame.id)?Math.min(frame.width,240):frame.width,height:collapsed.has(frame.id)?40:frame.height,background:design.groups[frame.id]?.fill,borderColor:design.groups[frame.id]?.stroke,borderRadius:design.groups[frame.id]?.radius,borderWidth:design.groups[frame.id]?.strokeWidth,color:design.groups[frame.id]?.ink}}>
              <button type="button" className="mg-frame-title nodrag nopan" title="Select or drag group; right-click for actions" onContextMenu={e=>{e.preventDefault();e.stopPropagation();selectFrame(frame.id);setGroupContext(frame.id)}} aria-label={'Group '+frame.label} aria-pressed={groupTarget===frame.id} style={{color:design.groups[frame.id]?.ink,background:design.groups[frame.id]?.fill,borderColor:design.groups[frame.id]?.stroke}}
                onClick={e=>{e.stopPropagation();selectFrame(frame.id)}}
                onPointerDown={e=>{
                  if(busy||e.button!==0)return
                  e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId)
                  const ids=new Set(descendantNodeIds(ir,frame.id))
                  dragFrame.current={id:frame.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,zoom:instance?.getZoom()??1,start:Object.fromEntries(nodes.filter(n=>ids.has(n.id)).map(n=>[n.id,{...n.position}])),frames:visibleFrames.filter(f=>!collapsed.has(f.id)).map(f=>({...f}))}
                  setGroupTarget(frame.id)
                }}
                onPointerMove={e=>{
                  const drag=dragFrame.current
                  if(!drag||drag.id!==frame.id||drag.pointer!==e.pointerId)return
                  e.stopPropagation()
                  let dx=(e.clientX-drag.x)/drag.zoom,dy=(e.clientY-drag.y)/drag.zoom
                  if(snap){dx=Math.round(dx/18)*18;dy=Math.round(dy/18)*18}
                  if(dropMembership&&instance)setDropHighlight(groupDropTarget(ir,drag.frames,instance.screenToFlowPosition({x:e.clientX,y:e.clientY}),frame.id))
                  setNodes(prev=>prev.map(n=>drag.start[n.id]?{...n,position:{x:drag.start[n.id].x+dx,y:drag.start[n.id].y+dy}}:n))
                }}
                onPointerUp={async e=>{
                  const drag=dragFrame.current
                  if(!drag||drag.pointer!==e.pointerId)return
                  e.stopPropagation();dragFrame.current=null;setDropHighlight(undefined)
                  let dx=(e.clientX-drag.x)/drag.zoom,dy=(e.clientY-drag.y)/drag.zoom
                  if(snap){dx=Math.round(dx/18)*18;dy=Math.round(dy/18)*18}
                  const positions=Object.fromEntries(Object.entries(drag.start).map(([id,p])=>[id,{x:p.x+dx,y:p.y+dy}]))
                  if(dropMembership&&instance&&(Math.abs(dx)+Math.abs(dy)>3)){const parent=groupDropTarget(ir,drag.frames,instance.screenToFlowPosition({x:e.clientX,y:e.clientY}),frame.id),oldParent=ir.subgraphs.find(g=>g.id===frame.id)?.parent;if(parent!==oldParent){const next=reparentSubgraph(ir,frame.id,parent);if(next&&await onChange(next,undefined,undefined,positions)){setIssue('');return}setNodes(prev=>prev.map(n=>drag.start[n.id]?{...n,position:drag.start[n.id]}:n));setIssue('Cannot move group here; the source hierarchy must remain valid.');return}}
                  commitLayout({direction:ir.direction,positions:{...memory.current.positions,...positions}})
                  setNodes(prev=>prev.map(n=>positions[n.id]?{...n,position:positions[n.id]}:n))
                }}
                onPointerCancel={e=>{const drag=dragFrame.current;if(drag?.pointer===e.pointerId){dragFrame.current=null;setDropHighlight(undefined);setNodes(prev=>prev.map(n=>drag.start[n.id]?{...n,position:drag.start[n.id]}:n))}}}
               >{frame.label}{collapsed.has(frame.id)?' ('+descendantNodeIds(ir,frame.id).length+' hidden)':''}</button>
              <button type="button" className="mg-frame-toggle nodrag nopan" aria-label={(collapsed.has(frame.id)?'Expand group ':'Collapse group ')+frame.label} onClick={e=>{e.stopPropagation();toggleCollapsed(frame.id)}}>{collapsed.has(frame.id)?'+':'−'}</button>
              {!collapsed.has(frame.id)&&!busy&&groupTarget===frame.id&&<BoxHandle resize label={'Resize group '+frame.label} zoom={instance?.getZoom()??1} onCommit={(dx,dy)=>{const next=structuredClone(design);next.groups[frame.id]={...next.groups[frame.id],width:Math.max(100,Math.min(4000,Math.round(frame.width+dx))),height:Math.max(80,Math.min(4000,Math.round(frame.height+dy)))};onDesignChange(next)}}/>}
            </div>)}
          </ViewportPortal>
          <Background gap={18} color={appearance?.primaryBorderColor} /><Controls showInteractive={false}/>{minimap&&<MiniMap pannable zoomable nodeColor={n=>typeof n.data.color==='string'?n.data.color:appearance?.primaryBorderColor??"#7186ae"}/>}
        </ReactFlow>
        <div className="mg-quick-add"><button type="button" aria-label="Quick add node" title="Add process (N)" disabled={busy} onClick={()=>{if(!consumeHold())void quickAction('standalone')}}>＋</button><button type="button" aria-label="Add named node" title="Choose label and shape" disabled={busy} onClick={()=>{setNamedAdd('standalone');setQuick(undefined);if(compact){setPaletteOpen(false);setInspectorOpen(false)}}}>＋…</button><button type="button" aria-label="Quick auto layout" title="Auto layout" disabled={busy} onClick={autoLayout}>Layout</button></div>
        {namedAdd&&<form className="mg-named-add" aria-label="Create named node" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void quickAction(namedAdd,String(f.get('shape')) as IRNode['shape'],String(f.get('label')??'').trim())}}>
          <label>New node label<input name="label" autoFocus required maxLength={160}/></label><label>New node shape<select name="shape" defaultValue="rect">{EDITABLE_SHAPES.map(s=><option key={s} value={s}>{SHAPE_NAMES[s]}</option>)}</select></label><div className="mg-actions"><button disabled={busy}>Create node</button><button type="button" onClick={()=>setNamedAdd(undefined)}>Cancel</button></div>
        </form>}
        {compact&&groupMode&&!selectionOpen&&<div className="mg-quick-selection" role="group" aria-label="Quick group actions"><small>{groupIds.length?groupIds.length+' selected':'Tap nodes'}</small><button type="button" disabled={busy||!groupIds.length} onClick={()=>setQuickGroup(v=>!v)}>Group</button><button type="button" disabled={busy||!groupIds.length} onClick={()=>void pasteGroup(copyFragment(ir,groupIds))}>Duplicate</button><button type="button" disabled={busy||!groupIds.length} onClick={()=>void deleteGroup()}>Delete</button><button type="button" onClick={()=>{setSelectionOpen(true);setQuickGroup(false)}}>More</button><button type="button" onClick={()=>{switchGroup();setQuickGroup(false)}}>Done</button>{quickGroup&&<form className="mg-quick-panel" onSubmit={async e=>{e.preventDefault();const label=String(new FormData(e.currentTarget).get('label')??'').trim(),result=createSubgraph(ir,groupIds,label);if(!result){setIssue('Choose a valid group name.');return}if(await onChange(result.ir))setQuickGroup(false)}}><label>New group name<input name="label" required maxLength={160} autoFocus/></label><button disabled={busy}>Create group</button></form>}</div>}
        {connecting&&<div className="mg-quick-connect" role="status">Tap a target node <button type="button" onClick={()=>setConnecting(undefined)}>Cancel connection</button></div>}
        {!namedAdd&&!connecting&&(node||edge)&&!groupMode&&<div className="mg-quick-selection" role="group" aria-label="Quick selection actions">
          <button type="button" disabled={busy} onClick={()=>setQuick(v=>v==='label'?undefined:'label')}>Edit</button>
          {node?<><button type="button" disabled={busy} onClick={()=>void quickAction('next')}>+ Next</button><button type="button" disabled={busy} onClick={()=>{setConnecting(node.id);setQuick(undefined);if(compact)setInspectorOpen(false)}}>Connect node</button></>:<><button type="button" disabled={busy||edge?.head!=='arrow'} onClick={()=>void quickAction('insert')}>Insert</button><button type="button" disabled={busy} onClick={()=>setQuick(v=>v==='style'?undefined:'style')}>Style</button></>}
          <button type="button" aria-expanded={quick==='more'} onClick={()=>setQuick(v=>v==='more'?undefined:'more')}>More actions</button>
          <button type="button" disabled={busy} onClick={()=>void remove()}>Delete selected</button>
          {quick==='label'&&<form className="mg-quick-panel" key={selected?.id} onSubmit={async e=>{e.preventDefault();const label=String(new FormData(e.currentTarget).get('label')??'').trim();if((node||label)&&!safeLabel(label)){setIssue('Use a plain-text label.');return}if(await mutate(d=>{if(node)d.nodes.find(n=>n.id===node.id)!.label=label;else d.edges.find(x=>x.id===edge!.id)!.label=label||undefined}))setQuick(undefined)}}>
            <label>Quick label<input autoFocus name="label" defaultValue={node?.label??edge?.label??''} required={!!node} maxLength={160} onFocus={e=>e.currentTarget.select()}/></label><button disabled={busy}>Apply label</button><button type="button" onClick={()=>setQuick(undefined)}>Cancel</button></form>}
          {quick==='more'&&<div className="mg-quick-panel">
            {node?<><button type="button" disabled={busy} onClick={()=>{setNamedAdd('next');setQuick(undefined)}}>Add named next</button><button type="button" disabled={busy} onClick={()=>{setNamedAdd('previous');setQuick(undefined)}}>Add named previous</button><button type="button" disabled={busy} onClick={()=>void quickAction('previous')}>Add previous</button><button type="button" disabled={busy} onClick={()=>void quickAction('next')}>Add branch</button><button type="button" disabled={busy} onClick={()=>void quickAction('duplicate-connected')}>Duplicate connected</button><button type="button" disabled={busy} onClick={()=>{setQuick(undefined);void add(node.shape,undefined,node)}}>Duplicate node</button><button type="button" onClick={()=>setQuick('shape')}>Change shape</button><button type="button" onClick={()=>setQuick('connections')}>Connections ({ir.edges.filter(e=>e.source===node.id||e.target===node.id).length})</button></>:<><button type="button" disabled={busy} onClick={()=>void endpoints(edge!.target,edge!.source)}>Reverse</button><button type="button" disabled={busy||edge?.head!=='arrow'} onClick={()=>{setNamedAdd('insert');setQuick(undefined)}}>Insert named node</button><button type="button" onClick={()=>setQuick('endpoints')}>Reconnect</button></>}
            <button type="button" onClick={()=>{setQuick(undefined);setInspectorOpen(true);if(compact)setPaletteOpen(false)}}>Properties</button></div>}
          {quick==='connections'&&node&&<div className="mg-quick-panel mg-connection-list" aria-label="Node connections">{ir.edges.filter(e=>e.source===node.id||e.target===node.id).map(e=><button type="button" key={e.id} onClick={()=>{setSelected({kind:'edge',id:e.id});setQuick(undefined);if(compact)setInspectorOpen(false)}}>{e.source} → {e.target}{e.label?' · '+e.label:''}</button>)}{!ir.edges.some(e=>e.source===node.id||e.target===node.id)&&<small>No connections yet.</small>}</div>}
          {quick==='style'&&edge&&<div className="mg-quick-panel">{(['solid','dotted','thick'] as EdgeStyle[]).map(style=><button type="button" key={style} disabled={busy} onClick={async()=>{if(await mutate(d=>setEdgeKind(d.edges.find(x=>x.id===edge.id)!,style,edge.head==='none'?'none':'arrow')))setQuick(undefined)}}>{style}</button>)}</div>}
          {quick==='shape'&&node&&<div className="mg-quick-panel">{EDITABLE_SHAPES.map(shape=><button type="button" key={shape} disabled={busy} onClick={async()=>{if(await mutate(d=>{d.nodes.find(n=>n.id===node.id)!.shape=shape}))setQuick(undefined)}}>{SHAPE_NAMES[shape]}</button>)}</div>}
          {quick==='endpoints'&&edge&&<form className="mg-quick-panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void endpoints(String(f.get('from')),String(f.get('to')))}}>{(['from','to'] as const).map(k=><label key={k}>{k}<select name={k} defaultValue={k==='from'?edge.source:edge.target}>{ir.nodes.map(n=><option key={n.id} value={n.id}>{n.label} · {n.id}</option>)}</select></label>)}<button disabled={busy}>Apply endpoints</button></form>}
        </div>}
        {menu&&<div ref={menuRef} className="mg-context" style={{left:menu.x,top:menu.y}} role="group" aria-label="Selection actions">
          {menuNode&&<><button type="button" disabled={busy} onClick={()=>{const id=menuNode.id;closeMenu();selectNode(id,true)}}>Edit label</button><button type="button" disabled={busy} onClick={()=>{closeMenu();void add(menuNode.shape,undefined,menuNode)}}>Duplicate</button></>}
          <button type="button" disabled={busy} onClick={()=>{const target=menu;closeMenu();void remove(target)}}>Delete {menu.kind}</button>
          <button type="button" onClick={closeMenu}>Close</button>
        </div>}
      </div>
      {inspectorOpen&&<><PanelResize panel="inspector" width={inspectorWidth} onResize={setInspectorWidth}/><aside className="mg-inspector" aria-label="Inspector">
        <div className="mg-inspector-heading">
          <div className="mg-inspector-identity"><strong>{node?'Node properties':edge?'Connection properties':'Properties'}</strong>{node?<small title={node.id+(node.subgraph?' · '+groupPath(ir,node.subgraph):'')}>ID: {node.id}</small>:edge?<small title={edge.source+' → '+edge.target}>{edge.source} → {edge.target}</small>:<small>No selection</small>}</div>
          {compact&&<button type="button" className="mg-inspector-orientation" aria-label={horizontalInspector?'Side inspector':'Horizontal inspector'} title={horizontalInspector?'Side inspector':'Horizontal inspector'} aria-pressed={horizontalInspector} onClick={()=>setHorizontalInspector(v=>!v)}>{horizontalInspector?'▥':'▤'}</button>}
          <button type="button" className="mg-inspector-close" aria-label="Close inspector" title="Close inspector" onClick={()=>setInspectorOpen(false)}>×</button>
        </div>
        {ir.subgraphs.length>0&&<details className="mg-inspector-hierarchy"><summary>Group hierarchy</summary><GroupTree ir={ir} active={groupTarget} collapsed={collapsed} onGroup={selectFrame} onNode={id=>{setSelected({kind:'node',id});if(!hidden.nodes.has(id))locate(id)}} onToggle={toggleCollapsed}/></details>}
        {node&&ir.subgraphs.length>0&&<label className="mg-inspector-field">Member of<select aria-label="Node group" disabled={busy} value={node.subgraph??''} onChange={e=>void moveMembership([node.id],e.target.value||undefined)}><option value="">Root / ungrouped</option>{ir.subgraphs.map(g=><option key={g.id} value={g.id}>{groupPath(ir,g.id)}</option>)}</select></label>}
        {node?.subgraph&&<small className="mg-inspector-group" title={groupPath(ir,node.subgraph)}>{groupPath(ir,node.subgraph)}</small>}
        {node ? <form className="mg-inspector-form" key={JSON.stringify(node)} onSubmit={e => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const label = String(f.get('label')).trim()
          const shape = String(f.get('shape')) as IRNode['shape']
          const color=String(f.get('fill')).trim(),borderColor=String(f.get('stroke')).trim(),className=String(f.get('className')??'')
          if (!safeLabel(label)|| (color&&!safeColor(color)) || (borderColor&&!safeColor(borderColor))) {setIssue('Use plain-text labels and #RRGGBB colors (or leave empty).'); return}
          mutate(d => {const n=d.nodes.find(n=>n.id===node.id)!;n.label=label;n.shape=shape;n.className=className||undefined;n.color=className?undefined:color||undefined;n.borderColor=className?undefined:borderColor||undefined})
        }}>
          <label className="mg-inspector-field mg-inspector-label">Label<input ref={labelInput} name="label" defaultValue={node.label} required maxLength={160}/></label>
          <label className="mg-inspector-field mg-inspector-shape">Shape<select name="shape" defaultValue={node.shape}>{EDITABLE_SHAPES.map(s=><option key={s} value={s}>{SHAPE_NAMES[s]}</option>)}</select></label>
          <label className="mg-inspector-field mg-inspector-class">Class<select name="className" defaultValue={node.className??''}><option value="">None</option>{(ir.classes??[]).map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select></label>
          <div className="mg-inspector-colors">
            <label>Fill<input name="fill" placeholder="#RRGGBB" defaultValue={node.color??''}/></label>
            <label>Border<input name="stroke" placeholder="#RRGGBB" defaultValue={node.borderColor??''}/></label>
          </div>
          <div className="mg-actions mg-inspector-actions"><button className="mg-inspector-apply" disabled={busy} type="submit">Apply</button><button disabled={busy} type="button" onClick={()=>void add(node.shape,undefined,node)}>Duplicate</button><button className="mg-inspector-delete" disabled={busy} type="button" onClick={()=>void remove()}>Delete</button></div>
        </form> : edge ? <form className="mg-inspector-form" key={JSON.stringify(edge)} onSubmit={e=>{
          e.preventDefault();const f=new FormData(e.currentTarget);const label=String(f.get('label')).trim()
          if(label&&!safeLabel(label)){setIssue('Use a plain-text edge label.');return}
          mutate(d=>{const item=d.edges.find(x=>x.id===edge.id)!;item.label=label||undefined;setEdgeKind(item,String(f.get('style')) as EdgeStyle,String(f.get('head')) as 'arrow'|'none')})
        }}>
          <label className="mg-inspector-field">Label<input name="label" defaultValue={edge.label??''} maxLength={160}/></label>
          <div className="mg-inspector-colors"><label>Line<select name="style" defaultValue={edge.style}><option value="solid">Solid</option><option value="dotted">Dotted</option><option value="thick">Thick</option></select></label>
          <label>Head<select name="head" defaultValue={edge.head}><option value="arrow">Arrow</option><option value="none">None</option></select></label></div>
          <div className="mg-actions mg-inspector-actions"><button className="mg-inspector-apply" disabled={busy} type="submit">Apply</button><button className="mg-inspector-delete" disabled={busy} type="button" onClick={()=>void remove()}>Delete</button></div>
        </form> : <small>Select a node or connection. Drag a handle to connect nodes.</small>}
        {compact&&node&&<div className="mg-touch-connect"><label>Connect to<select aria-label="Connect to node" value={connectTarget} onChange={e=>setConnectTarget(e.target.value)}><option value="">Choose node</option>{ir.nodes.filter(n=>n.id!==node.id&&!ir.edges.some(e=>e.source===node.id&&e.target===n.id)).map(n=><option key={n.id} value={n.id}>{n.id} · {n.label}</option>)}</select></label><button type="button" disabled={busy||!connectTarget} onClick={async()=>{if(!ir.nodes.some(n=>n.id===connectTarget)||connectTarget===node.id)return;if(await mutate(d=>{d.edges.push({id:'new-edge',source:node.id,target:connectTarget,style:'solid',head:'arrow',length:2})}))setConnectTarget('')}}>Connect</button></div>}
        {issue && <small role="alert">{issue}</small>}
      </aside></>}
    </div>
    {issue&&!inspectorOpen&&<small role="alert">{issue}</small>}
    {designOpen&&<DesignPanel ir={ir} design={design} positions={Object.fromEntries(nodes.map(n=>[n.id,n.position]))} selected={selected??undefined} onApply={onDesignChange} onClose={()=>setDesignOpen(false)}/>}
    <small className="mg-muted mg-canvas-hint">{ir.nodes.length} nodes · {ir.edges.length} edges · {ir.subgraphs.length} groups · {persistLayout?'Save stores node positions in the Mermaid file.':'Layout is separate from source; export/import JSON to persist manually.'} Double-click a node to edit. Ctrl/⌘+F find; Ctrl/⌘+D duplicate; Delete remove. Multi-select: Ctrl/⌘+C/V uses local copy.</small>
  </div>
}
