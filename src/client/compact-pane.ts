import {useLayoutEffect,useRef,useState} from 'react'
import {needsCompactPane} from '../core/pane-layout'
/** Use actual embedded pane dimensions, not the browser viewport. */
export function useCompactPane(focus=false){
  const ref=useRef<HTMLElement>(null),[autoCompact,setAutoCompact]=useState(false)
  useLayoutEffect(()=>{
    const el=ref.current;if(!el)return
    const update=()=>{const {width,height}=el.getBoundingClientRect();if(width>0&&height>0){el.style.setProperty('--mg-pane-height',height+'px');setAutoCompact(needsCompactPane(width,height))}}
    update()
    const observer=new ResizeObserver(update);observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  return {ref,compact:autoCompact||focus,autoCompact}
}
