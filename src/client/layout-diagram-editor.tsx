import {ARCH_ICONS,renameLayoutRow} from '../core/safe-layout-diagram'
import type {LayoutIR,LayoutRow} from '../core/safe-layout-diagram'
type Field={key:string;label:string;options?:readonly string[];optional?:boolean}
const fields:Record<LayoutRow['type'],Field[]>={
  group:[{key:'id',label:'ID'},{key:'icon',label:'Icon',options:ARCH_ICONS},{key:'label',label:'Label'},{key:'parent',label:'Parent group',optional:true}],
  service:[{key:'id',label:'ID'},{key:'icon',label:'Icon',options:ARCH_ICONS},{key:'label',label:'Label'},{key:'parent',label:'Parent group',optional:true}],
  junction:[{key:'id',label:'ID'},{key:'parent',label:'Parent group',optional:true}],
  archLink:[{key:'from',label:'From ID'},{key:'fromSide',label:'From side',options:['T','B','L','R']},{key:'arrow',label:'Arrow',options:['--','-->','<--','<-->']},{key:'toSide',label:'To side',options:['T','B','L','R']},{key:'to',label:'To ID'}],
  block:[{key:'id',label:'ID'},{key:'label',label:'Label'},{key:'span',label:'Column span'}],
  space:[{key:'span',label:'Column span'}],
  blockLink:[{key:'from',label:'From ID'},{key:'arrow',label:'Arrow',options:['-->','---']},{key:'to',label:'To ID'}]
}
const names:Record<LayoutRow['type'],string>={group:'group',service:'service',junction:'junction',archLink:'architecture link',block:'block',space:'space',blockLink:'block link'}
function RowForm({type,row,busy,apply,ir}:{type:LayoutRow['type'];row?:LayoutRow;busy:boolean;apply:(row:LayoutRow)=>void;ir:LayoutIR}){
  const values=row as unknown as Record<string,string>|undefined
  const groups=ir.rows.flatMap(r=>r.type==='group'&&r!==row?[r.id]:[]),endpoints=ir.rows.flatMap(r=>r.type==='service'||r.type==='junction'||r.type==='block'?[r.id]:[])
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);const next={type,...Object.fromEntries(fields[type].map(f=>[f.key,String(form.get(f.key)??'').trim()]))} as LayoutRow;apply(next)}}>
    {fields[type].map(f=><label key={f.key}>{(row?'':'New '+names[type]+' ')+f.label}{['parent','from','to'].includes(f.key)?<select name={f.key} defaultValue={values?.[f.key]??(f.key==='parent'?'':f.key==='from'?endpoints[0]:endpoints.at(-1))}>{(f.key==='parent'?['',...groups]:endpoints).map(o=><option key={o} value={o}>{o||'Root'}</option>)}</select>:f.options?<select name={f.key} defaultValue={values?.[f.key]??f.options[0]}>{f.options.map(o=><option key={o}>{o}</option>)}</select>:<input name={f.key} required={!f.optional} maxLength={160} defaultValue={values?.[f.key]??(f.key==='span'?'1':'')}/>}</label>)}
    <button disabled={busy}>{row?'Apply ':'Add '}{names[type]}</button>
  </form>
}
export function LayoutDiagramEditor({ir,busy,onChange}:{ir:LayoutIR;busy:boolean;onChange:(next:LayoutIR)=>Promise<boolean>}){
  const change=(fn:(draft:LayoutIR)=>void)=>{if(busy)return;const draft=structuredClone(ir);fn(draft);void onChange(draft)}
  const types:LayoutRow['type'][]=ir.kind==='architecture'?['group','service','junction','archLink']:['block','space','blockLink']
  return <section className="mg-sequence-editor" aria-label={ir.kind==='architecture'?'Architecture editor':'Block editor'}>
    <div className="mg-panel-heading"><strong>{ir.kind==='architecture'?'Services and groups':'Grid and blocks'}</strong><small>Validated source changes; unsupported syntax stays in Source / Preview.</small></div>
    {ir.kind==='block'&&<form className="mg-sequence-fields" key={ir.columns} onSubmit={e=>{e.preventDefault();const count=Number(new FormData(e.currentTarget).get('columns'));change(d=>{if(d.kind==='block')d.columns=count})}}><label>Columns<input name="columns" type="number" min={1} max={32} required defaultValue={ir.columns}/></label><button disabled={busy}>Apply columns</button></form>}
    {ir.rows.map((row,i)=><div className="mg-sequence-item" key={i+JSON.stringify(row)}>
      <div className="mg-sequence-item-head"><strong>{names[row.type]}{'id' in row?' · '+row.id:''}</strong><div className="mg-actions">
        <button disabled={busy||i===0} onClick={()=>change(d=>{[d.rows[i-1],d.rows[i]]=[d.rows[i],d.rows[i-1]]})}>Up</button>
        <button disabled={busy||i===ir.rows.length-1} onClick={()=>change(d=>{[d.rows[i+1],d.rows[i]]=[d.rows[i],d.rows[i+1]]})}>Down</button>
        <button disabled={busy} onClick={()=>change(d=>{d.rows.splice(i,1)})}>Remove {names[row.type]}</button>
      </div></div>
      <RowForm ir={ir} type={row.type} row={row} busy={busy} apply={next=>change(d=>renameLayoutRow(d,i,next))}/>
    </div>)}
    {types.map(type=><details key={type}><summary>Add {names[type]}</summary><RowForm ir={ir} type={type} busy={busy} apply={row=>change(d=>{d.rows.push(row)})}/></details>)}
  </section>
}
