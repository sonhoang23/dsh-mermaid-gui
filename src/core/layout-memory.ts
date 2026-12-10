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
