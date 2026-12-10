export const PANEL_LIMITS={
  palette:{min:120,max:230,initial:136},
  inspector:{min:180,max:300,initial:200}
} as const
export type Panel='palette'|'inspector'
export function clampPanelWidth(panel:Panel,width:number):number{
  const limits=PANEL_LIMITS[panel]
  return Number.isFinite(width)?Math.round(Math.max(limits.min,Math.min(limits.max,width))):limits.initial
}
export function resizePanel(panel:Panel,start:number,deltaX:number):number{
  return clampPanelWidth(panel,start+(panel==='palette'?deltaX:-deltaX))
}
