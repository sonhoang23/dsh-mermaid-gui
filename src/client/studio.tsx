import { useEffect, useMemo, useRef, useState } from 'react'
import flowStyles from '@xyflow/react/dist/style.css'
import styles from './studio.css'
import { Canvas } from './canvas'
import { readEditableFlow, writeEditableFlow } from '../core/safe-flowchart'
import type { MermaidIR } from '../core/ir-types'
import { render, validate } from './renderer'
import { emptyLayout } from '../core/layout-memory'

const SAMPLE = 'flowchart TD\n  A[Start] --> B{Valid?}\n  B --> C[Finish]\n'
type Mode = 'Visual' | 'Source' | 'Split' | 'Preview'
type History = { past: string[]; current: string; future: string[] }
function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], {type}))
  const a = document.createElement('a'); a.href=url; a.download=name; a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function Preview({ svg }: {svg:string}) {
  const [url,setUrl]=useState('')
  useEffect(() => {
    if (!svg) {setUrl('');return}
    const u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
    setUrl(u);return ()=>URL.revokeObjectURL(u)
  },[svg])
  return <div className="mg-preview">{url ? <img src={url} alt="Mermaid diagram preview"/> : <span className="mg-muted">No valid preview yet.</span>}</div>
}
export function Studio() {
  const [mode,setMode]=useState<Mode>('Visual')
  const [history,setHistory]=useState<History>({past:[],current:SAMPLE,future:[]})
  const source=history.current
  const sourceRef=useRef(source); sourceRef.current=source
  const [filename,setFilename]=useState('diagram.mmd')
  const [preview,setPreview]=useState<{source:string;svg:string;error:string}>({source:'',svg:'',error:''})
  const [issue,setIssue]=useState('')
  const [busy,setBusy]=useState(false)
  const [expanded,setExpanded]=useState(false)
  const input=useRef<HTMLInputElement>(null)
  const memory=useRef(emptyLayout())
  const [documentKey,setDocumentKey]=useState(0)
  const mutationPending=useRef(false)
  const revision=useRef(0)
  const savedSource=useRef(SAMPLE)
  const flow=useMemo(()=>readEditableFlow(source),[source])
  const commit=(next:string) => {
    if(next===sourceRef.current)return
    sourceRef.current=next;revision.current++
    setHistory(h=>({past:[...h.past,h.current].slice(-100),current:next,future:[]}))
    setIssue('')
  }
  const undo=()=>{if(!mutationPending.current){revision.current++;setHistory(h=>h.past.length?{past:h.past.slice(0,-1),current:h.past[h.past.length-1],future:[h.current,...h.future]}:h)}}
  const redo=()=>{if(!mutationPending.current){revision.current++;setHistory(h=>h.future.length?{past:[...h.past,h.current],current:h.future[0],future:h.future.slice(1)}:h)}}
  const openDocument=(next:string,name:string)=>{
    memory.current=emptyLayout();setDocumentKey(k=>k+1)
    sourceRef.current=next;revision.current++;savedSource.current=next;setHistory({past:[],current:next,future:[]})
    setFilename(name);setIssue('')
  }
  useEffect(()=>{
    let cancelled=false
    const timer=setTimeout(()=>{
      if(!source.trim()){setPreview({source,svg:'',error:'Empty source'});return}
      void render(source).then(svg=>{if(!cancelled)setPreview({source,svg,error:''})},
        err=>{if(!cancelled)setPreview({source,svg:'',error:String(err?.message??err)})})
    },250)
    return ()=>{cancelled=true;clearTimeout(timer)}
  },[source])
  const canEdit=flow.ok && preview.source===source && !preview.error && Boolean(preview.svg)
  const mutate=async (ir:MermaidIR)=>{
    const base=sourceRef.current,baseRevision=revision.current
    if(!canEdit||mutationPending.current)return
    mutationPending.current=true;setBusy(true);setIssue('')
    try {
      const next=writeEditableFlow(ir)
      await validate(next)
      if(sourceRef.current===base&&revision.current===baseRevision)commit(next)
    }catch(e){setIssue(String(e instanceof Error?e.message:e))}
    finally{mutationPending.current=false;setBusy(false)}
  }
  return <section className={'dsh-mermaid-studio'+(expanded?' mg-expanded':'')} onKeyDown={e=>{
    if(e.key==='Escape'&&expanded){setExpanded(false);return}
    if(e.target instanceof HTMLElement && (e.target.matches('input,textarea,select')||e.target.isContentEditable))return
    if(!(e.ctrlKey||e.metaKey))return
    if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
    else if(e.key.toLowerCase()==='y'){e.preventDefault();redo()}
  }}>
    <style>{flowStyles}</style><style>{styles}</style>
    <header className="mg-toolbar"><strong>Mermaid Studio</strong><span className="mg-muted">{filename}</span>
      <button disabled={busy} onClick={()=>{if(source!==savedSource.current&&!window.confirm('Start a new diagram? Export the current draft first if needed.'))return;openDocument(SAMPLE,'diagram.mmd');setMode('Visual')}}>New</button>
      <button disabled={busy} onClick={()=>{if(source===savedSource.current||window.confirm('Replace the current draft? Export it first if needed.'))input.current?.click()}}>Import</button>
      <input ref={input} hidden type="file" accept=".mmd,.mermaid,.txt" onChange={async e=>{
        const el=e.currentTarget;const f=el.files?.[0];el.value=''
        if(!f)return
        if(f.size>100_000){setIssue('File exceeds 100 KB.');return}
        try{const base=revision.current;const text=await f.text();if(revision.current!==base){setIssue('Draft changed while reading the file. Import again.');return}openDocument(text,f.name)}catch(err){setIssue(String(err))}
      }}/>
      <button onClick={undo} disabled={!history.past.length||busy}>Undo</button>
      <button onClick={redo} disabled={!history.future.length||busy}>Redo</button>
      <button onClick={()=>download(filename,source,'text/plain;charset=utf-8')}>MMD ↓</button>
      <button disabled={preview.source!==source||!preview.svg} onClick={()=>download(filename.replace(/\.[^.]+$/,'')+'.svg',preview.svg,'image/svg+xml')}>SVG ↓</button>
      <button aria-pressed={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Restore':'Expand'}</button>
    </header>
    <nav className="mg-toolbar" aria-label="Editor mode">{(['Visual','Source','Split','Preview'] as Mode[]).map(m=>
      <button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m}</button>)}</nav>
    {issue && <div className="mg-status" role="alert">{issue}</div>}
    {preview.source===source && preview.error && <div className="mg-status" role="status">{preview.error}</div>}
    <main className={'mg-workspace mg-mode-'+mode.toLowerCase()}>
      {(mode==='Visual'||mode==='Split') && (flow.ok ?
        <Canvas key={documentKey} ir={flow.ir} onChange={next=>void mutate(next)} busy={busy||!canEdit} memory={memory}/> :
        <div className="mg-fallback"><p>{flow.reason}</p><button onClick={()=>setMode('Source')}>Open Source</button></div>)}
      {(mode==='Source'||mode==='Split') && <textarea className="mg-source" aria-label="Mermaid source" spellCheck={false} value={source} onChange={e=>commit(e.target.value)}/>}
      {mode==='Preview' && <Preview svg={preview.source===source?preview.svg:''}/>}
    </main>
    <footer className="mg-toolbar mg-muted">{preview.source!==source?'Validating…':preview.error?'Preview unavailable':'Mermaid valid · Local rendering'}
      <span>Experimental · Import/export only; no workspace save.</span></footer>
  </section>
}
