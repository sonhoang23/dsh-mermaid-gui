import {safeId,safeLabel} from './safe-flowchart'
export type SystemKind='requirement'|'c4'
export const REQUIREMENT_TYPES=['requirement','functionalRequirement','interfaceRequirement','performanceRequirement','physicalRequirement','designConstraint','element'] as const
export const REQUIREMENT_LINKS=['contains','copies','derives','satisfies','verifies','refines','traces'] as const
export const C4_TYPES=['Person','Person_Ext','System','System_Ext','SystemDb','SystemDb_Ext','SystemQueue','SystemQueue_Ext','Container','Container_Ext','ContainerDb','ContainerDb_Ext','ContainerQueue','ContainerQueue_Ext','Component','Component_Ext','ComponentDb','ComponentDb_Ext','ComponentQueue','ComponentQueue_Ext'] as const
export const C4_LINKS=['Rel','BiRel','Rel_Back','Rel_U','Rel_D','Rel_L','Rel_R'] as const
export const RISKS=['low','medium','high'] as const
export const METHODS=['analysis','inspection','test','demonstration'] as const
export interface SystemNode {type:string;id:string;fields:string[]}
export interface SystemLink {type:string;from:string;to:string;fields:string[]}
export interface SystemIR<K extends SystemKind=SystemKind>{kind:K;header:string;title:string;nodes:SystemNode[];links:SystemLink[]}
type Result<K extends SystemKind>={ok:true;ir:SystemIR<K>}|{ok:false;reason:string}
const fail=(line:number,reason:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+reason+' Original source is preserved. Use Source / Preview.'})
const id=(s:string)=>safeId(s)&&!['requirement','element','id','text','risk','type','docref','verifymethod','title','rel','birel'].includes(s.toLowerCase())
const reqLabel=(s:string)=>safeLabel(s)&&!s.includes(':')
const contains=(values:readonly string[],s:string)=>values.includes(s)
export const c4HasTech=(type:string)=>/^(Container|Component)/.test(type)
export function c4Types(header:string):string[]{
  return C4_TYPES.filter(t=>header==='C4Context'?!c4HasTech(t):header==='C4Container'?!t.startsWith('Component'):true)
}
export function readSystem<K extends SystemKind>(source:string,kind:K):Result<K>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()),header=lines[first]?.trim()??''
  if(kind==='requirement'?header!=='requirementDiagram':!/^C4(?:Context|Container|Component)$/.test(header))return fail(1,'Unsupported system header.')
  const ir:SystemIR<K>={kind,header,title:'',nodes:[],links:[]},ids=new Set<string>(),reqIds=new Set<string>()
  let current:{type:string;id:string;fields:Map<string,string>}|undefined
  for(let i=first+1;i<lines.length;i++){
    const s=lines[i].trim();if(!s)continue
    if(ir.nodes.length+ir.links.length>=500)return fail(i+1,'Statement limit exceeded.')
    let m:RegExpExecArray|null
    if(kind==='requirement'){
      if(current){
        if(s==='}'){
          const {type,id:key,fields}=current
          const names=type==='element'?['type','docref']:['id','text','risk','verifymethod']
          const values=names.map(n=>fields.get(n)??'')
          if(type==='element'?!values[0]:values.some(v=>!v)||reqIds.has(values[0])||!contains(RISKS,values[2])||!contains(METHODS,values[3]))return fail(i+1,'Missing, duplicate or invalid requirement fields.')
          if(type!=='element')reqIds.add(values[0])
          ir.nodes.push({type,id:key,fields:values});ids.add(key);current=undefined;continue
        }
        m=/^(id|text|risk|verifymethod|type|docref|docRef)\s*:\s*(?:"([^"]+)"|([^"]+))$/.exec(s)
        const name=m?.[1].toLowerCase()??'',value=(m?.[2]??m?.[3]??'').trim()
        if(!m||!reqLabel(value)||current.fields.has(name)||!(current.type==='element'?['type','docref']:['id','text','risk','verifymethod']).includes(name))return fail(i+1,'Unsupported or duplicate field.')
        if(['risk','verifymethod'].includes(name)&&m[2]!==undefined)return fail(i+1,'Use plain enumerated risk and verification values.')
        current.fields.set(name,value);continue
      }
      m=/^([A-Za-z]+) ([A-Za-z][A-Za-z0-9_]*)\s*\{$/.exec(s)
      if(m&&contains(REQUIREMENT_TYPES,m[1])&&id(m[2])&&!ids.has(m[2])&&!ir.links.length){
        current={type:m[1],id:m[2],fields:new Map()};continue
      }
      m=/^([A-Za-z][A-Za-z0-9_]*) - ([a-z]+) -> ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(m&&contains(REQUIREMENT_LINKS,m[2])&&ids.has(m[1])&&ids.has(m[3])&&m[1]!==m[3]){
        ir.links.push({type:m[2],from:m[1],to:m[3],fields:[]});continue
      }
    }else{
      if(!ir.nodes.length&&!ir.title&&(m=/^title (.+)$/.exec(s))&&safeLabel(m[1])){ir.title=m[1];continue}
      m=/^([A-Za-z_]+)\(([A-Za-z][A-Za-z0-9_]*),\s*"([^"]+)"(?:,\s*"([^"]+)")?(?:,\s*"([^"]+)")?\)$/.exec(s)
      if(m&&c4Types(header).includes(m[1])&&id(m[2])&&!ids.has(m[2])&&!ir.links.length&&safeLabel(m[3])){
        const type=m[1],tech=c4HasTech(type)?m[4]??'':'',desc=c4HasTech(type)?m[5]??'':m[4]??''
        if(!c4HasTech(type)&&m[5]!==undefined||c4HasTech(type)&&!tech||tech&&!safeLabel(tech)||desc&&!safeLabel(desc))return fail(i+1,'Unsupported C4 element fields.')
        ids.add(m[2]);ir.nodes.push({type,id:m[2],fields:[m[3],tech,desc]});continue
      }
      m=/^([A-Za-z_]+)\(([A-Za-z][A-Za-z0-9_]*),\s*([A-Za-z][A-Za-z0-9_]*),\s*"([^"]+)"(?:,\s*"([^"]+)")?\)$/.exec(s)
      if(m&&contains(C4_LINKS,m[1])&&ids.has(m[2])&&ids.has(m[3])&&m[2]!==m[3]&&safeLabel(m[4])&&(!m[5]||safeLabel(m[5]))){
        ir.links.push({type:m[1],from:m[2],to:m[3],fields:[m[4],m[5]??'']});continue
      }
    }
    return fail(i+1,'Unsupported statement or unresolved relationship.')
  }
  if(current||!ir.nodes.length)return fail(1,'Closed explicit nonempty declarations required.')
  return {ok:true,ir}
}
export function writeSystem(ir:SystemIR):string{
  const lines=[ir.header]
  if(ir.title)lines.push('  title '+ir.title)
  for(const node of ir.nodes){
    const [a,b,c,d]=node.fields
    if(ir.kind==='requirement'){
      lines.push('  '+node.type+' '+node.id+' {')
      if(node.type==='element'){lines.push('    type: "'+a+'"');if(b)lines.push('    docref: "'+b+'"')}
      else lines.push('    id: "'+a+'"','    text: "'+b+'"','    risk: '+c,'    verifymethod: '+d)
      lines.push('  }')
    }else lines.push('  '+node.type+'('+node.id+', "'+a+'"'+(b?', "'+b+'"':'')+(c?', "'+c+'"':'')+')')
  }
  for(const link of ir.links){
    if(ir.kind==='requirement')lines.push('  '+link.from+' - '+link.type+' -> '+link.to)
    else lines.push('  '+link.type+'('+link.from+', '+link.to+', "'+link.fields[0]+'"'+(link.fields[1]?', "'+link.fields[1]+'"':'')+')')
  }
  const source=lines.join('\n')+'\n',r=readSystem(source,ir.kind)
  if(!r.ok)throw Error(r.reason)
  if(JSON.stringify(r.ir)!==JSON.stringify(ir))throw Error('System diagram semantic round-trip failed.')
  return source
}
export function renameSystemNode(ir:SystemIR,index:number,node:SystemNode):void{
  const previous=ir.nodes[index].id;ir.nodes[index]=node
  for(const link of ir.links){if(link.from===previous)link.from=node.id;if(link.to===previous)link.to=node.id}
}
