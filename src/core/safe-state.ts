import {safeId,safeLabel} from './safe-flowchart'
export interface StateTransition {from:string;to:string;label:string}
export interface StateNode {id:string;label:string;scope?:StateScope}
export interface StateScope {states:StateNode[];transitions:StateTransition[]}
export interface StateIR {kind:'state';header:'stateDiagram'|'stateDiagram-v2';root:StateScope}
export type StateResult={ok:true;ir:StateIR}|{ok:false;reason:string}
const reserved=new Set(['state','statediagram','direction','note','fork','join','choice','concurrent','as'])
export const stateId=(id:string)=>safeId(id)&&!reserved.has(id.toLowerCase())
const emptyScope=():StateScope=>({states:[],transitions:[]})
const fail=(line:number,message:string):StateResult=>({ok:false,reason:'Line '+line+': '+message+' Original source is preserved. Use Source / Preview.'})
export function readState(source:string):StateResult{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()!==''),header=lines[first]?.trim()
  if(header!=='stateDiagram'&&header!=='stateDiagram-v2')return fail(1,'Expected a state diagram header.')
  const root=emptyScope(),ids=new Set<string>(),stack=[root]
  let transitions=0
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    const scope=stack.at(-1)!
    if(s==='}'){
      if(stack.length===1||!scope.states.length)return fail(i+1,'Unexpected close or empty composite.')
      stack.pop();continue
    }
    const plain=/^state\s+([A-Za-z][A-Za-z0-9_]*)\s*(\{)?$/.exec(s)
    const alias=/^state\s+"([^"]+)"\s+as\s+([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
    if(plain||alias){
      const id=plain?plain[1]:alias![2],label=alias?alias[1]:''
      if(scope.transitions.length||!stateId(id)||ids.has(id)||ids.size>=200||label&&!safeLabel(label)||plain?.[2]&&stack.length>=8)return fail(i+1,'Declare unique states before local transitions; nesting is bounded.')
      const n:StateNode={id,label}
      scope.states.push(n);ids.add(id)
      if(plain?.[2]){n.scope=emptyScope();stack.push(n.scope)}
      continue
    }
    const m=/^(\[\*\]|[A-Za-z][A-Za-z0-9_]*)\s*-->\s*(\[\*\]|[A-Za-z][A-Za-z0-9_]*)(?:\s*:\s*(.+))?$/.exec(s)
    const local=(id:string)=>id==='[*]'||scope.states.some(n=>n.id===id)
    if(!m||!local(m[1])||!local(m[2])||m[1]==='[*]'&&m[2]==='[*]'||m[3]&&!safeLabel(m[3])||++transitions>500)return fail(i+1,'Unsupported or cross-scope transition. Declare states explicitly.')
    scope.transitions.push({from:m[1],to:m[2],label:m[3]??''})
  }
  if(stack.length!==1||!root.states.length)return fail(lines.length,'Unclosed composite or no states.')
  return {ok:true,ir:{kind:'state',header,root}}
}
export function writeState(ir:StateIR):string{
  const lines:string[]=[ir.header]
  let count=0
  function emit(scope:StateScope,depth:number){
    if(depth>8)throw Error('State nesting limit exceeded.')
    const pad='  '.repeat(depth)
    for(const n of scope.states){
      if(++count>200)throw Error('State limit exceeded.')
      if(n.scope){lines.push(pad+'state '+n.id+' {');emit(n.scope,depth+1);lines.push(pad+'}')}
      else lines.push(pad+'state '+(n.label?'"'+n.label+'" as ':'')+n.id)
    }
    for(const t of scope.transitions)lines.push(pad+t.from+' --> '+t.to+(t.label?' : '+t.label:''))
  }
  emit(ir.root,1)
  const source=lines.join('\n')+'\n',check=readState(source)
  const sig=(s:StateScope):unknown=>[s.states.map(n=>[n.id,n.label,n.scope?sig(n.scope):null]),s.transitions.map(t=>[t.from,t.to,t.label])]
  if(!check.ok||ir.header!==check.ir.header||JSON.stringify(sig(ir.root))!==JSON.stringify(sig(check.ir.root)))throw Error(check.ok?'State semantic round-trip failed.':check.reason)
  return source
}
export function allStateIds(scope:StateScope):string[]{return scope.states.flatMap(n=>[n.id,...(n.scope?allStateIds(n.scope):[])])}
export function scopeReferenced(scope:StateScope,id:string):boolean{return scope.transitions.some(t=>t.from===id||t.to===id)}
