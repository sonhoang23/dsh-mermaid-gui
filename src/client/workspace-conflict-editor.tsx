import {useState} from 'react'
import type {ConflictReview} from '../core/workspace-conflict'
export function WorkspaceConflictEditor({review,busy,stale,onClose,onApply}:{review:ConflictReview;busy:boolean;stale:boolean;onClose:()=>void;onApply:(chosen:string)=>Promise<boolean>}){
  const [chosen,setChosen]=useState(review.merge.kind==='overlap'?'':review.merge.source)
  const [selected,setSelected]=useState(review.merge.kind!=='overlap')
  return <section className="mg-candidate" aria-label="Workspace conflict review">
    <div className="mg-panel-heading"><strong>Workspace conflict review</strong><button type="button" disabled={busy} onClick={onClose}>Cancel conflict review</button></div>
    <p>Compare the saved baseline, current disk and your draft. Adopting a resolution updates only the local draft and baseline. Save remains separate and checks the disk again.</p>
    {stale&&<p role="alert">Local draft or baseline changed. Reopen conflict review.</p>}
    <div className="mg-candidate-diff">
      <div><strong>Original baseline</strong><pre>{review.original.content}</pre></div>
      <div><strong>Current disk</strong><pre>{review.disk.content}</pre></div>
      <div><strong>Your draft</strong><pre>{review.draft}</pre></div>
    </div>
    <p role="status">{review.merge.kind==='overlap'?'Changes overlap. Choose a version explicitly or enter a manual merge.':review.merge.kind==='disjoint'?'Non-overlapping line changes combined. Review the proposed merge.':'No overlapping content changes. Review the proposed draft.'}</p>
    <div className="mg-actions">
      <button type="button" disabled={busy||stale} onClick={()=>{setChosen(review.disk.content);setSelected(true)}}>Use disk version</button>
      <button type="button" disabled={busy||stale} onClick={()=>{if(window.confirm('Use your draft instead of the current disk content? Disk will only change if you subsequently Save.')){setChosen(review.draft);setSelected(true)}}}>Use my draft</button>
    </div>
    <label className="mg-candidate-label">Resolved Mermaid source<textarea rows={5} maxLength={100000} disabled={busy||stale} value={chosen} onChange={e=>{setChosen(e.target.value);setSelected(true)}}/></label>
    <button type="button" disabled={busy||stale||!selected} onClick={()=>void onApply(chosen)}>Adopt resolved draft</button>
  </section>
}
