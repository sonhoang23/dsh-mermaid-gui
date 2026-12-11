import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
type Target={label:string;element:HTMLElement;section:boolean}
type Menu='add'|'sections'
const text=(el:Element|null|undefined)=>el?.textContent?.trim()??''
const context=(el:HTMLElement)=>{
  const parent=el.closest('.mg-sequence-item,.mg-mindmap-node')
  return text(parent?.querySelector('.mg-sequence-item-head strong'))
}
const available=(el:HTMLElement)=>!el.closest('[hidden]')&&!(el instanceof HTMLButtonElement&&el.disabled)
/** Navigate mounted controls without changing Mermaid or discarding form drafts. */
export function StructuredEditorShell({children,preview}:{children:ReactNode;preview:ReactNode}){
  const root=useRef<HTMLDivElement>(null),search=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement|null>(null)
  const [targets,setTargets]=useState<Target[]>([]),[menu,setMenu]=useState<Menu>(),[query,setQuery]=useState(''),[showPreview,setShowPreview]=useState(false)
  const collect=(kind:Menu)=>{
    const el=root.current;if(!el)return
    const selector=kind==='add'?'summary,form button:not([type="button"]),button[type="button"]':'.mg-panel-heading,.mg-sequence-item-head'
    const candidates=[...el.querySelectorAll<HTMLElement>(selector)].filter(b=>available(b)&&(kind==='sections'||/^(?:Add|Quick add|New|Named)\s/.test(text(b))))
    const list=candidates.filter(b=>kind==='sections'||b.tagName==='SUMMARY'||!b.closest('details')?.querySelector('summary')?.textContent?.startsWith('Add ')).map((element,i)=>{
      const title=kind==='sections'?text(element.querySelector('strong')):text(element)
      const parent=kind==='add'?context(element):''
      return {element,section:kind==='sections',label:(title||'Section')+(parent?' · '+parent:'')+' (#'+(i+1)+')'}
    })
    setTargets(list);setQuery('');setMenu(kind)
  }
  const close=()=>{setMenu(undefined);setQuery('');requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))}
  useEffect(()=>{if(menu)search.current?.focus({preventScroll:true})},[menu])
  const jump=(target:Target)=>{
    const el=target.element
    if(!root.current?.contains(el)||!available(el)){if(menu)collect(menu);return}
    for(let parent:HTMLElement|null=el;parent&&parent!==root.current;parent=parent.parentElement){if(parent instanceof HTMLDetailsElement)parent.open=true}
    const form=el.tagName==='SUMMARY'?el.parentElement?.querySelector('form'):el.closest('form')
    // A contextual type=button is a destination, not permission to execute it.
    const focus=target.section?el:(el instanceof HTMLButtonElement&&el.type==='button'?el:form?.querySelector<HTMLElement>('input:not([type=hidden]):not([readonly]):not(:disabled),textarea:not(:disabled),select:not(:disabled)')??el)
    if(target.section&&!focus.hasAttribute('tabindex'))focus.tabIndex=-1
    setMenu(undefined);setQuery('')
    requestAnimationFrame(()=>{if(focus.isConnected){focus.scrollIntoView({block:'start',inline:'nearest'});focus.focus({preventScroll:true})}})
  }
  const filtered=targets.filter(t=>t.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className="mg-structured-shell">
    <div className="mg-structured-nav">
      <button type="button" disabled={showPreview} aria-expanded={menu==='add'} onClick={e=>{trigger.current=e.currentTarget;menu==='add'?close():collect('add')}}>Jump to add</button>
      <button type="button" disabled={showPreview} aria-expanded={menu==='sections'} onClick={e=>{trigger.current=e.currentTarget;menu==='sections'?close():collect('sections')}}>Find section</button>
      <button type="button" disabled={showPreview} onClick={()=>{setMenu(undefined);root.current?.querySelector('.mg-sequence-editor')?.scrollTo({top:0,behavior:'instant'})}}>Top</button>
      <button type="button" aria-pressed={showPreview} onClick={()=>{setMenu(undefined);setQuery('');setShowPreview(v=>!v)}}>{showPreview?'Back to editor':'Diagram preview'}</button>
    </div>
    {menu&&<div className="mg-structured-jumps" role="group" aria-label={menu==='add'?'Add destinations':'Section destinations'} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}else if(e.key==='Enter'&&e.target===search.current&&filtered.length===1){e.preventDefault();jump(filtered[0])}}}>
      <div className="mg-structured-search"><input ref={search} aria-label="Filter destinations" placeholder={menu==='add'?'Find an add action…':'Find a section…'} value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" aria-label="Close destinations" onClick={close}>Close</button></div>
      <small role="status">{filtered.length} destinations</small>
      <div className="mg-structured-results">{filtered.map(t=><button type="button" key={t.label} onClick={()=>jump(t)}>{t.label}</button>)}{!filtered.length&&<small>No matching destinations.</small>}</div>
    </div>}
    <div className="mg-structured-content" hidden={showPreview} ref={root}>{children}</div>
    {showPreview&&<div className="mg-structured-preview" role="region" aria-label="Structured diagram preview">{preview}</div>}
  </div>
}
