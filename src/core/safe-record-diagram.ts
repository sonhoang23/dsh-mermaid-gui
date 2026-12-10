import { safeId,safeLabel } from './safe-flowchart'
export const CLASS_LINKS=['<|--','--|>','*--','--*','o--','--o','-->','<--','--','..>','<..','..|>','<|..','..'] as const
export const ER_CARDS_LEFT=['||','o|','}|','}o'] as const
export const ER_CARDS_RIGHT=['||','|o','|{','o{'] as const
export type RecordKind='class'|'er'
export interface ClassMember {kind:'field'|'method';visibility:string;name:string;type:string;parameters:string}
export interface ERMember {kind:'attribute';name:string;type:string;keys:string;comment:string}
export type RecordMember=ClassMember|ERMember
export interface RecordEntity {id:string;members:RecordMember[]}
export interface RecordLink {from:string;to:string;connector:string;label:string;left:string;right:string}
export interface RecordIR {kind:RecordKind;header:string;entities:RecordEntity[];links:RecordLink[]}
export type RecordResult={ok:true;ir:RecordIR}|{ok:false;reason:string}
const TYPE=/^[A-Za-z][A-Za-z0-9_]*(?:\[\])?$/
const ID='[A-Za-z][A-Za-z0-9_]*'
const CLASS_MEMBER=new RegExp('^([+#~-]?)(?:('+ID+'(?:\\[\\])?)\\s+)?('+ID+')(?:\\(([^()]*)\\)(?:\\s+('+ID+'(?:\\[\\])?))?)?$')
const CARD=/^(?:[0-9]{1,4}|[0-9]{1,4}\.\.(?:[0-9]{1,4}|\*)|\*|n)$/
const CLASS_REL=/^([A-Za-z][A-Za-z0-9_]*)(?:\s+"([^"]+)")?\s*(<\|--|--\|>|\*--|--\*|o--|--o|-->|<--|\.\.\|>|<\|\.\.|\.\.>|<\.\.|--|\.\.)\s*(?:"([^"]+)"\s*)?([A-Za-z][A-Za-z0-9_]*)(?:\s*:\s*(.+))?$/
const ER_REL=/^([A-Za-z][A-Za-z0-9_]*)\s*(\|\||o\||\}\||\}o)(--|\.\.)(\|\||\|o|\|\{|o\{)\s*([A-Za-z][A-Za-z0-9_]*)\s*:\s*(?:"([^"]+)"|([^"]+))$/
const ER_MEMBER=/^([A-Za-z][A-Za-z0-9_]*(?:\[\])?)\s+([A-Za-z][A-Za-z0-9_]*)(?:\s+(PK|FK|UK)(?:\s*,\s*(PK|FK|UK))?(?:\s*,\s*(PK|FK|UK))?)?(?:\s+"([^"]+)")?$/
const reserved=new Set(['classdiagram','classdiagram-v2','erdiagram','namespace','note','direction','annotation','interface','abstract','state','hide','show'])
export const recordId=(s:string)=>safeId(s)&&!reserved.has(s.toLowerCase())
function fail(line:number,message:string):RecordResult{return {ok:false,reason:'Line '+line+': '+message+' Original source is preserved. Use Source / Preview.'}}
export function readClassMember(s:string):ClassMember|null{
  const m=CLASS_MEMBER.exec(s)
  if(!m||!recordId(m[3]))return null
  const method=m[4]!==undefined
  if(method&&m[2])return null
  if(!method&&!m[2])return null
  const parameters=method?m[4].trim():''
  if(parameters&&!parameters.split(',').every(p=>new RegExp('^'+ID+'(?:\\[\\])?\\s+'+ID+'$').test(p.trim())))return null
  return {kind:method?'method':'field',visibility:m[1],name:m[3],type:method?(m[5]??''):m[2],parameters:parameters.split(',').map(p=>p.trim().replace(/\s+/g,' ')).join(', ')}
}
export function readERMember(s:string):ERMember|null{
  const m=ER_MEMBER.exec(s)
  if(!m||!recordId(m[2])||!TYPE.test(m[1]))return null
  const keys=[m[3],m[4],m[5]].filter(Boolean)
  if(new Set(keys).size!==keys.length||m[6]&&!safeLabel(m[6]))return null
  return {kind:'attribute',type:m[1],name:m[2],keys:keys.join(', '),comment:m[6]??''}
}
export function memberText(m:RecordMember):string{
  if(m.kind==='attribute')return m.type+' '+m.name+(m.keys?' '+m.keys:'')+(m.comment?' "'+m.comment+'"':'')
  return m.visibility+(m.kind==='field'?m.type+' '+m.name:m.name+'('+m.parameters+')'+(m.type?' '+m.type:''))
}
export function readRecord(source:string,kind:RecordKind):RecordResult{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()!==''),header=lines[first]?.trim()??''
  if(kind==='class'?!/^classDiagram(?:-v2)?$/.test(header):header!=='erDiagram')return fail(1,'Unexpected diagram header.')
  const ir:RecordIR={kind,header,entities:[],links:[]},ids=new Set<string>()
  let current:RecordEntity|undefined,linksStarted=false,count=0
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(++count>1000)return fail(i+1,'Statement limit exceeded.')
    if(current){
      if(s==='}'){current=undefined;continue}
      const m=kind==='class'?readClassMember(s):readERMember(s)
      if(!m||current.members.length>=100||current.members.some(x=>x.name===m.name&&x.kind===m.kind&&(x.kind!=='method'||m.kind!=='method'||x.parameters===m.parameters)))return fail(i+1,'Unsupported or duplicate member.')
      current.members.push(m);continue
    }
    const decl=kind==='class'?/^class\s+([A-Za-z][A-Za-z0-9_]*)\s*(\{)?$/.exec(s):/^([A-Za-z][A-Za-z0-9_]*)\s*(\{)?$/.exec(s)
    if(decl){
      if(linksStarted||!recordId(decl[1])||ids.has(decl[1])||ids.size>=128)return fail(i+1,'Declare unique entities before relationships.')
      const e={id:decl[1],members:[]};ids.add(e.id);ir.entities.push(e);if(decl[2])current=e;continue
    }
    linksStarted=true
    if(kind==='class'){
      const m=CLASS_REL.exec(s)
      if(!m||!ids.has(m[1])||!ids.has(m[5])||m[2]&&!CARD.test(m[2])||m[4]&&!CARD.test(m[4])||m[6]&&!safeLabel(m[6]))return fail(i+1,'Unsupported relationship or undeclared class.')
      ir.links.push({from:m[1],to:m[5],connector:m[3],left:m[2]??'',right:m[4]??'',label:m[6]??''})
    }else{
      const m=ER_REL.exec(s)
      if(!m||!ids.has(m[1])||!ids.has(m[5])||!safeLabel(m[6]??m[7]))return fail(i+1,'Unsupported relationship or undeclared entity.')
      ir.links.push({from:m[1],to:m[5],connector:m[3],left:m[2],right:m[4],label:m[6]??m[7]})
    }
    if(ir.links.length>500)return fail(i+1,'Relationship limit exceeded.')
  }
  if(current||!ir.entities.length)return fail(lines.length,'Unclosed declaration or no explicit entities.')
  return {ok:true,ir}
}
export function writeRecord(ir:RecordIR):string{
  const lines=[ir.header]
  for(const e of ir.entities){
    const decl='  '+(ir.kind==='class'?'class ':'')+e.id
    if(!e.members.length){lines.push(decl);continue}
    lines.push(decl+' {',...e.members.map(m=>'    '+memberText(m)),'  }')
  }
  for(const l of ir.links){
    if(ir.kind==='class')lines.push('  '+l.from+(l.left?' "'+l.left+'"':'')+' '+l.connector+' '+(l.right?'"'+l.right+'" ':'')+l.to+(l.label?' : '+l.label:''))
    else lines.push('  '+l.from+' '+l.left+l.connector+l.right+' '+l.to+' : "'+l.label+'"')
  }
  const source=lines.join('\n')+'\n',check=readRecord(source,ir.kind)
  const sig=(x:RecordIR)=>JSON.stringify([x.kind,x.header,x.entities.map(e=>[e.id,e.members.map(m=>m.kind==='attribute'?[m.kind,m.type,m.name,m.keys,m.comment]:[m.kind,m.visibility,m.type,m.name,m.parameters])]),x.links.map(l=>[l.from,l.to,l.connector,l.left,l.right,l.label])])
  if(!check.ok||sig(check.ir)!==sig(ir))throw Error(check.ok?'Record diagram semantic round-trip failed.':check.reason)
  return source
}
export function recordReferenced(ir:RecordIR,id:string):boolean{return ir.links.some(l=>l.from===id||l.to===id)}
