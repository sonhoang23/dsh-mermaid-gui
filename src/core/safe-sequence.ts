import { safeId,safeLabel } from './safe-flowchart'
export const SEQUENCE_ARROWS=['->>','-->>','->','-->'] as const
export const FRAGMENT_KINDS=['alt','opt','loop','par'] as const
export type SequenceArrow=typeof SEQUENCE_ARROWS[number]
export type FragmentKind=typeof FRAGMENT_KINDS[number]
export interface Participant {id:string;kind:'participant'|'actor';alias?:string}
export interface Message {kind:'message';from:string;to:string;arrow:SequenceArrow;text:string}
export interface Branch {label:string;items:SequenceItem[]}
export interface Fragment {kind:'fragment';type:FragmentKind;branches:Branch[]}
export type SequenceItem=Message|Fragment
export interface SequenceIR {participants:Participant[];items:SequenceItem[]}
export type SafeSequence={ok:true;ir:SequenceIR}|{ok:false;reason:string}
const RESERVED=new Set(['participant','actor','as','alt','else','opt','loop','par','and','end','activate','deactivate','note','rect','break','critical','option','autonumber','destroy','create','box','sequenceDiagram'.toLowerCase()])
export const safeParticipantId=(id:string)=>safeId(id)&&!RESERVED.has(id.toLowerCase())
const fail=(line:number,message:string):SafeSequence=>({ok:false,reason:'Line '+line+': '+message+' Original source is preserved. Use Source / Preview.'})
export function readSequence(source:string):SafeSequence{
  if(source.length>100000)return fail(1,'Sequence exceeds 100 KB.')
  const lines=source.split(/\r?\n/),header=lines.findIndex(s=>s.trim()!=='')
  if(lines[header]?.trim()!=='sequenceDiagram')return fail(1,'Expected a sequenceDiagram header.')
  const ir:SequenceIR={participants:[],items:[]},ids=new Set<string>()
  const stack:Fragment[]=[]
  const items=()=>stack.at(-1)?.branches.at(-1)?.items??ir.items
  let body=false,count=0
  for(let i=header+1;i<lines.length;i++){
    const s=lines[i].trim()
    if(!s)continue
    const p=/^(participant|actor)\s+([A-Za-z][A-Za-z0-9_]*)(?:\s+as\s+(.+))?$/.exec(s)
    if(p){
      if(body||!safeParticipantId(p[2])||ids.has(p[2])||ids.size>=64||(p[3]!==undefined&&!safeLabel(p[3])))return fail(i+1,'Declare unique safe participants before messages.')
      ids.add(p[2]);ir.participants.push({id:p[2],kind:p[1] as Participant['kind'],...(p[3]?{alias:p[3]}:{})});continue
    }
    body=true
    const start=/^(alt|opt|loop|par)\s+(.+)$/.exec(s)
    if(start){
      if(!safeLabel(start[2])||stack.length>=8||++count>500)return fail(i+1,'Unsupported or over-limit fragment.')
      const fragment:Fragment={kind:'fragment',type:start[1] as FragmentKind,branches:[{label:start[2],items:[]}]}
      items().push(fragment);stack.push(fragment);continue
    }
    const branch=/^(else|and)\s+(.+)$/.exec(s)
    if(branch){
      const current=stack.at(-1)
      if(!current||(branch[1]==='else'?current.type!=='alt':current.type!=='par')||!safeLabel(branch[2])||++count>500)return fail(i+1,'Branch must belong to an alt or par fragment.')
      current.branches.push({label:branch[2],items:[]});continue
    }
    if(s==='end'){if(!stack.length)return fail(i+1,'Unexpected end.');stack.pop();continue}
    const m=/^([A-Za-z][A-Za-z0-9_]*)\s*(-->>|->>|-->|->)\s*([A-Za-z][A-Za-z0-9_]*)\s*:\s*(.+)$/.exec(s)
    if(!m||!ids.has(m[1])||!ids.has(m[3])||!safeLabel(m[4])||++count>500)return fail(i+1,'Unsupported message or statement. Use explicit participants and plain labels.')
    items().push({kind:'message',from:m[1],arrow:m[2] as SequenceArrow,to:m[3],text:m[4]})
  }
  if(stack.length)return fail(lines.length,'Unclosed fragment.')
  if(!ir.participants.length)return fail(1,'At least one explicit participant is required.')
  return {ok:true,ir}
}
export function writeSequence(ir:SequenceIR):string{
  const lines=['sequenceDiagram']
  for(const p of ir.participants)lines.push('  '+p.kind+' '+p.id+(p.alias!==undefined?' as '+p.alias:''))
  let count=0
  function emit(items:SequenceItem[],depth:number){
    if(depth>9)throw Error('Sequence fragment depth exceeds limit.')
    const pad='  '.repeat(depth)
    for(const item of items){
      if(++count>500)throw Error('Sequence exceeds statement limit.')
      if(item.kind==='message'){lines.push(pad+item.from+item.arrow+item.to+': '+item.text);continue}
      for(let i=0;i<item.branches.length;i++){
        const branch=item.branches[i]
        if(i&&++count>500)throw Error('Sequence exceeds statement limit.')
        lines.push(pad+(i?item.type==='alt'?'else':'and':item.type)+' '+branch.label)
        emit(branch.items,depth+1)
      }
      lines.push(pad+'end')
    }
  }
  emit(ir.items,1)
  const source=lines.join('\n')+'\n',check=readSequence(source)
  const sig=(x:SequenceIR):string=>JSON.stringify({
    participants:x.participants.map(p=>[p.id,p.kind,p.alias??null]),
    items:itemsSig(x.items)
  })
  function itemsSig(items:SequenceItem[]):unknown[]{return items.map(item=>item.kind==='message'?['message',item.from,item.to,item.arrow,item.text]:['fragment',item.type,item.branches.map(b=>[b.label,itemsSig(b.items)])])}
  if(!check.ok||sig(ir)!==sig(check.ir))throw Error(check.ok?'Sequence semantic round-trip failed.':check.reason)
  return source
}
export function participantReferenced(ir:SequenceIR,id:string):boolean{
  const has=(items:SequenceItem[]):boolean=>items.some(item=>item.kind==='message'?item.from===id||item.to===id:item.branches.some(b=>has(b.items)))
  return has(ir.items)
}
