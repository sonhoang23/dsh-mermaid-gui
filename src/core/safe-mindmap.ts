import {safeId,safeLabel} from './safe-flowchart'
export const MINDMAP_SHAPES=['plain','square','round','circle','hexagon'] as const
export type MindmapShape=typeof MINDMAP_SHAPES[number]
export interface MindmapNode {id:string;label:string;shape:MindmapShape;children:MindmapNode[]}
export interface MindmapIR {kind:'mindmap';tree:MindmapNode}
export type MindmapResult={ok:true;ir:MindmapIR}|{ok:false;reason:string}
const delimiters=[['circle','((','))'],['hexagon','{{','}}'],['square','[',']'],['round','(',')']] as const
const fail=(line:number,message:string):MindmapResult=>({ok:false,reason:'Line '+line+': '+message+' Original source is preserved. Use Source / Preview.'})
export function mindmapToken(node:MindmapNode):string{
  if(node.shape==='plain')return node.label
  const d=delimiters.find(d=>d[0]===node.shape)
  if(!d)throw Error('Unsupported mindmap shape.')
  return node.id+d[1]+node.label+d[2]
}
function nodeToken(s:string):MindmapNode|null{
  for(const [shape,open,close] of delimiters){
    const i=s.indexOf(open)
    if(i<1||!s.endsWith(close))continue
    const id=s.slice(0,i),label=s.slice(i+open.length,-close.length)
    if(safeId(id)&&id.toLowerCase()!=='mindmap'&&safeLabel(label))return {id,label,shape,children:[]}
  }
  if(safeLabel(s)&&!['mindmap','end'].includes(s.toLowerCase())&&!s.includes(':')&&!s.includes('/')&&!s.includes('-'))return {id:s,label:s,shape:'plain',children:[]}
  return null
}
export function readMindmap(source:string):MindmapResult{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),header=lines.findIndex(l=>l.trim()!=='')
  if(lines[header]?.trim()!=='mindmap')return fail(1,'Expected mindmap header.')
  const stack:{indent:number;node:MindmapNode;childIndent?:number}[]=[],ids=new Set<string>()
  let tree:MindmapNode|undefined
  for(let i=header+1;i<lines.length;i++){
    const raw=lines[i];if(!raw.trim())continue
    if(/^\s*\t/.test(raw)||/\t/.test(raw))return fail(i+1,'Use spaces for indentation.')
    const indent=raw.length-raw.trimStart().length,node=nodeToken(raw.trim())
    if(!node||ids.has(node.id)||ids.size>=500)return fail(i+1,'Unsupported or duplicate mindmap node.')
    while(stack.length&&indent<=stack.at(-1)!.indent)stack.pop()
    if(!stack.length){
      if(tree)return fail(i+1,'Exactly one root is required.')
      tree=node
    }else{
      const parent=stack.at(-1)!
      if(parent.childIndent!==undefined&&parent.childIndent!==indent)return fail(i+1,'Sibling indentation must be consistent.')
      parent.childIndent=indent;parent.node.children.push(node)
    }
    if(stack.length>=12)return fail(i+1,'Mindmap nesting limit exceeded.')
    ids.add(node.id);stack.push({indent,node})
  }
  return tree?{ok:true,ir:{kind:'mindmap',tree}}:fail(1,'Mindmap root is required.')
}
export function writeMindmap(ir:MindmapIR):string{
  const lines=['mindmap'];let count=0
  function emit(n:MindmapNode,depth:number){
    if(depth>12||++count>500)throw Error('Mindmap size/depth limit exceeded.')
    lines.push('  '.repeat(depth)+mindmapToken(n));n.children.forEach(c=>emit(c,depth+1))
  }
  emit(ir.tree,1)
  const source=lines.join('\n')+'\n',check=readMindmap(source)
  const sig=(n:MindmapNode):unknown=>[n.id,n.label,n.shape,n.children.map(sig)]
  if(!check.ok||JSON.stringify(sig(ir.tree))!==JSON.stringify(sig(check.ir.tree)))throw Error(check.ok?'Mindmap semantic round-trip failed.':check.reason)
  return source
}
export function mindmapIds(n:MindmapNode):string[]{return [n.id,...n.children.flatMap(mindmapIds)]}
export function mindmapAt(root:MindmapNode,path:readonly number[]):MindmapNode{return path.reduce((n,i)=>n.children[i],root)}
export function moveMindmap(root:MindmapNode,path:readonly number[],action:'up'|'down'|'indent'|'outdent'):boolean{
  if(!path.length)return false
  const index=path.at(-1)!,parent=mindmapAt(root,path.slice(0,-1))
  if(action==='up'||action==='down'){
    const next=index+(action==='up'?-1:1)
    if(next<0||next>=parent.children.length)return false
    const [n]=parent.children.splice(index,1);parent.children.splice(next,0,n);return true
  }
  if(action==='indent'){
    if(index===0)return false
    const [n]=parent.children.splice(index,1);parent.children[index-1].children.push(n);return true
  }
  if(path.length<2)return false
  const grand=mindmapAt(root,path.slice(0,-2)),parentIndex=path.at(-2)!
  const [n]=parent.children.splice(index,1);grand.children.splice(parentIndex+1,0,n);return true
}
