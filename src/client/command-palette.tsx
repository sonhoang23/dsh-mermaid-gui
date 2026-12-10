import {useEffect,useRef,useState} from 'react'
export interface Command {id:string;label:string;keywords?:string;disabled?:boolean;run:()=>void}
export function CommandPalette({commands,onClose}:{commands:Command[];onClose:()=>void}){
  const [query,setQuery]=useState(''),[index,setIndex]=useState(0)
  const input=useRef<HTMLInputElement>(null)
  const results=commands.filter(c=>!c.disabled&&query.trim().toLowerCase().split(/\s+/).every(word=>(c.label+' '+(c.keywords??'')).toLowerCase().includes(word)))
  useEffect(()=>{input.current?.focus()},[])
  const run=(c:Command)=>{onClose();c.run()}
  return <section className="mg-candidate mg-command-palette" aria-label="Command palette" onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setIndex(i=>Math.max(0,Math.min(results.length-1,i+(e.key==='ArrowDown'?1:-1))))}
    if(e.key==='Enter'&&e.target===input.current&&results[index]){e.preventDefault();run(results[index])}
  }}><div className="mg-panel-heading"><strong>Commands</strong><button type="button" onClick={onClose}>Close commands</button></div>
    <label>Search commands<input ref={input} value={query} onChange={e=>{setQuery(e.target.value);setIndex(0)}} placeholder="Type a command"/></label>
    <div className="mg-command-results">{results.map((c,i)=><button type="button" key={c.id} data-active={i===index} onClick={()=>run(c)}>{c.label}</button>)}</div>
    {!results.length&&<p role="status">No matching commands.</p>}
  </section>
}
