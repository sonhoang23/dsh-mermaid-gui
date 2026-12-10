import type { Direction, Positions } from './ir-types'
import type { LayoutMemory } from './layout-memory'
import { safeId } from './safe-flowchart'
export const LAYOUT_LIMIT=100_000
const COORD_LIMIT=1_000_000
interface LayoutFile {format:'dsh-mermaid-layout';version:1;sourceKey:string;direction:Direction;positions:Positions}
/** Portable source identity for accidental mismatch detection, not authentication. */
export function layoutSourceKey(source:string):string{
  let a=2166136261,b=0x9e3779b9
  for(let i=0;i<source.length;i++){const c=source.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}
  return source.length+':'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')
}
const object=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value)
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=COORD_LIMIT
function checkedPositions(value:unknown,ids:readonly string[]):Positions{
  if(!object(value)||Object.keys(value).length>500)throw Error('Invalid or over-limit layout positions.')
  const allowed=new Set(ids),out:Positions={}
  for(const [id,p] of Object.entries(value)){
    if(!safeId(id)||!allowed.has(id)||!object(p)||Object.keys(p).length!==2||!finite(p.x)||!finite(p.y))throw Error('Layout has unknown node IDs or invalid coordinates.')
    out[id]={x:p.x,y:p.y}
  }
  return out
}
export function exportLayout(source:string,direction:Direction,ids:readonly string[],memory:LayoutMemory):string{
  const file:LayoutFile={format:'dsh-mermaid-layout',version:1,sourceKey:layoutSourceKey(source),direction,positions:checkedPositions(memory.direction===direction?memory.positions:{},ids)}
  return JSON.stringify(file,null,2)+'\n'
}
export function importLayout(text:string,source:string,direction:Direction,ids:readonly string[]):LayoutMemory{
  if(text.length>LAYOUT_LIMIT)throw Error('Layout file exceeds 100 KB.')
  const value:unknown=JSON.parse(text)
  if(!object(value)||Object.keys(value).length!==5||value.format!=='dsh-mermaid-layout'||value.version!==1)throw Error('Unsupported layout format or version.')
  if(value.sourceKey!==layoutSourceKey(source)||value.direction!==direction)throw Error('Layout belongs to different Mermaid source or direction.')
  return {direction,positions:checkedPositions(value.positions,ids)}
}
