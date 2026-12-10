import { useState } from 'react'
import { CLASS_LINKS,ER_CARDS_LEFT,ER_CARDS_RIGHT,recordId,recordReferenced,readClassMember,readERMember,memberText } from '../core/safe-record-diagram'
import type { RecordIR,RecordLink,RecordMember } from '../core/safe-record-diagram'
const value=(f:FormData,k:string)=>String(f.get(k)??'').trim()
function MemberForm({kind,member,busy,onApply,onRemove}:{kind:RecordIR['kind'];member?:RecordMember;busy:boolean;onApply:(m:RecordMember)=>Promise<boolean>;onRemove?:()=>void}){
  const [method,setMethod]=useState(member?.kind==='method')
  const [error,setError]=useState('')
  const c=member?.kind==='field'||member?.kind==='method'?member:undefined
  const a=member?.kind==='attribute'?member:undefined
  return <form className="mg-sequence-fields" onSubmit={async e=>{
    e.preventDefault();const form=e.currentTarget,f=new FormData(form)
    const raw=kind==='er'?value(f,'type')+' '+value(f,'name')+(value(f,'keys')?' '+value(f,'keys'):'')+(value(f,'comment')?' "'+value(f,'comment')+'"':''):
      value(f,'visibility')+(method?value(f,'name')+'('+value(f,'parameters')+')'+(value(f,'type')?' '+value(f,'type'):''):value(f,'type')+' '+value(f,'name'))
    const m=kind==='class'?readClassMember(raw):readERMember(raw)
    if(!m){setError('Unsupported name, type or member syntax.');return}setError('');if(await onApply(m)&&!member){const input=form.elements.namedItem('name') as HTMLInputElement|null;if(input?.isConnected&&input.value.trim()===m.name){input.value='';input.focus()}}
  }}>
    {kind==='class'&&<><label>Member<select value={method?'method':'field'} onChange={e=>setMethod(e.target.value==='method')}><option>field</option><option>method</option></select></label><label>Visibility<select name="visibility" defaultValue={c?.visibility??'+'}><option value="">None</option>{['+','-','#','~'].map(v=><option key={v}>{v}</option>)}</select></label></>}
    <label>Name<input name="name" required defaultValue={member?.name??''} maxLength={80}/></label>
    <label>{method?'Return type':'Type'}<input name="type" required={!method} defaultValue={member?.type??''} maxLength={80}/></label>
    {kind==='class'&&method&&<label className="mg-sequence-text">Parameters<input name="parameters" defaultValue={c?.parameters??''} placeholder="int count, string name"/></label>}
    {kind==='er'&&<><label>Keys<input name="keys" defaultValue={a?.keys??''} placeholder="PK, FK"/></label><label className="mg-sequence-text">Comment<input name="comment" defaultValue={a?.comment??''} maxLength={160}/></label></>}
    <button disabled={busy}>{member?'Apply member':'Add member'}</button>{onRemove&&<button type="button" disabled={busy} onClick={onRemove}>Remove member</button>}
    {error&&<small role="alert">{error}</small>}
  </form>
}
function LinkForm({ir,link,busy,onApply,onRemove,from}:{ir:RecordIR;link?:RecordLink;busy:boolean;onApply:(l:RecordLink)=>void;onRemove?:()=>void;from?:string}){
  const er=ir.kind==='er'
  const options=ir.entities.map(e=><option key={e.id}>{e.id}</option>)
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);onApply({from:value(f,'from'),to:value(f,'to'),connector:value(f,'connector'),left:value(f,'left'),right:value(f,'right'),label:value(f,'label')})}}>
    <label>From<select name="from" defaultValue={link?.from??from}>{options}</select></label>
    <label>Left cardinality{er?<select name="left" defaultValue={link?.left??'||'}>{ER_CARDS_LEFT.map(c=><option key={c}>{c}</option>)}</select>:<input name="left" defaultValue={link?.left??''} placeholder="1"/>}</label>
    <label>Relationship<select name="connector" defaultValue={link?.connector??(er?'--':'-->')}>{(er?['--','..']:CLASS_LINKS).map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Right cardinality{er?<select name="right" defaultValue={link?.right??'o{'}>{ER_CARDS_RIGHT.map(c=><option key={c}>{c}</option>)}</select>:<input name="right" defaultValue={link?.right??''} placeholder="0..*"/>}</label>
    <label>To<select name="to" defaultValue={link?.to??ir.entities.at(-1)?.id}>{options}</select></label>
    <label className="mg-sequence-text">Relationship label<input name="label" required={er} defaultValue={link?.label??''} maxLength={160}/></label>
    <button disabled={busy}>{link?'Apply relationship':'Add relationship'}</button>{onRemove&&<button type="button" disabled={busy} onClick={onRemove}>Remove relationship</button>}
  </form>
}
export function RecordEditor({ir,busy,onChange}:{ir:RecordIR;busy:boolean;onChange:(next:RecordIR)=>Promise<boolean>}){
  const [issue,setIssue]=useState('')
  const noun=ir.kind==='class'?'Class':'Entity'
  const apply=async(fn:(d:RecordIR)=>void):Promise<boolean>=>{if(busy)return false;setIssue('');const next=structuredClone(ir);fn(next);return onChange(next)}
  return <section className="mg-sequence-editor" aria-label={ir.kind==='class'?'Class editor':'ER editor'}>
    <div className="mg-panel-heading"><strong>{noun} declarations</strong><small>Explicit IDs; relationships must reference declared {noun.toLowerCase()} IDs.</small></div>
    {ir.entities.map((entity,i)=><div className="mg-sequence-item" key={entity.id}>
      <div className="mg-sequence-item-head"><strong>{entity.id}</strong><button type="button" disabled={busy||ir.entities.length===1||recordReferenced(ir,entity.id)} title="Referenced declarations cannot be removed" onClick={()=>apply(d=>{d.entities.splice(i,1)})}>Remove {noun.toLowerCase()}</button></div>
      <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const id=value(new FormData(e.currentTarget),'id');if(!recordId(id)||ir.entities.some(x=>x.id===id&&x.id!==entity.id)){setIssue('Choose a unique safe ID.');return}apply(d=>{d.entities[i].id=id;for(const l of d.links){if(l.from===entity.id)l.from=id;if(l.to===entity.id)l.to=id}})}}>
        <label>{noun} ID<input name="id" defaultValue={entity.id} required maxLength={80}/></label><button disabled={busy}>Rename {noun.toLowerCase()}</button>
      </form>
      {entity.members.map((m,j)=><MemberForm key={j+':'+memberText(m)} kind={ir.kind} member={m} busy={busy} onApply={next=>apply(d=>{d.entities[i].members[j]=next})} onRemove={()=>apply(d=>{d.entities[i].members.splice(j,1)})}/>)}
      <MemberForm kind={ir.kind} busy={busy} onApply={m=>apply(d=>{d.entities[i].members.push(m)})}/>
      <details><summary>Relationship from {entity.id}</summary><LinkForm ir={ir} from={entity.id} busy={busy} onApply={l=>apply(d=>{d.links.push(l)})}/></details>
    </div>)}
    <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const id=value(new FormData(e.currentTarget),'id');if(!recordId(id)||ir.entities.some(x=>x.id===id)){setIssue('Choose a unique safe ID.');return}apply(d=>{d.entities.push({id,members:[]})})}}><label>New {noun.toLowerCase()} ID<input name="id" required maxLength={80}/></label><button disabled={busy||ir.entities.length>=128}>Add {noun.toLowerCase()}</button></form>
    <div className="mg-panel-heading"><strong>Relationships</strong><small>Cardinality and relationship types are preserved.</small></div>
    {ir.links.map((l,i)=><div key={i+':'+JSON.stringify(l)} className="mg-sequence-item"><LinkForm ir={ir} link={l} busy={busy} onApply={next=>apply(d=>{d.links[i]=next})} onRemove={()=>apply(d=>{d.links.splice(i,1)})}/></div>)}
    <LinkForm ir={ir} busy={busy} onApply={l=>apply(d=>{d.links.push(l)})}/>
    {issue&&<small role="alert">{issue}</small>}
  </section>
}
