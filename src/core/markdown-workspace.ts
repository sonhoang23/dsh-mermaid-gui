import {indexMermaidFences,replaceMermaidFence} from './markdown-fences'
import {saveWorkspace,validMtime,WorkspaceConflict} from './workspace'
import type {Snapshot,WorkspaceAccess} from './workspace'
const equal=(a:Snapshot,b:Snapshot)=>a.content===b.content&&a.mtimeMs===b.mtimeMs
const lf=(s:string)=>s.replace(/\r\n/g,'\n')
/** Project one selected fence onto Studio's existing file-backed interface.
 * The whole-document baseline remains private to this binding. External
 * modifications invalidate the selection, rather than guessing a new fence. */
export function bindMarkdownFence(file:WorkspaceAccess,original:Snapshot,fenceId:string):{access:WorkspaceAccess;initial:Snapshot;openingLine:number}{
  const fence=indexMermaidFences(original.content).find(f=>f.id===fenceId)
  if(!fence)throw Error('Selected Mermaid fence not found.')
  let document={...original},id=fence.id,display=fence.source,uncertain=false
  const stale=()=>new WorkspaceConflict()
  const current=async(signal?:AbortSignal)=>{
    if(uncertain)throw Error('Markdown save status uncertain. Export the draft and reopen the document.')
    const actual=await file.read(signal)
    if(!equal(actual,document))throw stale()
    return actual
  }
  const access:WorkspaceAccess={
    async read(signal){await current(signal);return {content:display,mtimeMs:document.mtimeMs}},
    async write(draft,mtime){
      if(!validMtime(document.mtimeMs)||mtime!==document.mtimeMs)throw stale()
      const actual=await current(),next=replaceMermaidFence(actual,document,id,draft)
      // Re-index before write to prove the selected fence still exists.
      const projected=indexMermaidFences(next).find(f=>f.openingLine===fence.openingLine)
      if(!projected)throw Error('Markdown fence changed.')
      const saved=await saveWorkspace(file,document,next)
      uncertain=true
      const verified=await file.read()
      // Better Sidebar preserves the detected disk encoding and EOL; its read
      // contract may normalize CRLF. Verify the returned text and revision.
      if(verified.mtimeMs!==saved.mtimeMs||lf(verified.content)!==lf(next))throw Error('Markdown write status uncertain. Export the draft and reopen.')
      const selected=indexMermaidFences(verified.content).find(f=>f.openingLine===fence.openingLine)
      if(!selected)throw Error('Saved Markdown fence is unavailable. Reopen.')
      document=verified;id=selected.id;display=draft;uncertain=false
      return saved.mtimeMs!
    }
  }
  return {access,initial:{content:display,mtimeMs:document.mtimeMs},openingLine:fence.openingLine}
}
