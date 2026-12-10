import { describe,expect,it } from 'vitest'
import { clampPanelWidth,resizePanel,PANEL_LIMITS } from '../src/core/panel-sizing'
describe('bounded studio panel resizing',()=>{
  it('clamps the palette and inspector separately',()=>{
    expect(clampPanelWidth('palette',20)).toBe(120)
    expect(clampPanelWidth('palette',1000)).toBe(230)
    expect(clampPanelWidth('inspector',20)).toBe(180)
    expect(clampPanelWidth('inspector',1000)).toBe(300)
  })
  it('moves left and right separators in opposite width directions',()=>{
    expect(resizePanel('palette',136,20)).toBe(156)
    expect(resizePanel('inspector',200,20)).toBe(180)
    expect(resizePanel('inspector',200,-20)).toBe(220)
  })
  it('falls back for nonfinite input and reserves canvas space at desktop threshold',()=>{
    expect(clampPanelWidth('palette',NaN)).toBe(PANEL_LIMITS.palette.initial)
    expect(clampPanelWidth('inspector',Infinity)).toBe(PANEL_LIMITS.inspector.initial)
    expect(821-PANEL_LIMITS.palette.max-PANEL_LIMITS.inspector.max-16).toBeGreaterThan(250)
  })
})
