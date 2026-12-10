import {useEffect,useRef,useState} from 'react'
import {formatCandidate,reviewCandidate} from '../core/diagram-candidate'
import type {DraftScope,ReviewedCandidate} from '../core/diagram-candidate'
import {render} from './renderer'
import {convertDiagram} from '../core/diagram-conversion'
import type {ConversionProposal} from '../core/diagram-conversion'
import {detectDiagram} from '../core/diagram-registry'
function CandidatePreview({svg}:{svg:string}){
  const [url,setUrl]=useState('')
  useEffect(()=>{const next=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));setUrl(next);return ()=>URL.revokeObjectURL(next)},[svg])
  return url?<img className="mg-candidate-preview" src={url} alt="Proposed diagram preview"/>:null
}
export function CandidateEditor({base,current,busy,onClose,onApply}:{base:DraftScope;current:DraftScope;busy:boolean;onClose:()=>void;onApply:(candidate:ReviewedCandidate)=>boolean}){
  const [draft,setDraft]=useState(base.source),[review,setReview]=useState<ReviewedCandidate>(),[error,setError]=useState(''),[pending,setPending]=useState(false)
  const [conversion,setConversion]=useState<ConversionProposal>()
  const kind=detectDiagram(base.source)?.kind,target=kind==='mindmap'?'flowchart':kind==='flowchart'?'mindmap':undefined
  const request=useRef(0),controller=useRef<AbortController>()
  useEffect(()=>()=>{request.current++;controller.current?.abort()},[])
  const stale=base.documentId!==current.documentId||base.revision!==current.revision||base.source!==current.source
  function change(next:string){controller.current?.abort();request.current++;setPending(false);setReview(undefined);setError('');setConversion(undefined);setDraft(next)}
  async function check(){
    controller.current?.abort();const active=new AbortController();controller.current=active
    const id=++request.current;setReview(undefined);setError('');setPending(true)
    try{const candidate=await reviewCandidate(base,draft,source=>render(source,active.signal));if(request.current===id)setReview(candidate)}
    catch(err){if(request.current===id)setError(String(err instanceof Error?err.message:err))}
    finally{if(request.current===id)setPending(false)}
  }
  return <section className="mg-candidate" aria-label="Review proposed change">
    <div className="mg-panel-heading"><strong>Review proposed change</strong><button type="button" onClick={onClose}>Cancel review</button></div>
    <p>Paste a proposed Mermaid source or format the original. Nothing changes until Apply; workspace Save remains separate.</p>
    {stale&&<p role="alert">Draft changed since review. Cancel and open a new review.</p>}
    <label className="mg-candidate-label">Proposed Mermaid source<textarea value={draft} maxLength={100000} onChange={e=>change(e.target.value)} rows={5}/></label>
    <div className="mg-actions">
      <button type="button" disabled={stale||busy||pending} onClick={()=>{try{change(formatCandidate(base.source))}catch(err){setError(String(err instanceof Error?err.message:err))}}}>Format original</button>
      {target&&<button type="button" disabled={stale||busy||pending} onClick={()=>{try{const proposal=convertDiagram(base.source,target);change(proposal.source);setConversion(proposal)}catch(err){setError(String(err instanceof Error?err.message:err))}}}>Convert to {target}</button>}
      <button type="button" disabled={stale||busy||pending||draft===base.source} onClick={()=>void check()}>{pending?'Reviewing…':'Validate proposal'}</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {conversion&&<div role="status"><strong>Conversion loss report</strong><ul>{conversion.losses.map(loss=><li key={loss}>{loss}</li>)}{conversion.idChanges.map(change=><li key={change.from}>{change.from} → {change.to}</li>)}</ul></div>}
    {review&&<div className="mg-candidate-result">
      <p role="status">Proposal validated and rendered locally.</p>
      {(review.sourceOnly||review.kindChanged)&&<p role="status">{review.kindChanged?'Diagram kind changes. ':''}{review.sourceOnly?'Source-only syntax: visual editing is unavailable. ':''}Review the complete replacement before applying.</p>}
      <p>{review.diff.unchangedPrefix} unchanged leading lines · {review.diff.unchangedSuffix} unchanged trailing lines. Changed span:</p>
      <div className="mg-candidate-diff"><div><strong>Before</strong><pre>{review.diff.removed||'(empty)'}</pre></div><div><strong>After</strong><pre>{review.diff.added||'(empty)'}</pre></div></div>
      <CandidatePreview svg={review.svg}/>
      <button type="button" disabled={stale||busy||pending||draft!==review.source} onClick={()=>{if(!onApply(review))setError('Draft changed or is busy. Nothing was applied.')}}>Apply reviewed source</button>
    </div>}
  </section>
}
