import type { IRNode } from './ir-types'

/** Stable source order; search is a view operation, not a source mutation. */
export function findNodes(nodes:readonly IRNode[],query:string):IRNode[]{
  const q=query.trim().toLowerCase()
  return q?nodes.filter(n=>n.id.toLowerCase().includes(q)||n.label.toLowerCase().includes(q)):[]
}

type KeyInput={key:string;ctrlKey:boolean;metaKey:boolean;altKey:boolean;shiftKey:boolean;repeat:boolean;isComposing?:boolean}
export type CanvasCommand='search'|'duplicate'|'delete'|'clear'|'edit'|'copy'|'paste'|'add'|'connect'|'fit'
/** Call only from within the focused visual editor; never intercept form input or IME. */
export function canvasCommand(event:KeyInput,editing:boolean):CanvasCommand|undefined{
  if(editing||event.isComposing||event.repeat||event.altKey||event.shiftKey)return
  const key=event.key.toLowerCase()
  if(event.ctrlKey||event.metaKey)return key==='f'?'search':key==='d'?'duplicate':key==='c'?'copy':key==='v'?'paste':undefined
  if(key==='delete')return 'delete'
  if(key==='escape')return 'clear'
  if(key==='f2'||key==='enter')return 'edit'
  if(key==='n')return 'add'
  if(key==='c')return 'connect'
  if(key==='f')return 'fit'
}
