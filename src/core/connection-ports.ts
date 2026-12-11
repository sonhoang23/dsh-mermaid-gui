import type {Direction,NodeShape,MermaidIR} from './ir-types'
export const PORT_IDS=['top','right','bottom','left','top-left','top-right','bottom-left','bottom-right'] as const
export type PortId=typeof PORT_IDS[number]
export type PortCount=2|4|8
export type PortSide='top'|'right'|'bottom'|'left'
type Point={x:number;y:number}
export const isPort=(v:unknown):v is PortId=>typeof v==='string'&&PORT_IDS.includes(v as PortId)
export const portSide=(id:PortId):PortSide=>id.startsWith('top')?'top':id.startsWith('bottom')?'bottom':id as PortSide
export const defaultPorts=(direction:Direction):[PortId,PortId]=>direction==='LR'?['right','left']:direction==='RL'?['left','right']:direction==='BT'?['top','bottom']:['bottom','top']
export function visiblePorts(count:PortCount,direction:Direction,used:readonly PortId[]=[]):PortId[]{
  const requested=count===2?defaultPorts(direction):count===4?PORT_IDS.slice(0,4):PORT_IDS
  return PORT_IDS.filter(p=>requested.includes(p)||used.includes(p))
}
export const SHAPE_POLYGONS:Partial<Record<NodeShape,string>>={
  rhombus:'80,1 159,30 80,59 1,30',
  hexagon:'20,1 140,1 159,30 140,59 20,59 1,30',
  asymmetric:'1,1 138,1 159,30 138,59 1,59',
  parallelogram:'18,1 159,1 142,59 1,59',
  parallelogram_alt:'1,1 142,1 159,59 18,59',
  trapezoid:'20,1 140,1 159,59 1,59',
  trapezoid_alt:'1,1 159,1 140,59 20,59'
}
const rays:Record<PortId,Point>={top:{x:0,y:-30},right:{x:80,y:0},bottom:{x:0,y:30},left:{x:-80,y:0},'top-left':{x:-40,y:-30},'top-right':{x:40,y:-30},'bottom-left':{x:-40,y:30},'bottom-right':{x:40,y:30}}
const cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x
function intersect(poly:Point[],ray:Point):Point{
  let best=Infinity
  for(let i=0;i<poly.length;i++){
    const a={x:poly[i].x-80,y:poly[i].y-30},b=poly[(i+1)%poly.length],s={x:b.x-poly[i].x,y:b.y-poly[i].y}
    const d=cross(ray,s);if(Math.abs(d)<1e-9)continue
    const t=cross(a,s)/d,u=cross(a,ray)/d
    if(t>=0&&u>=-1e-9&&u<=1+1e-9)best=Math.min(best,t)
  }
  return Number.isFinite(best)?{x:80+ray.x*best,y:30+ray.y*best}:{x:80+ray.x,y:30+ray.y}
}
/** Geometry follows the existing canvas SVG viewBox, including its scaled circle.
 * Extra ports are quarter positions on upper/lower edges for rectangles, projected
 * radially onto the actual outline for polygons, circle and database. */
export function portPoint(shape:NodeShape,id:PortId,width=160,height=60,radius?:number):Point{
  const ray=rays[id],polygon=SHAPE_POLYGONS[shape]
  let p:Point
  if(polygon)p=intersect(polygon.split(' ').map(pair=>{const [x,y]=pair.split(',').map(Number);return {x,y}}),ray)
  else if(shape==='circle'){const t=28/Math.hypot(ray.x,ray.y);p={x:80+ray.x*t,y:30+ray.y*t}}
  else if(shape==='cylinder'){
    const top=Array.from({length:41},(_,i)=>{const t=i/40;return {x:1+158*t,y:10-34*t*(1-t)}})
    const bottom=Array.from({length:41},(_,i)=>{const t=1-i/40;return {x:1+158*t,y:50+34*t*(1-t)}})
    p=intersect([...top,...bottom],ray)
  }else if(shape==='subroutine')p=intersect([{x:1,y:1},{x:159,y:1},{x:159,y:59},{x:1,y:59}],ray)
  else {
    p={x:80+ray.x,y:30+ray.y}
    const r=Math.min(radius??(shape==='stadium'?30:shape==='round'?14:5),width/2,height/2)
    // For a narrow resized rounded rectangle, quarter ports may land on the arc.
    if(id.includes('-')&&width/4<r){
      const px=p.x/160*width,cx=id.endsWith('left')?r:width-r,dy=r-Math.sqrt(Math.max(0,r*r-(px-cx)**2))
      p.y=(id.startsWith('top')?dy:height-dy)/height*60
    }
  }
  return {x:p.x/160*width,y:p.y/60*height}
}
export function worldPort(rect:{x:number;y:number;width:number;height:number},shape:NodeShape,id:PortId,radius?:number):Point{
  const p=portPoint(shape,id,rect.width,rect.height,radius)
  return {x:rect.x+p.x,y:rect.y+p.y}
}
export type PortEdit={index:number;source:PortId;target:PortId}
/** A port drag edits exactly one semantic edge. Its writer preserves order and
 * the validated parse establishes the persisted edge ID, including parallel edges. */
export function portEdit(index:number,source:unknown,target:unknown,ir:MermaidIR):PortEdit{
  if(!Number.isInteger(index)||index<0||index>=ir.edges.length||!isPort(source)||!isPort(target))throw Error('Invalid connection ports.')
  return {index,source,target}
}
