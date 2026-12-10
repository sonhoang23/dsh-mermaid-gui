import {safeId,safeLabel} from './safe-flowchart'
export const GANTT_STATUS=['done','active','crit','milestone'] as const
export interface GanttTask {id:string;label:string;status:string[];start:string;end:string}
export interface GanttSection {label:string;tasks:GanttTask[]}
export interface GanttIR {kind:'gantt';title:string;sections:GanttSection[]}
export interface KanbanCard {id:string;label:string}
export interface KanbanColumn {id:string;label:string;cards:KanbanCard[]}
export interface KanbanIR {kind:'kanban';columns:KanbanColumn[]}
export type PlanningIR=GanttIR|KanbanIR
export type PlanningResult<T extends PlanningIR>={ok:true;ir:T}|{ok:false;reason:string}
const fail=(line:number,message:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+message+' Original source is preserved. Use Source / Preview.'})
const simpleLabel=(s:string)=>safeLabel(s)&&!s.includes(':')
export function validDate(s:string):boolean{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false
  const date=new Date(s+'T00:00:00Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===s
}
const statusSet=new Set<string>(GANTT_STATUS)
const duration=/^(?:0|[1-9]\d{0,4})[dhm]$/
export function planningId(s:string):boolean{return safeId(s)&&!['title','section','dateformat','gantt','kanban','after','done','active','crit','milestone'].includes(s.toLowerCase())}
export function readGantt(source:string):PlanningResult<GanttIR>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()!=='')
  if(lines[first]?.trim()!=='gantt')return fail(1,'Expected gantt header.')
  const ir:GanttIR={kind:'gantt',title:'',sections:[]},ids=new Set<string>()
  let dateFormat=false,current:GanttSection|undefined
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(!current&&s.startsWith('title ')&&!ir.title){
      const title=s.slice(6);if(!simpleLabel(title))return fail(i+1,'Unsupported title.')
      ir.title=title;continue
    }
    if(!current&&s==='dateFormat YYYY-MM-DD'&&!dateFormat){dateFormat=true;continue}
    if(s.startsWith('section ')){
      const label=s.slice(8)
      if(!dateFormat||!simpleLabel(label)||ir.sections.length>=64||ir.sections.some(x=>x.label===label))return fail(i+1,'Unique sections and YYYY-MM-DD date format required.')
      current={label,tasks:[]};ir.sections.push(current);continue
    }
    if(!current||!dateFormat)return fail(i+1,'Unsupported directive or missing section.')
    const m=/^([^:]+):\s*(.+)$/.exec(s)
    if(!m||!simpleLabel(m[1].trim()))return fail(i+1,'Unsupported task.')
    const parts=m[2].split(',').map(x=>x.trim()),status:string[]=[]
    while(statusSet.has(parts[0]))status.push(parts.shift()!)
    const [id,start,end]=parts
    if(parts.length!==3||!planningId(id)||ids.has(id)||ids.size>=500||new Set(status).size!==status.length)return fail(i+1,'Task requires a unique explicit ID, start, and end or duration.')
    const after=/^after ([A-Za-z][A-Za-z0-9_]*)$/.exec(start)
    if(!validDate(start)&&(!after||!ids.has(after[1])))return fail(i+1,'Use a date or after an earlier task ID.')
    if(!duration.test(end)&&(!validDate(end)||after||end<start))return fail(i+1,'Use an explicit end date or bounded duration.')
    if(end.startsWith('0')&&duration.test(end)&&!status.includes('milestone'))return fail(i+1,'Zero duration requires milestone status.')
    ids.add(id);current.tasks.push({id,label:m[1].trim(),status,start,end})
  }
  if(!dateFormat||!ir.sections.length||ir.sections.some(s=>!s.tasks.length))return fail(lines.length,'Explicit date format and nonempty sections required.')
  return {ok:true,ir}
}
export function writeGantt(ir:GanttIR):string{
  const lines=['gantt',...(ir.title?['  title '+ir.title]:[]),'  dateFormat YYYY-MM-DD']
  for(const s of ir.sections){lines.push('  section '+s.label);for(const t of s.tasks)lines.push('    '+t.label+' :'+[...t.status,t.id,t.start,t.end].join(', '))}
  const source=lines.join('\n')+'\n',r=readGantt(source)
  const sig=(v:GanttIR)=>JSON.stringify([v.title,v.sections.map(s=>[s.label,s.tasks.map(t=>[t.id,t.label,t.status,t.start,t.end])])])
  if(!r.ok||sig(r.ir)!==sig(ir))throw Error(r.ok?'Gantt semantic round-trip failed.':r.reason)
  return source
}
export function ganttReferenced(ir:GanttIR,id:string):boolean{return ir.sections.some(s=>s.tasks.some(t=>t.start==='after '+id))}
const kanbanId=(s:string)=>safeId(s)&&s.toLowerCase()!=='kanban'
const kanbanToken=/^([A-Za-z][A-Za-z0-9_]*)\[([^\[\]]+)\]$/
export function readKanban(source:string):PlanningResult<KanbanIR>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()!=='')
  if(lines[first]?.trim()!=='kanban')return fail(1,'Expected kanban header.')
  const ir:KanbanIR={kind:'kanban',columns:[]},ids=new Set<string>()
  let columnIndent:number|undefined,cardIndent:number|undefined,current:KanbanColumn|undefined
  for(let i=first+1;i<lines.length;i++){
    const raw=lines[i],s=raw.trim();if(!s)continue
    const indent=raw.length-raw.trimStart().length,m=kanbanToken.exec(s)
    if(raw.includes('\t')||!m||!kanbanId(m[1])||!simpleLabel(m[2])||ids.has(m[1])||ids.size>=500)return fail(i+1,'Only unique explicit column/card IDs and plain bracket labels are supported.')
    ids.add(m[1])
    if(columnIndent===undefined)columnIndent=indent
    if(indent===columnIndent){
      if(ir.columns.length>=64)return fail(i+1,'Column limit exceeded.')
      current={id:m[1],label:m[2],cards:[]};ir.columns.push(current);cardIndent=undefined;continue
    }
    if(!current||indent<=columnIndent||cardIndent!==undefined&&indent!==cardIndent)return fail(i+1,'Unsupported card nesting or indentation.')
    cardIndent=indent;current.cards.push({id:m[1],label:m[2]})
  }
  return ir.columns.length?{ok:true,ir}:fail(1,'At least one column required.')
}
export function writeKanban(ir:KanbanIR):string{
  const lines=['kanban']
  for(const c of ir.columns){lines.push('  '+c.id+'['+c.label+']');for(const t of c.cards)lines.push('    '+t.id+'['+t.label+']')}
  const source=lines.join('\n')+'\n',r=readKanban(source)
  const sig=(v:KanbanIR)=>JSON.stringify(v.columns.map(c=>[c.id,c.label,c.cards.map(t=>[t.id,t.label])]))
  if(!r.ok||sig(r.ir)!==sig(ir))throw Error(r.ok?'Kanban semantic round-trip failed.':r.reason)
  return source
}
