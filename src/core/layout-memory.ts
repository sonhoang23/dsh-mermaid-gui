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
