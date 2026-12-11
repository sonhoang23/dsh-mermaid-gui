import {splitStyle} from './diagram-style'
import type { Direction, Positions } from './ir-types'
import type { LayoutMemory } from './layout-memory'
import { safeId, readEditableFlow } from './safe-flowchart'
import { emptyLayout } from './layout-memory'
import { ensureTextSize } from './workspace'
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

/** Explicit workspace Save persists coordinates as one inert Mermaid comment.
 * File-local node IDs bind positions; unlike portable JSON, text/label edits
 * do not invalidate coordinates for unchanged IDs. No second file is written. */
const EMBEDDED_PREFIX='%% dsh-mermaid-layout-v1 '
const EMBEDDED_KEY='dsh-mermaid-embedded-layout-v1'
function embeddedLines(source:string):string[]{
  return source.split(/\r?\n/).filter(line=>line.trimStart().startsWith('%% dsh-mermaid-layout-'))
}
export function embeddedLayoutIdentity(source:string):string{
  return embeddedLines(source).join('\n')
}
function decodeEmbedded(line:string):{direction:Direction;positions:Positions}{
  if(!line.startsWith(EMBEDDED_PREFIX))throw Error('Unsupported embedded layout metadata.')
  const hex=line.slice(EMBEDDED_PREFIX.length)
  if(!hex||hex.length%2||hex.length>LAYOUT_LIMIT*2||!/^[0-9a-f]+$/.test(hex))throw Error('Invalid embedded layout encoding.')
  let json=''
  for(let i=0;i<hex.length;i+=2)json+=String.fromCharCode(parseInt(hex.slice(i,i+2),16))
  const value:unknown=JSON.parse(json)
  if(!object(value)||!object(value.positions)||!['TD','TB','LR','RL','BT'].includes(String(value.direction)))throw Error('Invalid embedded layout.')
  const direction=value.direction as Direction
  return {direction,positions:importLayout(json,EMBEDDED_KEY,direction,Object.keys(value.positions)).positions}
}
export function restoreEmbeddedLayout(source:string):LayoutMemory{
  try{
    const lines=embeddedLines(source),flow=readEditableFlow(splitStyle(source).body)
    if(lines.length!==1||!flow.ok)return emptyLayout()
    const saved=decodeEmbedded(lines[0])
    if(saved.direction!==flow.ir.direction)return emptyLayout()
    const ids=new Set(flow.ir.nodes.map(n=>n.id))
    return {direction:saved.direction,positions:Object.fromEntries(Object.entries(saved.positions).filter(([id])=>ids.has(id)))}
  }catch{return emptyLayout()}
}
export function writeEmbeddedLayout(source:string,memory:LayoutMemory):string{
  const flow=readEditableFlow(splitStyle(source).body)
  if(!flow.ok)throw Error('Layout can be saved only for an editable flowchart.')
  const lines=embeddedLines(source)
  // Do not silently remove malformed, unknown-version or duplicate metadata.
  if(lines.length>1)throw Error('Multiple embedded layout comments. Export layout JSON or resolve the comments in Source.')
  if(lines.length===1)decodeEmbedded(lines[0])
  const clean=lines.length?source.replace(/^%% dsh-mermaid-layout-v1 [0-9a-f]+(?:\r?\n|$)/m,''):source
  const ids=flow.ir.nodes.map(n=>n.id),allowed=new Set(ids)
  const positions=memory.direction===flow.ir.direction?Object.fromEntries(Object.entries(memory.positions).filter(([id])=>allowed.has(id)).sort(([a],[b])=>a.localeCompare(b))):{}
  if(!Object.keys(positions).length)return clean
  const json=exportLayout(EMBEDDED_KEY,flow.ir.direction,ids,{direction:flow.ir.direction,positions})
  const hex=Array.from(json,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')
  const eol=source.includes('\r\n')?'\r\n':'\n'
  const next=clean+(clean.endsWith('\n')?'':eol)+EMBEDDED_PREFIX+hex+eol
  ensureTextSize(next)
  return next
}
