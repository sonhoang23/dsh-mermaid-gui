import { useState } from 'react'
import { SEQUENCE_ARROWS,FRAGMENT_KINDS,participantReferenced,safeParticipantId } from '../core/safe-sequence'
import type { SequenceIR,SequenceItem,Participant,Message,FragmentKind,SequenceArrow } from '../core/safe-sequence'
import { safeLabel } from '../core/safe-flowchart'
type Change=(fn:(items:SequenceItem[])=>void)=>Promise<boolean>
type Props={ir:SequenceIR;busy:boolean;onChange:(next:SequenceIR)=>Promise<boolean>}
const value=(form:FormData,key:string)=>String(form.get(key)??'').trim()
function ParticipantSelect({participants,name,initial}:{participants:Participant[];name:string;initial?:string}){
  return <select aria-label={name} name={name} defaultValue={initial??participants[0]?.id}>{participants.map(p=><option key={p.id} value={p.id}>{p.alias??p.id}</option>)}</select>
}
function MessageFields({participants,message,last}:{participants:Participant[];message?:Message;last?:Message}){
  return <>
    <label>From<ParticipantSelect participants={participants} name="From" initial={message?.from??last?.from}/></label>
    <label>Arrow<select name="arrow" defaultValue={message?.arrow??last?.arrow??'->>'}>{SEQUENCE_ARROWS.map(a=><option key={a}>{a}</option>)}</select></label>
    <label>To<ParticipantSelect participants={participants} name="To" initial={message?.to??last?.to??participants.at(-1)?.id}/></label>
    <label className="mg-sequence-text">Message<input name="message" defaultValue={message?.text??''} required maxLength={160} placeholder="Message text"/></label>
  </>
}
function readMessage(form:FormData):Message|null{
  const text=value(form,'message')
  if(!safeLabel(text))return null
  return {kind:'message',from:value(form,'From'),to:value(form,'To'),arrow:value(form,'arrow') as SequenceArrow,text}
}
function ItemList({items,participants,busy,change,report,depth=0}:{items:SequenceItem[];participants:Participant[];busy:boolean;change:Change;report:(s:string)=>void;depth?:number}){
  const [last,setLast]=useState<Message>()
  const move=(index:number,offset:number)=>change(d=>{const [item]=d.splice(index,1);d.splice(index+offset,0,item)})
  const remove=(index:number)=>{if(items[index].kind==='fragment'&&!window.confirm('Remove this fragment and all its messages?'))return;change(d=>{d.splice(index,1)})}
  return <div className="mg-sequence-items">
    {items.map((item,i)=><div className="mg-sequence-item" key={i}>
      <div className="mg-sequence-item-head"><strong>{item.kind==='message'?'Message '+(i+1):item.type.toUpperCase()+' fragment'}</strong>
        <div className="mg-actions"><button type="button" aria-label={'Move item '+(i+1)+' up'} disabled={busy||i===0} onClick={()=>move(i,-1)}>↑</button><button type="button" aria-label={'Move item '+(i+1)+' down'} disabled={busy||i===items.length-1} onClick={()=>move(i,1)}>↓</button><button type="button" disabled={busy} onClick={()=>remove(i)}>Remove {item.kind}</button></div>
      </div>
      {item.kind==='message'?<form key={JSON.stringify(item)} className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const message=readMessage(new FormData(e.currentTarget));if(!message){report('Use a plain-text message.');return}change(d=>{d[i]=message})}}>
        <MessageFields participants={participants} message={item}/><button disabled={busy}>Apply message</button>
      </form>:<div className="mg-sequence-fragment">
        {item.branches.map((branch,j)=><div key={j} className="mg-sequence-branch">
          <form key={branch.label} className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const label=value(new FormData(e.currentTarget),'label');if(!safeLabel(label)){report('Use a plain-text fragment label.');return}change(d=>{const f=d[i];if(f.kind==='fragment')f.branches[j].label=label})}}>
            <label className="mg-sequence-text">{j?item.type==='alt'?'Else':'And':item.type}<input name="label" defaultValue={branch.label} maxLength={160} required/></label><button disabled={busy}>Apply label</button>
            {j>0&&<button type="button" disabled={busy} onClick={()=>{if(!window.confirm('Remove this branch and all its messages?'))return;change(d=>{const f=d[i];if(f.kind==='fragment')f.branches.splice(j,1)})}}>Remove branch</button>}
          </form>
          <ItemList depth={depth+1} items={branch.items} participants={participants} busy={busy} report={report} change={fn=>change(d=>{const f=d[i];if(f.kind==='fragment')fn(f.branches[j].items)})}/>
        </div>)}
        {(item.type==='alt'||item.type==='par')&&<form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const label=value(new FormData(e.currentTarget),'label');if(!safeLabel(label)){report('Use a plain-text branch label.');return}change(d=>{const f=d[i];if(f.kind==='fragment')f.branches.push({label,items:[]})})}}>
          <label className="mg-sequence-text">New branch<input name="label" required maxLength={160}/></label><button disabled={busy}>Add branch</button>
        </form>}
      </div>}
    </div>)}
    <form className="mg-sequence-fields mg-sequence-add" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget,message=readMessage(new FormData(form));if(!message){report('Use a plain-text message.');return}if(await change(d=>{d.push(message)})){setLast(message);const input=form.elements.namedItem('message') as HTMLInputElement|null;if(input?.isConnected&&input.value.trim()===message.text){input.value='';input.focus()}}}}>
      <MessageFields participants={participants} last={last}/><button disabled={busy||!participants.length}>Add message</button>
    </form>
    {depth<8&&<form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),label=value(f,'label');if(!safeLabel(label)){report('Use a plain-text fragment label.');return}change(d=>{d.push({kind:'fragment',type:value(f,'type') as FragmentKind,branches:[{label,items:[]}]})})}}>
      <label>Fragment<select name="type">{FRAGMENT_KINDS.map(t=><option key={t}>{t}</option>)}</select></label>
      <label className="mg-sequence-text">Label<input name="label" required maxLength={160}/></label><button disabled={busy}>Add fragment</button>
    </form>}
  </div>
}
export function SequenceEditor({ir,busy,onChange}:Props){
  const [issue,setIssue]=useState('')
  const apply=async(fn:(draft:SequenceIR)=>void):Promise<boolean>=>{
    if(busy)return false
    setIssue('')
    const next=structuredClone(ir);fn(next);return onChange(next)
  }
  return <section className="mg-sequence-editor" aria-label="Sequence editor">
    <div className="mg-panel-heading"><strong>Participants</strong><small>Explicit declaration order is preserved. Use Preview for the rendered sequence.</small></div>
    <div className="mg-sequence-participants">
      {ir.participants.map((p,i)=><form key={JSON.stringify(p)} className="mg-sequence-fields" onSubmit={e=>{
        e.preventDefault();const f=new FormData(e.currentTarget),alias=value(f,'alias')
        if(alias&&!safeLabel(alias)){setIssue('Use a plain-text alias.');return}
        apply(d=>{const p=d.participants[i];p.kind=value(f,'kind') as Participant['kind'];if(alias)p.alias=alias;else delete p.alias})
      }}>
        <strong>{p.id}</strong><label>Type<select name="kind" defaultValue={p.kind}><option>participant</option><option>actor</option></select></label>
        <label className="mg-sequence-text">Alias<input name="alias" defaultValue={p.alias??''} maxLength={160}/></label>
        <button disabled={busy}>Apply participant</button><button type="button" disabled={busy||i===0} onClick={()=>apply(d=>{const [p]=d.participants.splice(i,1);d.participants.splice(i-1,0,p)})}>Up</button>
        <button type="button" disabled={busy||i===ir.participants.length-1} onClick={()=>apply(d=>{const [p]=d.participants.splice(i,1);d.participants.splice(i+1,0,p)})}>Down</button>
        <button type="button" title="Referenced participants cannot be removed" disabled={busy||ir.participants.length<=1||participantReferenced(ir,p.id)} onClick={()=>apply(d=>{d.participants.splice(i,1)})}>Remove participant</button>
      </form>)}
      <form className="mg-sequence-fields" onSubmit={e=>{
        e.preventDefault();const f=new FormData(e.currentTarget),id=value(f,'id'),alias=value(f,'alias')
        if(!safeParticipantId(id)||ir.participants.some(p=>p.id===id)||(alias&&!safeLabel(alias))){setIssue('Use a unique safe participant ID and plain-text alias.');return}
        apply(d=>{d.participants.push({id,kind:value(f,'kind') as Participant['kind'],...(alias?{alias}:{})})})
      }}><label>Participant ID<input name="id" maxLength={80} required/></label><label>Type<select name="kind"><option>participant</option><option>actor</option></select></label><label className="mg-sequence-text">Alias<input name="alias" maxLength={160}/></label><button disabled={busy||ir.participants.length>=64}>Add participant</button></form>
    </div>
    <div className="mg-panel-heading"><strong>Messages and fragments</strong><small>Each Apply or reorder is one validated source-history change.</small></div>
    <ItemList items={ir.items} participants={ir.participants} busy={busy} report={setIssue} change={fn=>apply(d=>fn(d.items))}/>
    {issue&&<small role="alert">{issue}</small>}
  </section>
}
