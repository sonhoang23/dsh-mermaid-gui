import {describe,it,expect} from 'vitest'
import {needsCompactPane} from '../src/core/pane-layout'
describe('embedded pane layout budget',()=>{
  it('uses focus layout on docked desktop sizes, not just phones',()=>{
    for(const [w,h] of [[390,844],[780,750],[960,700],[1100,620],[1400,570]])expect(needsCompactPane(w,h)).toBe(true)
  })
  it('allows full workbench only with both adequate width and height',()=>{
    expect(needsCompactPane(1180,620)).toBe(false)
    expect(needsCompactPane(1440,900)).toBe(false)
    expect(needsCompactPane(0,0)).toBe(false)
  })
})
