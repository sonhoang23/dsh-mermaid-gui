import type {DataIR,DataKind,DataRow,DataRowType} from '../core/safe-data-diagram'
type Field={label:string;optional?:boolean;options?:string[];initial?:string}
const fields:Record<DataRowType,Field[]>={
  commit:[{label:'ID',optional:true},{label:'Type',options:['','NORMAL','REVERSE','HIGHLIGHT']},{label:'Tag',optional:true}],
  branch:[{label:'Name'}],checkout:[{label:'Name'}],merge:[{label:'Name'}],
  field:[{label:'Start bit'},{label:'End bit'},{label:'Label'}],
  section:[{label:'Depth',initial:'0'},{label:'Label'}],
  leaf:[{label:'Depth',initial:'1'},{label:'Label'},{label:'Value'}]
}
const types:Record<DataKind,DataRowType[]>={gitgraph:['commit','branch','checkout','merge'],packet:['field'],treemap:['section','leaf']}
const names:Record<DataKind,string>={gitgraph:'Git graph',packet:'Packet',treemap:'Treemap'}
function RowForm({type,row,busy,apply}:{type:DataRowType;row?:DataRow;busy:boolean;apply:(row:DataRow)=>void}){
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),cells=fields[type].map((_,i)=>String(f.get('f'+i)??'').trim());if(type==='section')cells.push('');apply({type,cells})}}>
    {fields[type].map((field,i)=><label key={i}>{row?'':'New '+type+' '}{field.label}{field.options?<select name={'f'+i} defaultValue={row?.cells[i]??''}>{field.options.map(o=><option key={o} value={o}>{o||'Default'}</option>)}</select>:<input name={'f'+i} required={!field.optional} maxLength={160} defaultValue={row?.cells[i]??field.initial??''}/>}</label>)}
    <button disabled={busy}>{row?'Apply ':'Add '}{type}</button>
  </form>
}
export function DataDiagramEditor({ir,busy,onChange}:{ir:DataIR;busy:boolean;onChange:(next:DataIR)=>Promise<boolean>}){
  const change=(fn:(d:DataIR)=>void)=>{if(busy)return;const draft=structuredClone(ir);fn(draft);void onChange(draft)}
  return <section className="mg-sequence-editor" aria-label={names[ir.kind]+' editor'}>
    <div className="mg-panel-heading"><strong>{names[ir.kind]} structure</strong><small>Ordered statements. Invalid branch, bit range or hierarchy changes are rejected.</small></div>
    {ir.kind==='packet'&&<form className="mg-sequence-fields" key={ir.title} onSubmit={e=>{e.preventDefault();const title=String(new FormData(e.currentTarget).get('title')??'').trim();change(d=>{d.title=title})}}><label>Title<input name="title" defaultValue={ir.title}/></label><button disabled={busy}>Apply title</button></form>}
    {ir.dataRows.map((row,i)=><div className="mg-sequence-item" key={i+JSON.stringify(row)}>
      <div className="mg-sequence-item-head"><strong>{row.type+' · '+(row.type==='leaf'||row.type==='section'?row.cells[1]:row.type==='field'?row.cells[2]:row.cells[0]||'Default')}</strong><div className="mg-actions">
        <button disabled={busy||i===0} onClick={()=>change(d=>{[d.dataRows[i-1],d.dataRows[i]]=[d.dataRows[i],d.dataRows[i-1]]})}>Up</button><button disabled={busy||i===ir.dataRows.length-1} onClick={()=>change(d=>{[d.dataRows[i+1],d.dataRows[i]]=[d.dataRows[i],d.dataRows[i+1]]})}>Down</button><button disabled={busy} onClick={()=>change(d=>{d.dataRows.splice(i,1)})}>Remove {row.type}</button>
      </div></div>
      <RowForm type={row.type} row={row} busy={busy} apply={next=>change(d=>{d.dataRows[i]=next})}/>
    </div>)}
    {types[ir.kind].map(type=><details key={type}><summary>Add {type}</summary><RowForm type={type} busy={busy} apply={row=>change(d=>{d.dataRows.push(row)})}/></details>)}
  </section>
}
