import {freshId} from '../core/fresh-id'
import {GANTT_STATUS,ganttReferenced} from '../core/safe-planning'
import type {GanttIR,GanttTask,KanbanIR,PlanningIR} from '../core/safe-planning'
const val=(f:FormData,k:string)=>String(f.get(k)??'').trim()
function reorder<T>(items:T[],index:number,delta:number){const [item]=items.splice(index,1);items.splice(index+delta,0,item)}
function TaskForm({task,busy,apply,remove}:{task?:GanttTask;busy:boolean;apply:(task:GanttTask)=>void;remove?:()=>void}){
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);apply({id:val(f,'id'),label:val(f,'label'),status:f.getAll('status').map(String),start:val(f,'start'),end:val(f,'end')})}}>
    <label>Task ID<input name="id" required defaultValue={task?.id??''} maxLength={80}/></label>
    <label className="mg-sequence-text">Task label<input name="label" required defaultValue={task?.label??''} maxLength={160}/></label>
    <label>Start<input name="start" required defaultValue={task?.start??'2026-01-01'} placeholder="Date or after ID"/></label>
    <label>End / duration<input name="end" required defaultValue={task?.end??'3d'}/></label>
    <div className="mg-task-status">{GANTT_STATUS.map(s=><label key={s}><input type="checkbox" name="status" value={s} defaultChecked={task?.status.includes(s)}/>{s}</label>)}</div>
    <button disabled={busy}>{task?'Apply task':'Add task'}</button>{remove&&<button type="button" disabled={busy} onClick={remove}>Remove task</button>}
  </form>
}
function GanttEditor({ir,busy,change}:{ir:GanttIR;busy:boolean;change:(fn:(d:GanttIR)=>void)=>void}){
  const addSection=()=>change(d=>{let i=1,label='Section '+i;while(d.sections.some(s=>s.label===label))label='Section '+(++i);let j=1,id='Task'+j;while(d.sections.some(s=>s.tasks.some(t=>t.id===id)))id='Task'+(++j);d.sections.push({label,tasks:[{id,label:'New task',status:[],start:'2026-01-01',end:'1d'}]})})
  return <>
    <form className="mg-sequence-fields" key={ir.title} onSubmit={e=>{e.preventDefault();const title=val(new FormData(e.currentTarget),'title');change(d=>{d.title=title})}}><label className="mg-sequence-text">Title<input name="title" defaultValue={ir.title}/></label><button disabled={busy}>Apply title</button></form>
    {ir.sections.map((section,i)=><div className="mg-sequence-item" key={section.label}>
      <div className="mg-sequence-item-head"><strong>{section.label}</strong><div className="mg-actions"><button disabled={busy||i===0} onClick={()=>change(d=>reorder(d.sections,i,-1))}>Up</button><button disabled={busy||i===ir.sections.length-1} onClick={()=>change(d=>reorder(d.sections,i,1))}>Down</button><button disabled={busy||ir.sections.length===1||section.tasks.some(t=>ganttReferenced(ir,t.id))} onClick={()=>{if(window.confirm('Remove section and its tasks?'))change(d=>{d.sections.splice(i,1)})}}>Remove section</button></div></div>
      <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const label=val(new FormData(e.currentTarget),'label');change(d=>{d.sections[i].label=label})}}><label className="mg-sequence-text">Section label<input name="label" defaultValue={section.label} required/></label><button disabled={busy}>Rename section</button></form>
      {section.tasks.map((task,j)=><div className="mg-sequence-item" key={task.id+JSON.stringify(task)}>
        <div className="mg-actions"><button disabled={busy||j===0} onClick={()=>change(d=>reorder(d.sections[i].tasks,j,-1))}>Up</button><button disabled={busy||j===section.tasks.length-1} onClick={()=>change(d=>reorder(d.sections[i].tasks,j,1))}>Down</button></div>
        <button type="button" disabled={busy} onClick={()=>change(d=>{const id=freshId('Task',d.sections.flatMap(s=>s.tasks.map(t=>t.id)));d.sections[i].tasks.splice(j+1,0,{...task,id,status:[...task.status]})})}>Duplicate task</button><TaskForm task={task} busy={busy} apply={next=>change(d=>{d.sections[i].tasks[j]=next;if(next.id!==task.id)for(const s of d.sections)for(const t of s.tasks)if(t.start==='after '+task.id)t.start='after '+next.id})} remove={section.tasks.length>1&&!ganttReferenced(ir,task.id)?()=>change(d=>{d.sections[i].tasks.splice(j,1)}):undefined}/>
      </div>)}
      <TaskForm busy={busy} apply={t=>change(d=>{d.sections[i].tasks.push(t)})}/>
    </div>)}
    <button disabled={busy||ir.sections.length>=64} onClick={addSection}>Add section</button>
  </>
}
function KanbanEditor({ir,busy,change}:{ir:KanbanIR;busy:boolean;change:(fn:(d:KanbanIR)=>void)=>void}){
  return <div className="mg-kanban-board">
    {ir.columns.map((column,i)=><div className="mg-sequence-item" key={column.id}>
      <div className="mg-sequence-item-head"><strong>{column.label}</strong><div className="mg-actions"><button disabled={busy||i===0} onClick={()=>change(d=>reorder(d.columns,i,-1))}>Left</button><button disabled={busy||i===ir.columns.length-1} onClick={()=>change(d=>reorder(d.columns,i,1))}>Right</button><button disabled={busy||ir.columns.length===1} onClick={()=>{if(!column.cards.length||window.confirm('Remove this column and its cards?'))change(d=>{d.columns.splice(i,1)})}}>Remove column</button></div></div>
      <form className="mg-sequence-fields" key={column.label} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);change(d=>{d.columns[i].id=val(f,'id');d.columns[i].label=val(f,'label')})}}><label>Column ID<input name="id" required defaultValue={column.id}/></label><label className="mg-sequence-text">Column label<input name="label" required defaultValue={column.label}/></label><button disabled={busy}>Apply column</button></form>
      {column.cards.map((card,j)=><div className="mg-sequence-item" key={card.id+card.label}>
        <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);change(d=>{d.columns[i].cards[j]={id:val(f,'id'),label:val(f,'label')}})}}>
          <label>Card ID<input name="id" required defaultValue={card.id}/></label><label className="mg-sequence-text">Card label<input name="label" required defaultValue={card.label}/></label><button disabled={busy}>Apply card</button>
        </form>
        <div className="mg-actions"><button disabled={busy||j===0} onClick={()=>change(d=>reorder(d.columns[i].cards,j,-1))}>Up</button><button disabled={busy||j===column.cards.length-1} onClick={()=>change(d=>reorder(d.columns[i].cards,j,1))}>Down</button><button disabled={busy} onClick={()=>change(d=>{d.columns[i].cards.splice(j,1)})}>Remove card</button>
          <select aria-label={'Move '+card.label+' to column'} value={column.id} disabled={busy} onChange={e=>{const dest=ir.columns.findIndex(c=>c.id===e.target.value);if(dest!==i&&dest>=0)change(d=>{const [c]=d.columns[i].cards.splice(j,1);d.columns[dest].cards.push(c)})}}>{ir.columns.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select>
        </div>
      </div>)}
      <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);change(d=>{d.columns[i].cards.push({id:val(f,'id')||freshId('Card',d.columns.flatMap(c=>[c.id,...c.cards.map(t=>t.id)])),label:val(f,'label')})})}}><label>New card ID<input name="id" placeholder="Auto if blank"/></label><label className="mg-sequence-text">New card label<input name="label" required/></label><button disabled={busy}>Add card</button></form>
    </div>)}
    <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);change(d=>{d.columns.push({id:val(f,'id'),label:val(f,'label'),cards:[]})})}}><label>New column ID<input name="id" required/></label><label className="mg-sequence-text">New column label<input name="label" required/></label><button disabled={busy||ir.columns.length>=64}>Add column</button></form>
  </div>
}
export function PlanningEditor({ir,busy,onChange}:{ir:PlanningIR;busy:boolean;onChange:(next:PlanningIR)=>Promise<boolean>}){
  function change<T extends PlanningIR>(current:T,fn:(draft:T)=>void){if(busy)return;const draft=structuredClone(current);fn(draft);void onChange(draft)}
  return <section className="mg-sequence-editor" aria-label={ir.kind==='gantt'?'Gantt editor':'Kanban editor'}>
    <div className="mg-panel-heading"><strong>{ir.kind==='gantt'?'Schedule and tasks':'Kanban board'}</strong><small>Validated source changes; unsupported metadata stays in Source / Preview.</small></div>
    {ir.kind==='gantt'?<GanttEditor ir={ir} busy={busy} change={fn=>change(ir,fn)}/>:<KanbanEditor ir={ir} busy={busy} change={fn=>change(ir,fn)}/>}
  </section>
}
