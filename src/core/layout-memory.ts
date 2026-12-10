import type { Direction, Positions } from './ir-types'
export interface LayoutMemory { direction: Direction | null; positions: Positions }
export function emptyLayout():LayoutMemory {return {direction:null,positions:{}}}
export function reconcilePositions(memory:LayoutMemory,direction:Direction,automatic:Positions):Positions {
  const next:Positions={}
  for(const id of Object.keys(automatic)){
    const old=memory.direction===direction&&Object.hasOwn(memory.positions,id)?memory.positions[id]:undefined
    next[id]=old&&Number.isFinite(old.x)&&Number.isFinite(old.y)?{...old}:{...automatic[id]}
  }
  return next
}

/** A drop placement is committed only after the graph/source candidate validates. */
export interface NodePlacement {id:string;x:number;y:number}
export function placeNode(memory:LayoutMemory,direction:Direction,placement:NodePlacement):LayoutMemory {
  if(!Number.isFinite(placement.x)||!Number.isFinite(placement.y))return memory
  if(!/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(placement.id)||Object.hasOwn(Object.prototype,placement.id))return memory
  const positions=memory.direction===direction?memory.positions:{}
  return {direction,positions:{...positions,[placement.id]:{x:placement.x,y:placement.y}}}
}

export interface LayoutHistory {past:LayoutMemory[];future:LayoutMemory[]}
export function emptyLayoutHistory():LayoutHistory{return {past:[],future:[]}}
function snapshot(memory:LayoutMemory):LayoutMemory{return structuredClone(memory)}
function equalLayout(a:LayoutMemory,b:LayoutMemory):boolean{
  const keys=Object.keys(a.positions)
  return a.direction===b.direction&&keys.length===Object.keys(b.positions).length&&keys.every(id=>Object.hasOwn(b.positions,id)&&a.positions[id].x===b.positions[id].x&&a.positions[id].y===b.positions[id].y)
}
export function recordLayout(history:LayoutHistory,before:LayoutMemory,after:LayoutMemory):LayoutHistory{
  if(equalLayout(before,after))return history
  return {past:[...history.past,snapshot(before)].slice(-50),future:[]}
}
export function stepLayout(history:LayoutHistory,current:LayoutMemory,direction:'undo'|'redo'):{history:LayoutHistory;memory:LayoutMemory}|null{
  if(direction==='undo'){
    const previous=history.past.at(-1)
    return previous?{history:{past:history.past.slice(0,-1),future:[snapshot(current),...history.future].slice(0,50)},memory:snapshot(previous)}:null
  }
  const next=history.future[0]
  return next?{history:{past:[...history.past,snapshot(current)].slice(-50),future:history.future.slice(1)},memory:snapshot(next)}:null
}
