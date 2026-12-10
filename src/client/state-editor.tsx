import {freshId} from '../core/fresh-id'
import {useState} from 'react'
import {allStateIds,stateId,scopeReferenced} from '../core/safe-state'
import type {StateIR,StateScope,StateTransition} from '../core/safe-state'
import {safeLabel} from '../core/safe-flowchart'
const value=(f:FormData,k:string)=>String(f.get(k)??'').trim()
type Change=(fn:(draft:StateScope)=>void)=>void
function TransitionForm({scope,transition,busy,apply,remove}:{scope:StateScope;transition?:StateTransition;busy:boolean;apply:(t:StateTransition)=>void;remove?:()=>void}){
  const options=['[*]',...scope.states.map(n=>n.id)].map(id=><option key={id}>{id}</option>)
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);apply({from:value(f,'from'),to:value(f,'to'),label:value(f,'label')})}}>
    <label>From<select name="from" defaultValue={transition?.from??'[*]'}>{options}</select></label>
    <label>To<select name="to" defaultValue={transition?.to??scope.states[0]?.id}>{options}</select></label>
    <label className="mg-sequence-text">Transition label<input name="label" maxLength={160} defaultValue={transition?.label??''}/></label>
    <button disabled={busy||!scope.states.length}>{transition?'Apply transition':'Add transition'}</button>{remove&&<button type="button" disabled={busy} onClick={remove}>Remove transition</button>}
  </form>
}
function ScopeEditor({scope,ids,busy,change,report,depth=1}:{scope:StateScope;ids:string[];busy:boolean;change:Change;report:(s:string)=>void;depth?:number}){
  return <div className="mg-sequence-items">
    {scope.states.map((n,i)=><div className="mg-sequence-item" key={n.id}>
      <div className="mg-sequence-item-head"><strong>{n.id}{n.scope?' · Composite':''}</strong><button type="button" disabled={busy||scope.states.length===1||scopeReferenced(scope,n.id)} onClick={()=>{if(n.scope&&!window.confirm('Remove this composite state and its contents?'))return;change(d=>{d.states.splice(i,1)})}}>Remove state</button></div>
      <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),id=value(f,'id'),label=value(f,'label');if(!stateId(id)||id!==n.id&&ids.includes(id)||label&&!safeLabel(label)){report('Choose a unique ID and plain label.');return}change(d=>{d.states[i].id=id;d.states[i].label=label;for(const t of d.transitions){if(t.from===n.id)t.from=id;if(t.to===n.id)t.to=id}})}}>
        <label>State ID<input name="id" required maxLength={80} defaultValue={n.id}/></label>
        {!n.scope&&<label className="mg-sequence-text">State label<input name="label" maxLength={160} defaultValue={n.label}/></label>}
        <button disabled={busy}>Apply state</button>
      </form>
      {!n.scope&&<details><summary>Add next state</summary><form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const label=value(new FormData(e.currentTarget),'next');if(label&&!safeLabel(label)){report('Use a plain-text label.');return}const id=freshId('State',ids);change(d=>{d.states.push({id,label});d.transitions.push({from:n.id,to:id,label:''})})}}><label>Next state label<input name="next" required maxLength={160}/></label><button disabled={busy||ids.length>=200}>Create next state</button></form></details>}
      {n.scope&&<div className="mg-sequence-fragment"><ScopeEditor scope={n.scope} ids={ids} busy={busy} depth={depth+1} report={report} change={fn=>change(d=>fn(d.states[i].scope!))}/></div>}
    </div>)}
    <form className="mg-sequence-fields" onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget),id=value(f,'id'),label=value(f,'label'),composite=value(f,'composite')==='yes'
      if(!stateId(id)||ids.includes(id)||label&&!safeLabel(label)||composite&&label){report('Choose a unique safe ID. Composite states cannot have aliases.');return}
      if(composite&&depth>=8)return
      let child='Child1',i=1;while(ids.includes(child)||child===id)child='Child'+(++i)
      change(d=>{d.states.push({id,label,...(composite?{scope:{states:[{id:child,label:''}],transitions:[]}}:{})})})
    }}><label>New state ID<input name="id" required maxLength={80}/></label><label className="mg-sequence-text">Label<input name="label" maxLength={160}/></label>
      {depth<8&&<label>Kind<select name="composite"><option value="no">Simple</option><option value="yes">Composite</option></select></label>}<button disabled={busy||ids.length>=200}>Add state</button>
    </form>
    <div className="mg-panel-heading"><strong>Local transitions</strong><small>Start/end markers and state references stay in this scope.</small></div>
    {scope.transitions.map((t,i)=><div className="mg-sequence-item" key={i+':'+JSON.stringify(t)}><TransitionForm scope={scope} transition={t} busy={busy} apply={next=>change(d=>{d.transitions[i]=next})} remove={()=>change(d=>{d.transitions.splice(i,1)})}/></div>)}
    <TransitionForm scope={scope} busy={busy} apply={t=>change(d=>{d.transitions.push(t)})}/>
  </div>
}
export function StateEditor({ir,busy,onChange}:{ir:StateIR;busy:boolean;onChange:(next:StateIR)=>Promise<boolean>}){
  const [issue,setIssue]=useState('')
  return <section className="mg-sequence-editor" aria-label="State editor">
    <div className="mg-panel-heading"><strong>States and transitions</strong><small>Composite state contents are edited in their own scope.</small></div>
    <ScopeEditor scope={ir.root} ids={allStateIds(ir.root)} busy={busy} report={setIssue} change={fn=>{if(busy)return;setIssue('');const next=structuredClone(ir);fn(next.root);void onChange(next)}}/>
    {issue&&<small role="alert">{issue}</small>}
  </section>
}
