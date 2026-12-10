import {BETA_FIELDS,BETA_TYPES,insertBetaRow} from '../core/safe-beta'
import type {BetaIR,BetaRow,BetaRowType} from '../core/safe-beta'
import {useState} from 'react'
const names={wardley:'Wardley map',venn:'Venn',ishikawa:'Ishikawa',eventmodeling:'Event modeling',railroad:'Railroad',swimlane:'Swimlane'}
function RowForm({type,row,busy,apply}:{type:BetaRowType;row?:BetaRow;busy:boolean;apply:(row:BetaRow)=>void}){
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);apply({type,cells:BETA_FIELDS[type].map((_,i)=>String(data.get('f'+i)??'').trim())})}}>
    {BETA_FIELDS[type].map((field,i)=><label key={i}>{row?'':'New '+type+' '}{field}{type==='frame'&&i===1?<select name={'f'+i} defaultValue={row?.cells[i]??'evt'}>{['ui','cmd','evt'].map(v=><option key={v}>{v}</option>)}</select>:<input name={'f'+i} defaultValue={row?.cells[i]??''} maxLength={160} required={!(type==='set'||type==='union')||i===0} readOnly={Boolean(row&&(type==='category'||type==='lane'||type==='cause'||type==='step')&&i===0)}/>}</label>)}
    <button disabled={busy}>{row?'Apply ':'Add '}{type}</button>
  </form>
}
export function BetaEditor({ir,busy,onChange}:{ir:BetaIR;busy:boolean;onChange:(next:BetaIR)=>Promise<boolean>}){
  const [error,setError]=useState('')
  const change=(fn:(d:BetaIR)=>void)=>{if(busy)return;try{const d=structuredClone(ir);fn(d);setError('');void onChange(d)}catch(err){setError(String(err instanceof Error?err.message:err))}}
  const remove=(row:BetaRow,i:number)=>change(d=>{
    if(row.type==='category'||row.type==='lane'){
      const child=row.type==='category'?'cause':'step'
      if(!window.confirm('Remove this group and all its children?'))return
      d.betaRows=d.betaRows.filter((x,j)=>j!==i&&!(x.type===child&&x.cells[0]===row.cells[0]))
    }else d.betaRows.splice(i,1)
  })
  return <section className="mg-sequence-editor" aria-label={names[ir.kind]+' editor'}>
    <div className="mg-panel-heading"><strong>{names[ir.kind]} structure</strong><small>Experimental bounded forms. Unsupported statements remain source-only.</small></div>
    {error&&<p role="alert">{error}</p>}
    {['wardley','venn','railroad'].includes(ir.kind)&&<form className="mg-sequence-fields" key={ir.title} onSubmit={e=>{e.preventDefault();const title=String(new FormData(e.currentTarget).get('title')??'').trim();change(d=>{d.title=title})}}><label>Title<input name="title" defaultValue={ir.title}/></label><button disabled={busy}>Apply title</button></form>}
    {ir.betaRows.map((row,i)=><div className="mg-sequence-item" key={i+JSON.stringify(row)}>
      <div className="mg-sequence-item-head"><strong>{row.type+' · '+(row.type==='cause'||row.type==='step'?row.cells[1]:row.cells[0])}</strong><button disabled={busy||row.type==='problem'} onClick={()=>remove(row,i)}>Remove {row.type}</button></div>
      <RowForm type={row.type} row={row} busy={busy} apply={next=>change(d=>{d.betaRows[i]=next})}/>
    </div>)}
    {BETA_TYPES[ir.kind].map(type=><details key={type}><summary>Add {type}</summary><RowForm type={type} busy={busy} apply={row=>change(d=>insertBetaRow(d,row))}/></details>)}
  </section>
}
