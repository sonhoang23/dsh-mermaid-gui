import {safeId,safeLabel} from './safe-flowchart'
export const ARCH_ICONS=['cloud','database','disk','internet','server'] as const
export type LayoutRow={type:'group'|'service';id:string;icon:string;label:string;parent:string}|{type:'junction';id:string;parent:string}|{type:'archLink';from:string;fromSide:string;arrow:string;toSide:string;to:string}|{type:'block';id:string;label:string;span:string}|{type:'space';span:string}|{type:'blockLink';from:string;arrow:string;to:string}
export interface ArchitectureIR {kind:'architecture';rows:LayoutRow[]}
export interface BlockIR {kind:'block';header:'block'|'block-beta';columns:number;rows:LayoutRow[]}
export type LayoutIR=ArchitectureIR|BlockIR
type Result<T>={ok:true;ir:T}|{ok:false;reason:string}
const fail=(line:number,reason:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+reason+' Original source is preserved. Use Source / Preview.'})
const id=(s:string)=>safeId(s)&&!['group','service','junction','in','architecture','block','space','columns','end','style','class','classdef'].includes(s.toLowerCase())
const label=(s:string)=>safeLabel(s)&&s.trim()===s&&!/[\[\]"\\]/.test(s)
const span=(s:string)=>/^[1-9]\d?$/.test(s)&&Number(s)<=32
export function readArchitecture(source:string):Result<ArchitectureIR>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim())
  if(lines[first]?.trim()!=='architecture-beta')return fail(1,'Expected architecture-beta.')
  const rows:LayoutRow[]=[],ids=new Map<string,string>()
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(rows.length>=500)return fail(i+1,'Statement limit exceeded.')
    const n=/^(group|service) ([A-Za-z][A-Za-z0-9_]*)\((cloud|database|disk|internet|server)\)\[([^\[\]]+)\](?: in ([A-Za-z][A-Za-z0-9_]*))?$/.exec(s)
    const j=/^junction ([A-Za-z][A-Za-z0-9_]*)(?: in ([A-Za-z][A-Za-z0-9_]*))?$/.exec(s)
    if(n||j){
      const key=n?n[2]:j![1],parent=(n?n[5]:j![2])??''
      if(!id(key)||ids.has(key)||parent&&ids.get(parent)!=='group'||n&&!label(n[4]))return fail(i+1,'Invalid ID, label or parent; declare groups before children.')
      if(n){const type=n[1]==='group'?'group':'service';rows.push({type,id:key,icon:n[3],label:n[4],parent});ids.set(key,type)}
      else{rows.push({type:'junction',id:key,parent});ids.set(key,'junction')}
      continue
    }
    const e=/^([A-Za-z][A-Za-z0-9_]*):([TBLR]) (<-->|<--|-->|--) ([TBLR]):([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
    if(e&&e[1]!==e[5]&&[e[1],e[5]].every(k=>['service','junction'].includes(ids.get(k)??''))){
      rows.push({type:'archLink',from:e[1],fromSide:e[2],arrow:e[3],toSide:e[4],to:e[5]});continue
    }
    return fail(i+1,'Unsupported architecture statement or unresolved link.')
  }
  return rows.some(x=>x.type==='service')?{ok:true,ir:{kind:'architecture',rows}}:fail(1,'At least one service required.')
}
export function readBlock(source:string):Result<BlockIR>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()),header=lines[first]?.trim()
  if(header!=='block'&&header!=='block-beta')return fail(1,'Expected block header.')
  const rows:LayoutRow[]=[],ids=new Set<string>();let columns=0
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(rows.length>=500)return fail(i+1,'Statement limit exceeded.')
    const c=/^columns ([1-9]\d?)$/.exec(s)
    if(c&&!columns&&!rows.length&&span(c[1])){columns=Number(c[1]);continue}
    if(!columns)return fail(i+1,'Explicit bounded columns required.')
    const b=/^([A-Za-z][A-Za-z0-9_]*)\["([^"]+)"\](?::([1-9]\d?))?$/.exec(s)
    if(b&&id(b[1])&&!ids.has(b[1])&&label(b[2])&&span(b[3]??'1')&&Number(b[3]??1)<=columns){
      ids.add(b[1]);rows.push({type:'block',id:b[1],label:b[2],span:b[3]??'1'});continue
    }
    const gap=/^space(?::([1-9]\d?))?$/.exec(s)
    if(gap&&span(gap[1]??'1')&&Number(gap[1]??1)<=columns){rows.push({type:'space',span:gap[1]??'1'});continue}
    const e=/^([A-Za-z][A-Za-z0-9_]*) (-->|---) ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
    if(e&&ids.has(e[1])&&ids.has(e[3])&&e[1]!==e[3]){rows.push({type:'blockLink',from:e[1],arrow:e[2],to:e[3]});continue}
    return fail(i+1,'Unsupported block statement or unresolved link.')
  }
  return columns&&ids.size?{ok:true,ir:{kind:'block',header,columns,rows}}:fail(1,'Columns and at least one block required.')
}
function rowSource(row:LayoutRow):string{
  switch(row.type){
    case 'group':case 'service':return row.type+' '+row.id+'('+row.icon+')['+row.label+']'+(row.parent?' in '+row.parent:'')
    case 'junction':return 'junction '+row.id+(row.parent?' in '+row.parent:'')
    case 'archLink':return row.from+':'+row.fromSide+' '+row.arrow+' '+row.toSide+':'+row.to
    case 'block':return row.id+'["'+row.label+'"]'+(row.span==='1'?'':':'+row.span)
    case 'space':return 'space'+(row.span==='1'?'':':'+row.span)
    case 'blockLink':return row.from+' '+row.arrow+' '+row.to
  }
}
export function writeLayout(ir:LayoutIR):string{
  const source=[...(ir.kind==='architecture'?['architecture-beta']:[ir.header,'  columns '+ir.columns]),...ir.rows.map(row=>'  '+rowSource(row))].join('\n')+'\n'
  const result=ir.kind==='architecture'?readArchitecture(source):readBlock(source)
  if(!result.ok)throw Error(result.reason)
  if(JSON.stringify(result.ir)!==JSON.stringify(ir))throw Error('Layout semantic round-trip failed.')
  return source
}
export function renameLayoutRow(ir:LayoutIR,index:number,next:LayoutRow):void{
  const old=ir.rows[index]
  ir.rows[index]=next
  if(!('id' in old)||!('id' in next)||old.id===next.id)return
  for(const row of ir.rows){
    if('parent' in row&&row.parent===old.id)row.parent=next.id
    if('from' in row){if(row.from===old.id)row.from=next.id;if(row.to===old.id)row.to=next.id}
  }
}
