import {useLayoutEffect,useRef,useState} from 'react'
/** Use actual embedded pane dimensions, not the browser viewport. */
export function useCompactPane(){
  const ref=useRef<HTMLElement>(null),[compact,setCompact]=useState(false)
  useLayoutEffect(()=>{
    const el=ref.current;if(!el)return
    const update=()=>{const {width,height}=el.getBoundingClientRect();if(width>0&&height>0){el.style.setProperty('--mg-pane-height',height+'px');setCompact(width<=720||height<=460)}}
    update()
    const observer=new ResizeObserver(update);observer.observe(el)
    return ()=>observer.disconnect()
  },[])
  return {ref,compact}
}
