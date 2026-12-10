import {safeLabel} from './safe-flowchart'
export type StoryKind='journey'|'timeline'
export interface StoryEntry{label:string;details:string[];score?:string}
export interface StorySection{label:string;entries:StoryEntry[]}
export interface StoryIR<K extends StoryKind=StoryKind>{kind:K;title:string;sections:StorySection[]}
type Result<K extends StoryKind>={ok:true;ir:StoryIR<K>}|{ok:false;reason:string}
const fail=(line:number,reason:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+reason+' Original source is preserved. Use Source / Preview.'})
const plain=(s:string)=>safeLabel(s)&&!s.includes(':')
const entryLabel=(s:string)=>plain(s)&&! /^(?:title|section)(?:\s|$)/.test(s)
export function readStory<K extends StoryKind>(source:string,kind:K):Result<K>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim())
  if(lines[first]?.trim()!==kind)return fail(1,'Expected '+kind+' header.')
  const ir:StoryIR<K>={kind,title:'',sections:[]}
  let current:StorySection|undefined,count=0
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(s.startsWith('title ')&&!current&&!ir.title){
      const title=s.slice(6);if(!plain(title))return fail(i+1,'Unsupported title.')
      ir.title=title;continue
    }
    if(s.startsWith('section ')){
      const label=s.slice(8)
      if(!plain(label)||ir.sections.length>=64||ir.sections.some(x=>!x.label||x.label===label)||current&&!current.entries.length)return fail(i+1,'Unique nonempty explicit sections required.')
      current={label,entries:[]};ir.sections.push(current);continue
    }
    if(!current){
      if(kind==='journey')return fail(i+1,'Declare a section before tasks.')
      current={label:'',entries:[]};ir.sections.push(current)
    }
    if(kind==='timeline'&&s.startsWith(':')){
      const last=current.entries.at(-1),events=s.slice(1).split(':').map(v=>v.trim())
      if(!last||events.some(v=>!plain(v))||last.details.length+events.length>32)return fail(i+1,'Unsupported event continuation.')
      last.details.push(...events);continue
    }
    const cells=s.split(':').map(v=>v.trim()),label=cells.shift()!
    if(!entryLabel(label)||count>=500)return fail(i+1,'Unsupported entry label or limit.')
    if(kind==='journey'){
      const score=cells[0],actors=(cells[1]??'').split(',').map(x=>x.trim())
      if(cells.length!==2||!/^[1-5]$/.test(score)||actors.length>32||actors.some(a=>!plain(a)||a.includes(','))||new Set(actors).size!==actors.length)return fail(i+1,'Task requires score 1-5 and unique actors.')
      current.entries.push({label,details:actors,score})
    }else{
      if(!cells.length||cells.length>32||cells.some(v=>!plain(v))||current.entries.some(e=>e.label===label))return fail(i+1,'Unique period and plain events required.')
      current.entries.push({label,details:cells})
    }
    count++
  }
  if(!ir.sections.length||ir.sections.some(s=>!s.entries.length))return fail(1,'At least one entry per section required.')
  return {ok:true,ir}
}
export function writeStory(ir:StoryIR):string{
  const lines:string[]=[ir.kind]
  if(ir.title)lines.push('  title '+ir.title)
  for(const section of ir.sections){
    if(section.label)lines.push('  section '+section.label)
    for(const entry of section.entries)lines.push('    '+entry.label+' : '+(ir.kind==='journey'?entry.score+' : '+entry.details.join(', '):entry.details.join(' : ')))
  }
  const source=lines.join('\n')+'\n',result=readStory(source,ir.kind)
  if(!result.ok)throw Error(result.reason)
  if(JSON.stringify(result.ir)!==JSON.stringify(ir))throw Error('Story semantic round-trip failed.')
  return source
}
