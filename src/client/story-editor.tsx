import type {StoryIR,StoryEntry} from '../core/safe-story'
const value=(data:FormData,k:string)=>String(data.get(k)??'').trim()
function EntryForm({kind,entry,busy,apply}:{kind:StoryIR['kind'];entry?:StoryEntry;busy:boolean;apply:(e:StoryEntry)=>void}){
  const journey=kind==='journey'
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget),label=value(data,'label'),details=value(data,'details').split(journey?',':'\n').map(s=>s.trim());apply(journey?{label,details,score:value(data,'score')}:{label,details})}}>
    <label>{entry?'':'New '}{journey?'task':'period'} label<input name="label" required maxLength={160} defaultValue={entry?.label??''}/></label>
    {journey&&<label>{entry?'':'New '}task score<select name="score" defaultValue={entry?.score??'3'}>{['1','2','3','4','5'].map(s=><option key={s}>{s}</option>)}</select></label>}
    <label className="mg-sequence-text">{entry?'':'New '}{journey?'task actors (comma separated)':'period events (one per line)'}{journey?<input name="details" required defaultValue={entry?.details.join(', ')??'User'}/>:<textarea name="details" required rows={3} defaultValue={entry?.details.join('\n')??''}/>}</label>
    <button disabled={busy}>{entry?'Apply ':'Add '}{journey?'task':'period'}</button>
  </form>
}
function move<T>(items:T[],i:number,delta:number){[items[i],items[i+delta]]=[items[i+delta],items[i]]}
export function StoryEditor({ir,busy,onChange}:{ir:StoryIR;busy:boolean;onChange:(next:StoryIR)=>Promise<boolean>}){
  const change=(fn:(draft:StoryIR)=>void)=>{if(busy)return;const draft=structuredClone(ir);fn(draft);void onChange(draft)}
  const noun=ir.kind==='journey'?'task':'period'
  return <section className="mg-sequence-editor" aria-label={ir.kind==='journey'?'Journey editor':'Timeline editor'}>
    <div className="mg-panel-heading"><strong>{ir.kind==='journey'?'Journey steps':'Timeline events'}</strong><small>Ordered sections and entries; validated source changes.</small></div>
    <form className="mg-sequence-fields" key={ir.title} onSubmit={e=>{e.preventDefault();const title=value(new FormData(e.currentTarget),'title');change(d=>{d.title=title})}}><label>Title<input name="title" maxLength={160} defaultValue={ir.title}/></label><button disabled={busy}>Apply title</button></form>
    {ir.sections.map((section,i)=><div className="mg-sequence-item" key={i+section.label}>
      <div className="mg-sequence-item-head"><strong>{section.label||'Ungrouped events'}</strong><div className="mg-actions">
        <button disabled={busy||i===0} onClick={()=>change(d=>move(d.sections,i,-1))}>Up</button><button disabled={busy||i===ir.sections.length-1} onClick={()=>change(d=>move(d.sections,i,1))}>Down</button>
        <button disabled={busy||ir.sections.length===1} onClick={()=>{if(window.confirm('Remove section and all entries?'))change(d=>{d.sections.splice(i,1)})}}>Remove section</button>
      </div></div>
      <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const label=value(new FormData(e.currentTarget),'label');change(d=>{d.sections[i].label=label})}}><label>Section label<input name="label" maxLength={160} defaultValue={section.label} required={ir.kind==='journey'||ir.sections.length>1}/></label><button disabled={busy}>Apply section</button></form>
      {section.entries.map((entry,j)=><div className="mg-sequence-item" key={j+JSON.stringify(entry)}>
        <strong>{entry.label}</strong><EntryForm kind={ir.kind} entry={entry} busy={busy} apply={next=>change(d=>{d.sections[i].entries[j]=next})}/>
        <div className="mg-actions"><button type="button" disabled={busy} onClick={()=>change(d=>{let k=1,label='New '+noun+' '+k;while(d.sections[i].entries.some(e=>e.label===label))label='New '+noun+' '+(++k);d.sections[i].entries.splice(j+1,0,{...entry,label,details:[...entry.details]})})}>Add after</button><button disabled={busy||j===0} onClick={()=>change(d=>move(d.sections[i].entries,j,-1))}>Up</button><button disabled={busy||j===section.entries.length-1} onClick={()=>change(d=>move(d.sections[i].entries,j,1))}>Down</button><button disabled={busy||section.entries.length===1} onClick={()=>change(d=>{d.sections[i].entries.splice(j,1)})}>Remove {noun}</button></div>
      </div>)}
      <EntryForm kind={ir.kind} busy={busy} apply={entry=>change(d=>{d.sections[i].entries.push(entry)})}/>
    </div>)}
    <button disabled={busy||ir.sections.length>=64||ir.sections.some(s=>!s.label)} onClick={()=>change(d=>{let n=1;while(d.sections.some(s=>s.label==='Section '+n))n++;d.sections.push({label:'Section '+n,entries:[d.kind==='journey'?{label:'New task',details:['User'],score:'3'}:{label:'New period',details:['New event']}]})})}>Add section</button>
  </section>
}
