import {useRef,useState} from 'react'
import type {ReactNode} from 'react'
type Target={label:string;element:HTMLElement}
/** Navigate the mounted editor's actual add controls, not a separate mutation path. */
export function StructuredEditorShell({children}:{children:ReactNode}){
  const root=useRef<HTMLDivElement>(null),[targets,setTargets]=useState<Target[]>([]),[open,setOpen]=useState(false)
  const collect=()=>{
    const el=root.current;if(!el)return
    const candidates=[...el.querySelectorAll<HTMLElement>('summary,form button:not([type="button"]),button[type="button"]')].filter(b=>/^Add\s|^Quick add\s|^New\s/.test(b.textContent?.trim()??'')&&!b.closest('[hidden]'))
    const result=candidates.filter(b=>b.tagName==='SUMMARY'||!b.closest('details')?.querySelector('summary')?.textContent?.startsWith('Add ')).map((element,i)=>{
      const parent=element.closest('.mg-sequence-item,.mg-mindmap-node'),title=parent?.querySelector('strong')?.textContent
      return {element,label:(element.textContent?.trim()??'Add')+(title?' · '+title:'')+' (#'+(i+1)+')'}
    })
    setTargets(result);setOpen(true)
  }
  const jump=(target:Target)=>{
    if(!root.current?.contains(target.element)){collect();return}
    const el=target.element
    for(let parent:HTMLElement|null=el;parent&&parent!==root.current;parent=parent.parentElement){if(parent instanceof HTMLDetailsElement)parent.open=true}
    const form=el.tagName==='SUMMARY'?el.parentElement?.querySelector('form'):el.closest('form')
    const focus=form?.querySelector<HTMLElement>('input:not([type=hidden]):not([readonly]),textarea,select')??el
    setOpen(false);requestAnimationFrame(()=>{focus.scrollIntoView({block:'nearest',inline:'nearest'});focus.focus({preventScroll:true})})
  }
  return <div className="mg-structured-shell">
    <div className="mg-structured-nav"><button type="button" aria-expanded={open} onClick={()=>open?setOpen(false):collect()}>Jump to add</button><button type="button" onClick={()=>root.current?.querySelector('.mg-sequence-editor')?.scrollTo({top:0,behavior:'instant'})}>Top</button></div>
    {open&&<div className="mg-structured-jumps" role="group" aria-label="Add destinations">{targets.map((t,i)=><button type="button" key={i} onClick={()=>jump(t)}>{t.label}</button>)}{!targets.length&&<small>No add forms in the current view.</small>}</div>}
    <div className="mg-structured-content" ref={root}>{children}</div>
  </div>
}
