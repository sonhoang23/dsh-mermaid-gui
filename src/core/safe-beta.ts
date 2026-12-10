import {safeId,safeLabel} from './safe-flowchart'
import {assertRenderSafe} from './render-policy'
export type BetaKind='wardley'|'venn'|'ishikawa'|'eventmodeling'|'railroad'|'swimlane'
export type BetaRowType='anchor'|'component'|'dependency'|'set'|'union'|'problem'|'category'|'cause'|'frame'|'rule'|'lane'|'step'|'handoff'
export interface BetaRow{type:BetaRowType;cells:string[]}
export interface BetaIR<K extends BetaKind=BetaKind>{kind:K;header:string;title:string;betaRows:BetaRow[]}
export const BETA_TYPES:Record<BetaKind,BetaRowType[]>={wardley:['anchor','component','dependency'],venn:['set','union'],ishikawa:['category','cause'],eventmodeling:['frame'],railroad:['rule'],swimlane:['lane','step','handoff']}
export const BETA_FIELDS:Record<BetaRowType,string[]>={anchor:['Name','Visibility','Evolution'],component:['Name','Visibility','Evolution'],dependency:['From','To'],set:['ID','Label','Size'],union:['Set IDs','Label','Size'],problem:['Problem'],category:['Category'],cause:['Category','Cause'],frame:['Number','Type','Entity'],rule:['Rule','Alternatives'],lane:['Lane ID'],step:['Lane ID','Node ID','Label'],handoff:['From','To']}
type Result<K extends BetaKind>={ok:true;ir:BetaIR<K>}|{ok:false;reason:string}
const headers:Record<BetaKind,RegExp>={wardley:/^wardley-beta$/,venn:/^venn-beta$/,ishikawa:/^ishikawa-beta$/,eventmodeling:/^eventmodeling$/,railroad:/^railroad-ebnf-beta$/,swimlane:/^swimlane-beta (TD|TB|LR|RL|BT)$/}
const fail=(line:number,why:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+why+' Original source is preserved. Use Source / Preview.'})
const coord=(s:string)=>/^(?:0(?:\.\d{1,6})?|1(?:\.0{1,6})?)$/.test(s)
const size=(s:string)=>!s||/^[1-9]\d{0,5}$/.test(s)
const plain=(s:string)=>safeLabel(s)&&!s.includes(':')
const name=(s:string)=>safeId(s)&&!['end','subgraph','set','union','title','component','anchor','dependency','tf','timeframe'].includes(s.toLowerCase())
const terminal=(s:string)=>safeLabel(s)&&!s.includes(',')
export function readBeta<K extends BetaKind>(source:string,kind:K):Result<K>{
  try{assertRenderSafe(source)}catch{return fail(1,'Source exceeds limits or security policy.')}
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()),header=lines[first]?.trim()??''
  if(!headers[kind].test(header))return fail(1,'Unsupported beta header.')
  const ir:BetaIR<K>={kind,header,title:'',betaRows:[]},ids=new Set<string>(),edges=new Set<string>(),sizes=new Map<string,number>()
  let linked=false,category='',baseIndent:number|undefined,childIndent:number|undefined,lane='',laneCount=0,laneSteps=0
  const push=(type:BetaRowType,...cells:string[])=>ir.betaRows.push({type,cells})
  for(let i=first+1;i<lines.length;i++){
    const raw=lines[i],s=raw.trim();if(!s)continue
    if(ir.betaRows.length>=500||raw.includes('\t'))return fail(i+1,'Statement or indentation limit.')
    let m:RegExpExecArray|null
    if(!ir.betaRows.length&&!ir.title&&['wardley','venn','railroad'].includes(kind)&&(m=/^title (?:"([^"]+)"|([^"]+))$/.exec(s))&&plain(m[1]??m[2])){ir.title=m[1]??m[2];continue}
    if(kind==='wardley'){
      m=/^(anchor|component) ([A-Za-z][A-Za-z0-9_]*) \[([^,\]]+),\s*([^\]]+)\]$/.exec(s)
      if(m&&!linked&&name(m[2])&&!ids.has(m[2])&&coord(m[3].trim())&&coord(m[4].trim())){ids.add(m[2]);push(m[1] as BetaRowType,m[2],m[3].trim(),m[4].trim());continue}
      m=/^([A-Za-z][A-Za-z0-9_]*) -> ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(m&&ids.has(m[1])&&ids.has(m[2])&&m[1]!==m[2]&&!edges.has(m[1]+':'+m[2])){linked=true;edges.add(m[1]+':'+m[2]);push('dependency',m[1],m[2]);continue}
    }else if(kind==='venn'){
      m=/^(set|union) ([A-Za-z][A-Za-z0-9_]*(?:,[A-Za-z][A-Za-z0-9_]*)*)(?:\["([^"]+)"\])?(?::(\d+))?$/.exec(s)
      if(m&&(!m[3]||plain(m[3]))&&size(m[4]??'')){
        const members=m[2].split(','),key=[...members].sort().join(',')
        if(m[1]==='set'&&members.length===1&&name(m[2])&&!linked&&!ids.has(m[2])&&ids.size<6){ids.add(m[2]);if(m[4])sizes.set(m[2],Number(m[4]));push('set',m[2],m[3]??'',m[4]??'');continue}
        if(m[1]==='union'&&members.length>=2&&new Set(members).size===members.length&&members.every(x=>ids.has(x))&&!edges.has(key)&&(!m[4]||members.every(x=>!sizes.has(x)||Number(m![4])<=sizes.get(x)!))){linked=true;edges.add(key);push('union',m[2],m[3]??'',m[4]??'');continue}
      }
    }else if(kind==='ishikawa'){
      const indent=raw.length-raw.trimStart().length
      if(!plain(s)||ids.has(s))return fail(i+1,'Unique plain problem and cause labels required.')
      if(baseIndent===undefined){baseIndent=indent;push('problem',s);ids.add(s);continue}
      if(indent===baseIndent){category=s;childIndent=undefined;push('category',s);ids.add(s);continue}
      if(category&&indent>baseIndent&&(childIndent===undefined||indent===childIndent)){childIndent=indent;push('cause',category,s);ids.add(s);continue}
    }else if(kind==='eventmodeling'){
      m=/^tf (\d{2,6}) (ui|cmd|evt) ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(m&&name(m[3])&&!ids.has(String(Number(m[1])))){ids.add(String(Number(m[1])));push('frame',m[1],m[2],m[3]);continue}
    }else if(kind==='railroad'){
      m=/^([A-Za-z][A-Za-z0-9_]*) = (.+)\s*;$/.exec(s)
      if(m&&name(m[1])&&!ids.has(m[1])){
        const values=m[2].trim().split(/\s*\|\s*/).map(x=>/^"([^"]+)"$/.exec(x)?.[1]??'')
        if(values.length<=32&&values.every(terminal)&&new Set(values).size===values.length){ids.add(m[1]);push('rule',m[1],values.join(', '));continue}
      }
    }else{
      m=/^subgraph ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(m&&!lane&&!linked&&name(m[1])&&!ids.has(m[1])){lane=m[1];laneSteps=0;laneCount++;ids.add(lane);push('lane',lane);continue}
      if(s==='end'&&lane&&laneSteps){lane='';continue}
      m=/^([A-Za-z][A-Za-z0-9_]*)\["([^"]+)"\]$/.exec(s)
      if(m&&lane&&name(m[1])&&!ids.has(m[1])&&plain(m[2])){ids.add(m[1]);sizes.set(m[1],1);laneSteps++;push('step',lane,m[1],m[2]);continue}
      m=/^([A-Za-z][A-Za-z0-9_]*) --> ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(m&&!lane&&sizes.has(m[1])&&sizes.has(m[2])&&m[1]!==m[2]&&!edges.has(m[1]+':'+m[2])){linked=true;edges.add(m[1]+':'+m[2]);push('handoff',m[1],m[2]);continue}
    }
    return fail(i+1,'Unsupported statement, duplicate ID or unresolved reference.')
  }
  if(!ir.betaRows.length||kind==='venn'&&ids.size<2||kind==='ishikawa'&&!category||kind==='swimlane'&&(lane||!laneCount))return fail(1,'Nonempty complete diagram required.')
  return {ok:true,ir}
}
export function writeBeta(ir:BetaIR):string{
  const lines=[ir.header];if(ir.title)lines.push('  title '+(ir.kind==='wardley'?ir.title:'"'+ir.title+'"'))
  let lane=''
  for(const row of ir.betaRows){
    const [a,b,c]=row.cells
    if(lane&&row.type!=='step'){lines.push('  end');lane=''}
    switch(row.type){
      case 'anchor':case 'component':lines.push('  '+row.type+' '+a+' ['+b+', '+c+']');break
      case 'dependency':lines.push('  '+a+' -> '+b);break
      case 'set':case 'union':lines.push('  '+row.type+' '+a+(b?'["'+b+'"]':'')+(c?':'+c:''));break
      case 'problem':case 'category':lines.push('  '+a);break
      case 'cause':lines.push('    '+b);break
      case 'frame':lines.push('  tf '+a+' '+b+' '+c);break
      case 'rule':lines.push('  '+a+' = '+b.split(',').map(v=>'"'+v.trim()+'"').join(' | ')+' ;');break
      case 'lane':lane=a;lines.push('  subgraph '+a);break
      case 'step':if(lane!==a)throw Error('Step must remain in its declared lane.');lines.push('    '+b+'["'+c+'"]');break
      case 'handoff':lines.push('  '+a+' --> '+b);break
    }
  }
  if(lane)lines.push('  end')
  const source=lines.join('\n')+'\n',result=readBeta(source,ir.kind)
  if(!result.ok)throw Error(result.reason)
  if(JSON.stringify(result.ir)!==JSON.stringify(ir))throw Error('Beta semantic round-trip failed.')
  return source
}
/** Add grouped rows in the declared parent, before the next group or dependency. */
export function insertBetaRow(ir:BetaIR,row:BetaRow):void{
  const rows=ir.betaRows
  if(row.type==='step'||row.type==='cause'){
    const parent=row.type==='step'?'lane':'category',i=rows.findIndex(x=>x.type===parent&&x.cells[0]===row.cells[0])
    if(i<0)throw Error('Select an existing parent.')
    let j=i+1;while(j<rows.length&&rows[j].type===row.type)j++
    rows.splice(j,0,row);return
  }
  if(row.type==='lane'){
    const firstLink=rows.findIndex(x=>x.type==='handoff'),at=firstLink<0?rows.length:firstLink
    let n=1;while(rows.some(x=>x.cells.includes('Step'+n)))n++
    rows.splice(at,0,row,{type:'step',cells:[row.cells[0],'Step'+n,'New step']});return
  }
  const before:Partial<Record<BetaRowType,BetaRowType>>={anchor:'dependency',component:'dependency',set:'union'}
  const at=rows.findIndex(x=>x.type===before[row.type])
  rows.splice(at<0?rows.length:at,0,row)
}
