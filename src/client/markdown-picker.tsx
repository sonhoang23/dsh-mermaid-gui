import {useEffect,useRef,useState} from 'react'
import {indexMermaidFences,replaceMermaidFence} from '../core/markdown-fences'
import type {MermaidFence} from '../core/markdown-fences'
import type {Snapshot} from '../core/workspace'
import {MAX_SOURCE_BYTES} from '../core/workspace'
export interface MarkdownBinding{filename:string;original:Snapshot;fenceId:string}
export function MarkdownPicker({busy,onClose,onOpen,initialFile}:{initialFile?:File;busy:boolean;onClose:()=>void;onOpen:(source:string,binding:MarkdownBinding)=>void}){
  const [file,setFile]=useState<{filename:string;original:Snapshot;fences:MermaidFence[]}>(),[error,setError]=useState('')
  const readId=useRef(0)
  useEffect(()=>()=>{readId.current++},[])
  async function load(selected:File){const id=++readId.current;setFile(undefined);setError('');if(selected.size>MAX_SOURCE_BYTES){setError('File exceeds 100 KB.');return}try{const content=await selected.text(),fences=indexMermaidFences(content);if(id===readId.current)setFile({filename:selected.name,original:{content,mtimeMs:selected.lastModified},fences})}catch(err){if(id===readId.current)setError(String(err instanceof Error?err.message:err))}}
  useEffect(()=>{if(initialFile)void load(initialFile)},[initialFile])
  return <section className="mg-candidate" aria-label="Import Markdown">
    <div className="mg-panel-heading"><strong>Import Markdown</strong><button onClick={onClose}>Cancel Markdown import</button></div>
    <p>Open one top-level Mermaid fence in the standalone editor. Export an updated Markdown copy; the original file is never written. Documents containing ambiguous Markdown containers or HTML are refused.</p>
    <label>Markdown file<input type="file" accept=".md,.markdown,text/markdown" disabled={busy} onChange={async e=>{
      const selected=e.target.files?.[0],id=++readId.current;setFile(undefined);setError('')
      if(!selected)return
      if(selected.size>MAX_SOURCE_BYTES){setError('File exceeds 100 KB.');return}
      try{const content=await selected.text(),fences=indexMermaidFences(content);if(id!==readId.current)return;setFile({filename:selected.name,original:{content,mtimeMs:selected.lastModified},fences})}
      catch(err){if(id===readId.current)setError(String(err instanceof Error?err.message:err))}
    }}/></label>
    {error&&<p role="alert">{error}</p>}
    {file&&(!file.fences.length?<p role="status">No supported Mermaid fences.</p>:file.fences.map(fence=><button key={fence.id} disabled={busy} onClick={()=>onOpen(fence.source,{filename:file.filename,original:file.original,fenceId:fence.id})}>Open fence at line {fence.openingLine}</button>))}
  </section>
}
export function exportMarkdown(binding:MarkdownBinding,draft:string):string{return replaceMermaidFence(binding.original,binding.original,binding.fenceId,draft)}
