import {safeId,safeLabel} from './safe-flowchart'
export type ChartKind='pie'|'xy'|'radar'|'sankey'|'quadrant'
export type ChartRowType='title'|'slice'|'categories'|'range'|'bar'|'line'|'axes'|'curve'|'min'|'max'|'flow'|'x-axis'|'y-axis'|'quadrant-1'|'quadrant-2'|'quadrant-3'|'quadrant-4'|'point'
export interface ChartRow {type:ChartRowType;cells:string[]}
export interface ChartIR<K extends ChartKind=ChartKind>{kind:K;header:string;chartRows:ChartRow[]}
type Result<K extends ChartKind>={ok:true;ir:ChartIR<K>}|{ok:false;reason:string}
const fail=(line:number,reason:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+reason+' Original source is preserved. Use Source / Preview.'})
const plain=(s:string)=>safeLabel(s)&&!/[,:]/.test(s)
const number=(s:string)=>/^-?(?:0|[1-9]\d{0,8})(?:\.\d{1,6})?$/.test(s)&&Number.isFinite(Number(s))
const positive=(s:string)=>number(s)&&Number(s)>0
const pieValue=(s:string)=>/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(s)&&Number(s)>0
export const normalizeChartList=(s:string)=>s.split(',').map(x=>x.trim()).join(', ')
const list=(s:string)=>normalizeChartList(s).split(', ')
const headers:Record<ChartKind,RegExp>={pie:/^pie(?: showData)?(?: title (.+))?$/,xy:/^xychart(?:-beta)?$/,radar:/^radar-beta$/,sankey:/^sankey(?:-beta)?$/,quadrant:/^quadrantChart$/}
export function readChart<K extends ChartKind>(source:string,kind:K):Result<K>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()),rawHeader=lines[first]?.trim()??'',hm=headers[kind].exec(rawHeader)
  if(!hm)return fail(1,'Unsupported chart header.')
  const header=kind==='pie'?(rawHeader.startsWith('pie showData')?'pie showData':'pie'):rawHeader,chartRows:ChartRow[]=[]
  const seen=new Set<string>(),names=new Set<string>()
  const push=(type:ChartRowType,...cells:string[])=>chartRows.push({type,cells})
  const singleton=(type:ChartRowType,...cells:string[])=>{if(seen.has(type))return false;seen.add(type);push(type,...cells);return true}
  if(kind==='pie'&&hm[1]){if(!plain(hm[1]))return fail(first+1,'Unsupported pie title.');singleton('title',hm[1])}
  let count=0,plots=0,radarMin:number|undefined,radarMax:number|undefined
  const radarValues:number[]=[],flowEdges:[string,string][]=[]
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(chartRows.length>=500)return fail(i+1,'Statement limit exceeded.')
    let m:RegExpExecArray|null
    if(kind!=='sankey'&&(m=kind==='xy'?/^title "([^"]+)"$/.exec(s):/^title (.+)$/.exec(s))){
      if(!plain(m[1])||!singleton('title',m[1]))return fail(i+1,'Unsupported or duplicate title.')
      continue
    }
    if(kind==='pie'){
      m=/^"([^"]+)"\s*:\s*(\S+)$/.exec(s)
      if(m&&plain(m[1])&&pieValue(m[2])&&!names.has(m[1])){names.add(m[1]);push('slice',m[1],m[2]);plots++;continue}
    }else if(kind==='xy'){
      m=/^x-axis \[([^\]]+)\]$/.exec(s)
      if(m&&!plots){
        const xs=list(m[1])
        if(xs.length<=100&&xs.every(safeId)&&new Set(xs).size===xs.length&&singleton('categories',xs.join(', '))){count=xs.length;continue}
      }
      m=/^y-axis "([^"]+)" (\S+) --> (\S+)$/.exec(s)
      if(m&&!plots&&plain(m[1])&&number(m[2])&&number(m[3])&&Number(m[2])<Number(m[3])&&singleton('range',m[1],m[2],m[3]))continue
      m=/^(bar|line) \[([^\]]+)\]$/.exec(s)
      if(m&&count){
        const values=list(m[2])
        if(values.length===count&&values.every(number)&&plots<32){push(m[1]==='bar'?'bar':'line',values.join(', '));plots++;continue}
      }
    }else if(kind==='radar'){
      m=/^axis (.+)$/.exec(s)
      if(m&&!plots){
        const axes=list(m[1])
        if(axes.length>=3&&axes.length<=64&&axes.every(safeId)&&new Set(axes).size===axes.length&&singleton('axes',axes.join(', '))){count=axes.length;continue}
      }
      m=/^curve ([A-Za-z][A-Za-z0-9_]*)\{([^}]+)\}$/.exec(s)
      if(m&&count&&safeId(m[1])&&!names.has(m[1])&&plots<32){
        const values=list(m[2])
        if(values.length===count&&values.every(number)){names.add(m[1]);push('curve',m[1],values.join(', '));radarValues.push(...values.map(Number));plots++;continue}
      }
      m=/^(min|max) (\S+)$/.exec(s)
      if(m&&number(m[2])&&singleton(m[1]==='min'?'min':'max',m[2])){if(m[1]==='min')radarMin=Number(m[2]);else radarMax=Number(m[2]);continue}
    }else if(kind==='sankey'){
      const cells=s.split(',').map(x=>x.trim())
      if(cells.length===3&&plain(cells[0])&&plain(cells[1])&&cells[0]!==cells[1]&&positive(cells[2])){
        push('flow',...cells);flowEdges.push([cells[0],cells[1]]);plots++;continue
      }
    }else{
      m=/^(x-axis|y-axis) (.+) --> (.+)$/.exec(s)
      if(m&&plain(m[2])&&plain(m[3])&&singleton(m[1]==='x-axis'?'x-axis':'y-axis',m[2],m[3]))continue
      m=/^(quadrant-[1-4]) (.+)$/.exec(s)
      if(m&&plain(m[2])&&singleton(m[1] as ChartRowType,m[2]))continue
      m=/^([^:]+): \[(\S+),\s*(\S+)\]$/.exec(s)
      if(m&&plain(m[1])&&!names.has(m[1])&&number(m[2])&&number(m[3])&&[m[2],m[3]].every(v=>Number(v)>=0&&Number(v)<=1)){
        names.add(m[1]);push('point',m[1],m[2],m[3]);plots++;continue
      }
    }
    return fail(i+1,'Unsupported, duplicate or invalid chart statement.')
  }
  if(!plots)return fail(1,'At least one data row required.')
  if(kind==='radar'){
    const low=radarMin??0,high=radarMax??Math.max(...radarValues)
    if(high<=low||radarValues.some(v=>v<low||v>high))return fail(1,'Radar values must fit the scale.')
  }
  if(kind==='sankey'){
    const nodes=new Set(flowEdges.flat()),incoming=new Map([...nodes].map(n=>[n,0])),outgoing=new Map<string,string[]>()
    for(const [a,b] of flowEdges){incoming.set(b,incoming.get(b)!+1);outgoing.set(a,[...(outgoing.get(a)??[]),b])}
    const queue=[...nodes].filter(n=>incoming.get(n)===0);let visited=0
    while(queue.length){const a=queue.pop()!;visited++;for(const b of outgoing.get(a)??[]){const n=incoming.get(b)!-1;incoming.set(b,n);if(!n)queue.push(b)}}
    if(visited!==nodes.size)return fail(1,'Circular Sankey flows are not supported.')
  }
  return {ok:true,ir:{kind,header,chartRows}}
}
function rowSource(kind:ChartKind,row:ChartRow):string{
  const [a,b,c]=row.cells
  switch(row.type){
    case 'title':return 'title '+(kind==='xy'?'"'+a+'"':a)
    case 'slice':return '"'+a+'" : '+b
    case 'categories':return 'x-axis ['+a+']'
    case 'range':return 'y-axis "'+a+'" '+b+' --> '+c
    case 'bar':case 'line':return row.type+' ['+a+']'
    case 'axes':return 'axis '+a
    case 'curve':return 'curve '+a+'{'+b+'}'
    case 'flow':return a+','+b+','+c
    case 'x-axis':case 'y-axis':return row.type+' '+a+' --> '+b
    case 'point':return a+': ['+b+', '+c+']'
    default:return row.type+' '+a
  }
}
export function writeChart(ir:ChartIR):string{
  const source=[ir.header,...(ir.kind==='sankey'?['']:[]),...ir.chartRows.map(row=>(ir.kind==='sankey'?'':'  ')+rowSource(ir.kind,row))].join('\n')+'\n'
  const result=readChart(source,ir.kind)
  if(!result.ok)throw Error(result.reason)
  if(JSON.stringify(result.ir)!==JSON.stringify(ir))throw Error('Chart semantic round-trip failed.')
  return source
}
