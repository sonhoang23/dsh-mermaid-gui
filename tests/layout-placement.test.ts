import { describe,expect,it } from 'vitest'
import { emptyLayout,placeNode,reconcilePositions } from '../src/core/layout-memory'
import { EDITABLE_SHAPES,safeLabel } from '../src/core/safe-flowchart'
import { isPaletteShape,shapeLabel } from '../src/client/palette'
describe('palette placement',()=>{
  it('keeps existing positions and applies a validated drop without mutating memory',()=>{
    const before=placeNode(emptyLayout(),'TD',{id:'A',x:12,y:34})
    const after=placeNode(before,'TD',{id:'N1',x:100,y:200})
    expect(before.positions).toEqual({A:{x:12,y:34}})
    expect(reconcilePositions(after,'TD',{A:{x:0,y:0},N1:{x:0,y:0}})).toEqual({A:{x:12,y:34},N1:{x:100,y:200}})
  })
  it('resets old placements on a direction change and ignores unsafe coordinates',()=>{
    const before=placeNode(emptyLayout(),'TD',{id:'A',x:1,y:2})
    expect(placeNode(before,'LR',{id:'N1',x:3,y:4})).toEqual({direction:'LR',positions:{N1:{x:3,y:4}}})
    expect(placeNode(before,'TD',{id:'N1',x:NaN,y:4})).toBe(before)
    expect(placeNode(before,'TD',{id:'constructor',x:1,y:2})).toBe(before)
  })
  it.each(EDITABLE_SHAPES)('accepts safe palette shape %s',shape=>{
    expect(isPaletteShape(shape)).toBe(true)
    expect(safeLabel(shapeLabel(shape))).toBe(true)
  })
  it('refuses an unrecognized drag payload',()=>{
    expect(isPaletteShape('unknown')).toBe(false)
    expect(isPaletteShape('')).toBe(false)
  })
})
