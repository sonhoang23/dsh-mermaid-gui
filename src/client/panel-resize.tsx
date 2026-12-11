import { useRef } from 'react'
import { PANEL_LIMITS,resizePanel,clampPanelWidth } from '../core/panel-sizing'
import type { Panel } from '../core/panel-sizing'

export function PanelResize({panel,width,onResize}:{panel:Panel;width:number;onResize:(width:number)=>void}){
  const drag=useRef<{id:number;x:number;start:number}|null>(null)
  const limits=PANEL_LIMITS[panel]
  const label=panel==='palette'?'Elements panel width':'Inspector panel width'
  return <div className="mg-panel-resize" data-panel={panel} role="separator" aria-orientation="vertical" aria-label={label}
    aria-valuemin={limits.min} aria-valuemax={limits.max} aria-valuenow={width} aria-valuetext={width+' pixels'} tabIndex={0}
    title={label+' — drag or use arrow keys; double-click to reset'}
    onPointerDown={e=>{
      if(e.button!==0||drag.current)return
      e.preventDefault();e.stopPropagation();e.currentTarget.focus()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={id:e.pointerId,x:e.clientX,start:width}
    }}
    onPointerMove={e=>{const d=drag.current;if(d?.id===e.pointerId)onResize(resizePanel(panel,d.start,e.clientX-d.x))}}
    onPointerUp={e=>{if(drag.current?.id===e.pointerId)drag.current=null}}
    onPointerCancel={e=>{const d=drag.current;if(d?.id===e.pointerId){onResize(d.start);drag.current=null}}}
    onLostPointerCapture={()=>{drag.current=null}}
    onDoubleClick={()=>onResize(limits.initial)}
    onKeyDown={e=>{
      let next:number
      if(e.key==='ArrowLeft')next=resizePanel(panel,width,-10)
      else if(e.key==='ArrowRight')next=resizePanel(panel,width,10)
      else if(e.key==='Home')next=limits.min
      else if(e.key==='End')next=limits.max
      else if(e.key==='Enter')next=limits.initial
      else return
      e.preventDefault();e.stopPropagation();onResize(clampPanelWidth(panel,next))
    }}
  />
}
