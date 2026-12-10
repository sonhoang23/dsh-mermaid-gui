import {safeId,safeLabel} from './safe-flowchart'
export type DataKind='gitgraph'|'packet'|'treemap'
export type DataRowType='commit'|'branch'|'checkout'|'merge'|'field'|'section'|'leaf'
export interface DataRow{type:DataRowType;cells:string[]}
export interface DataIR<K extends DataKind=DataKind>{kind:K;header:string;title:string;dataRows:DataRow[]}
type Result<K extends DataKind>={ok:true;ir:DataIR<K>}|{ok:false;reason:string}
const fail=(line:number,reason:string):{ok:false;reason:string}=>({ok:false,reason:'Line '+line+': '+reason+' Original source is preserved. Use Source / Preview.'})
const label=(s:string)=>safeLabel(s)
const branchId=(s:string)=>safeId(s)&&!['commit','branch','checkout','merge','gitgraph','switch','cherry_pick'].includes(s.toLowerCase())
const integer=(s:string)=>/^(?:0|[1-9]\d{0,4})$/.test(s)&&Number(s)<=16383
const positive=(s:string)=>/^(?:0|[1-9]\d{0,8})(?:\.\d{1,6})?$/.test(s)&&Number(s)>0
const headers:Record<DataKind,RegExp>={gitgraph:/^gitGraph(?: (?:LR|TB|BT))?:?$/,packet:/^packet(?:-beta)?$/,treemap:/^treemap(?:-beta)?$/}
export function readDataDiagram<K extends DataKind>(source:string,kind:K):Result<K>{
  if(source.length>100000)return fail(1,'Diagram exceeds 100 KB.')
  const lines=source.split(/\r?\n/),first=lines.findIndex(l=>l.trim()),header=lines[first]?.trim()??''
  if(!headers[kind].test(header))return fail(1,'Unsupported header.')
  const ir:DataIR<K>={kind,header,title:'',dataRows:[]}
  const branches=new Map<string,number>([['main',0]]),ids=new Set<string>();let current='main',serial=0,nextBit=0
  const stack:{indent:number;type:DataRowType;childIndent?:number;children:Set<string>;count:number}[]=[],roots=new Set<string>()
  let rootIndent:number|undefined,previousDepth=-1,leaves=0
  const push=(type:DataRowType,...cells:string[])=>ir.dataRows.push({type,cells})
  for(let i=first+1;i<lines.length;i++){
    const raw=lines[i],s=raw.trim();if(!s)continue
    if(ir.dataRows.length>=500)return fail(i+1,'Statement limit exceeded.')
    let m:RegExpExecArray|null
    if(kind==='gitgraph'){
      m=/^commit(?: id:\s*"([^"]+)")?(?: type:\s*(NORMAL|REVERSE|HIGHLIGHT))?(?: tag:\s*"([^"]+)")?$/.exec(s)
      if(m){
        const id=m[1]??'',type=m[2]??'',tag=m[3]??''
        if(id&&(!label(id)||ids.has(id))||tag&&!label(tag))return fail(i+1,'Invalid or duplicate commit ID or tag.')
        if(id)ids.add(id);branches.set(current,++serial);push('commit',id,type,tag);continue
      }
      m=/^(branch|checkout|merge) ([A-Za-z][A-Za-z0-9_]*)$/.exec(s)
      if(m&&branchId(m[2])){
        const action=m[1],name=m[2],head=branches.get(current)!
        if(action==='branch'&&head&&!branches.has(name)&&branches.size<32){branches.set(name,head);current=name;push('branch',name);continue}
        if(action==='checkout'&&branches.has(name)){current=name;push('checkout',name);continue}
        if(action==='merge'&&name!==current&&branches.has(name)&&head&&branches.get(name)!==head&&branches.get(name)){branches.set(current,++serial);push('merge',name);continue}
      }
    }else if(kind==='packet'){
      if(!ir.dataRows.length&&!ir.title&&(m=/^title (.+)$/.exec(s))&&label(m[1])){ir.title=m[1];continue}
      m=/^(\d+)(?:-(\d+))?\s*:\s*"([^"]+)"$/.exec(s)
      if(m&&integer(m[1])&&integer(m[2]??m[1])&&Number(m[1])===nextBit&&Number(m[2]??m[1])>=nextBit&&label(m[3])){
        const end=m[2]??m[1];push('field',m[1],end,m[3]);nextBit=Number(end)+1;continue
      }
    }else{
      m=/^"([^"]+)"(?:\s*:\s*(\S+))?$/.exec(s)
      if(m&&label(m[1])&&(!m[2]||positive(m[2]))&&!raw.includes('\t')){
        const indent=raw.length-raw.trimStart().length,type=m[2]?'leaf':'section'
        if(rootIndent===undefined)rootIndent=indent
        if(indent<rootIndent)return fail(i+1,'Inconsistent root indentation.')
        while(stack.length&&indent<=stack.at(-1)!.indent){const closed=stack.pop()!;if(closed.type==='section'&&!closed.count)return fail(i+1,'Empty section.')}
        const parent=stack.at(-1)
        if(parent&&(parent.type!=='section'||parent.childIndent!==undefined&&parent.childIndent!==indent)||!parent&&indent!==rootIndent||stack.length>=12)return fail(i+1,'Invalid hierarchy or indentation.')
        const siblings=parent?parent.children:roots
        if(siblings.has(m[1]))return fail(i+1,'Duplicate sibling label.')
        siblings.add(m[1])
        if(parent){parent.count++;parent.childIndent=indent}
        const depth=stack.length
        if(depth>previousDepth+1)return fail(i+1,'Skipped hierarchy level.')
        push(type,String(depth),m[1],m[2]??'');if(type==='leaf')leaves++
        stack.push({indent,type,children:new Set(),count:0});previousDepth=depth;continue
      }
    }
    return fail(i+1,'Unsupported statement or invalid ordered model.')
  }
  if(kind==='gitgraph'&&!serial||kind==='packet'&&!nextBit||kind==='treemap'&&(!leaves||stack.some(n=>n.type==='section'&&!n.count)))return fail(1,'Nonempty valid diagram required.')
  return {ok:true,ir}
}
function rowSource(row:DataRow):string{
  const [a,b,c]=row.cells
  switch(row.type){
    case 'commit':return '  commit'+(a?' id: "'+a+'"':'')+(b?' type: '+b:'')+(c?' tag: "'+c+'"':'')
    case 'branch':case 'checkout':case 'merge':return '  '+row.type+' '+a
    case 'field':return '  '+a+(a===b?'':'-'+b)+': "'+c+'"'
    case 'section':case 'leaf':
      if(!/^(?:[0-9]|1[01])$/.test(a))throw Error('Invalid tree depth.')
      return '  '.repeat(Number(a))+'"'+b+'"'+(row.type==='leaf'?': '+c:'')
  }
}
export function writeDataDiagram(ir:DataIR):string{
  const source=[ir.header,...(ir.title?['  title '+ir.title]:[]),...ir.dataRows.map(rowSource)].join('\n')+'\n'
  const result=readDataDiagram(source,ir.kind)
  if(!result.ok)throw Error(result.reason)
  if(JSON.stringify(result.ir)!==JSON.stringify(ir))throw Error('Data diagram semantic round-trip failed.')
  return source
}

/** The strict Treemap is a preorder stream. Move only whole sibling subtrees. */
export function treemapSubtreeEnd(rows:readonly DataRow[],index:number):number{
  if(index<0||index>=rows.length)throw Error('Unknown Treemap row.')
  const depth=Number(rows[index].cells[0]);let end=index+1
  while(end<rows.length&&Number(rows[end].cells[0])>depth)end++
  return end
}
export function treemapSibling(rows:readonly DataRow[],index:number,delta:-1|1):number{
  if(index<0||index>=rows.length)return -1
  const depth=Number(rows[index].cells[0])
  if(delta===1){const end=treemapSubtreeEnd(rows,index);return end<rows.length&&Number(rows[end].cells[0])===depth?end:-1}
  for(let i=index-1;i>=0;i--){
    const d=Number(rows[i].cells[0])
    if(d<depth)return -1
    if(d===depth)return i
  }
  return -1
}
export function moveTreemapSubtree(ir:DataIR<'treemap'>,index:number,delta:-1|1):boolean{
  const sibling=treemapSibling(ir.dataRows,index,delta)
  if(sibling<0)return false
  const start=Math.min(sibling,index),middle=Math.max(sibling,index),end=treemapSubtreeEnd(ir.dataRows,middle)
  ir.dataRows.splice(start,end-start,...ir.dataRows.slice(middle,end),...ir.dataRows.slice(start,middle))
  return true
}
export function removeTreemapSubtree(ir:DataIR<'treemap'>,index:number):void{
  ir.dataRows.splice(index,treemapSubtreeEnd(ir.dataRows,index)-index)
}
