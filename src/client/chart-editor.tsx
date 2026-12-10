import {normalizeChartList} from '../core/safe-chart'
import type {ChartIR,ChartRow,ChartKind,ChartRowType} from '../core/safe-chart'
const fields:Record<ChartRowType,string[]>={
  title:['Title'],slice:['Label','Value'],categories:['Categories (comma separated)'],range:['Axis label','Minimum','Maximum'],bar:['Values (comma separated)'],line:['Values (comma separated)'],axes:['Axis IDs (comma separated)'],curve:['Curve ID','Values (comma separated)'],min:['Minimum'],max:['Maximum'],flow:['Source','Target','Value'],'x-axis':['Left label','Right label'],'y-axis':['Bottom label','Top label'],'quadrant-1':['Label'],'quadrant-2':['Label'],'quadrant-3':['Label'],'quadrant-4':['Label'],point:['Label','X (0 to 1)','Y (0 to 1)']
}
const types:Record<ChartKind,ChartRowType[]>={pie:['title','slice'],xy:['title','categories','range','bar','line'],radar:['title','axes','curve','min','max'],sankey:['flow'],quadrant:['title','x-axis','y-axis','quadrant-1','quadrant-2','quadrant-3','quadrant-4','point']}
const names:Record<ChartKind,string>={pie:'Pie',xy:'XY chart',radar:'Radar',sankey:'Sankey',quadrant:'Quadrant'}
function RowForm({type,row,busy,apply}:{type:ChartRowType;row?:ChartRow;busy:boolean;apply:(row:ChartRow)=>void}){
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);apply({type,cells:fields[type].map((label,i)=>{const value=String(data.get('field'+i)??'').trim();return label.includes('comma separated')?normalizeChartList(value):value})})}}>
    {fields[type].map((label,i)=><label key={i}>{(row?'':'New '+type+' ')+label}<input name={'field'+i} required maxLength={2000} defaultValue={row?.cells[i]??''}/></label>)}
    <button disabled={busy}>{row?'Apply ':'Add '}{type}</button>
  </form>
}
export function ChartEditor({ir,busy,onChange}:{ir:ChartIR;busy:boolean;onChange:(next:ChartIR)=>Promise<boolean>}){
  const change=(fn:(draft:ChartIR)=>void)=>{if(busy)return;const draft=structuredClone(ir);fn(draft);void onChange(draft)}
  return <section className="mg-sequence-editor" aria-label={names[ir.kind]+' editor'}>
    <div className="mg-panel-heading"><strong>{names[ir.kind]} data</strong><small>Ordered chart data; validated source changes. Unsupported metadata stays in Source / Preview.</small></div>
    {ir.kind==='pie'&&<label><input type="checkbox" checked={ir.header==='pie showData'} disabled={busy} onChange={e=>change(d=>{d.header=e.target.checked?'pie showData':'pie'})}/>Show data values</label>}
    <details key={JSON.stringify(ir.chartRows)}><summary>Batch edit chart data</summary><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);change(d=>{d.chartRows.forEach((row,i)=>{row.cells=fields[row.type].map((label,j)=>{const v=String(f.get(i+':'+j)??'').trim();return label.includes('comma separated')?normalizeChartList(v):v})})})}}><div className="mg-chart-table"><table><thead><tr><th>Row</th><th>Fields</th></tr></thead><tbody>{ir.chartRows.map((row,i)=><tr key={i}><th>{row.type}</th><td>{fields[row.type].map((label,j)=><label key={j}>{label}<input name={i+':'+j} aria-label={'Table row '+(i+1)+' '+label} required defaultValue={row.cells[j]} maxLength={2000}/></label>)}</td></tr>)}</tbody></table></div><button disabled={busy}>Apply chart table</button></form></details>
    {ir.chartRows.map((row,i)=><div className="mg-sequence-item" key={i+JSON.stringify(row)}>
      <div className="mg-sequence-item-head"><strong>{row.type+' · '+row.cells[0]}</strong><div className="mg-actions">
        <button disabled={busy||i===0} onClick={()=>change(d=>{[d.chartRows[i-1],d.chartRows[i]]=[d.chartRows[i],d.chartRows[i-1]]})}>Up</button>
        <button disabled={busy||i===ir.chartRows.length-1} onClick={()=>change(d=>{[d.chartRows[i+1],d.chartRows[i]]=[d.chartRows[i],d.chartRows[i+1]]})}>Down</button>
        <button disabled={busy} onClick={()=>change(d=>{d.chartRows.splice(i,1)})}>Remove {row.type}</button>
      </div></div>
      <RowForm type={row.type} row={row} busy={busy} apply={next=>change(d=>{d.chartRows[i]=next})}/>
    </div>)}
    {types[ir.kind].map(type=><details key={type}><summary>Add {type}</summary><RowForm type={type} busy={busy} apply={row=>change(d=>{const index=d.chartRows.findIndex(r=>['bar','line','curve'].includes(r.type));if(index>=0&&['categories','range','axes'].includes(row.type))d.chartRows.splice(index,0,row);else d.chartRows.push(row)})}/></details>)}
  </section>
}
