import {useState} from 'react'
import {REQUIREMENT_TYPES,REQUIREMENT_LINKS,RISKS,METHODS,C4_LINKS,c4Types,c4HasTech,renameSystemNode} from '../core/safe-system'
import type {SystemIR,SystemNode,SystemLink} from '../core/safe-system'
const val=(data:FormData,key:string)=>String(data.get(key)??'').trim()
function NodeForm({ir,node,busy,apply}:{ir:SystemIR;node?:SystemNode;busy:boolean;apply:(next:SystemNode)=>void}){
  const types=ir.kind==='requirement'?[...REQUIREMENT_TYPES]:c4Types(ir.header)
  const [type,setType]=useState(node?.type??types[0])
  const prefix=node?'':'New node '
  const requirement=ir.kind==='requirement',element=type==='element',tech=c4HasTech(type)
  const [a,b,c,d]=node?.fields??[]
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget),fields=requirement?(element?[val(data,'a'),val(data,'b')]:[val(data,'a'),val(data,'b'),val(data,'c'),val(data,'d')]):[val(data,'a'),tech?val(data,'b'):'',val(data,'c')];apply({type,id:val(data,'id'),fields})}}>
    <label>{prefix}type<select value={type} onChange={e=>setType(e.target.value)}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
    <label>{prefix}ID<input name="id" required maxLength={80} defaultValue={node?.id??''}/></label>
    <div className="mg-sequence-text" key={type}>
      <label>{prefix}{requirement?(element?'element type':'requirement ID'):'label'}<input name="a" required maxLength={160} defaultValue={type===node?.type?a??'':''}/></label>
      {requirement?<><label>{prefix}{element?'document reference':'text'}<input name="b" required={!element} maxLength={160} defaultValue={type===node?.type?b??'':''}/></label>
        {!element&&<><label>{prefix}risk<select name="c" defaultValue={c??'medium'}>{RISKS.map(x=><option key={x}>{x}</option>)}</select></label><label>{prefix}verification<select name="d" defaultValue={d??'test'}>{METHODS.map(x=><option key={x}>{x}</option>)}</select></label></>}
      </>:<>{tech&&<label>{prefix}technology<input name="b" required maxLength={160} defaultValue={b??''}/></label>}<label>{prefix}description<input name="c" maxLength={160} defaultValue={c??''}/></label></>}
    </div>
    <button disabled={busy}>{node?'Apply node':'Add node'}</button>
  </form>
}
function LinkForm({ir,link,busy,apply}:{ir:SystemIR;link?:SystemLink;busy:boolean;apply:(next:SystemLink)=>void}){
  const types=ir.kind==='requirement'?REQUIREMENT_LINKS:C4_LINKS,prefix=link?'':'New relationship '
  return <form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);apply({type:val(f,'type'),from:val(f,'from'),to:val(f,'to'),fields:ir.kind==='c4'?[val(f,'label'),val(f,'tech')]:[]})}}>
    <label>{prefix}type<select name="type" defaultValue={link?.type??types[0]}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
    <label>{prefix}from<select name="from" defaultValue={link?.from??ir.nodes[0]?.id}>{ir.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>
    <label>{prefix}to<select name="to" defaultValue={link?.to??ir.nodes[1]?.id}>{ir.nodes.map(n=><option key={n.id}>{n.id}</option>)}</select></label>
    {ir.kind==='c4'&&<><label>{prefix}label<input name="label" required defaultValue={link?.fields[0]??''}/></label><label>{prefix}technology<input name="tech" defaultValue={link?.fields[1]??''}/></label></>}
    <button disabled={busy||ir.nodes.length<2}>{link?'Apply relationship':'Add relationship'}</button>
  </form>
}
export function SystemDiagramEditor({ir,busy,onChange}:{ir:SystemIR;busy:boolean;onChange:(next:SystemIR)=>Promise<boolean>}){
  const change=(fn:(draft:SystemIR)=>void)=>{if(busy)return;const draft=structuredClone(ir);fn(draft);void onChange(draft)}
  const name=ir.kind==='requirement'?'Requirement':'C4'
  return <section className="mg-sequence-editor" aria-label={name+' editor'}>
    <div className="mg-panel-heading"><strong>{name} nodes and relationships</strong><small>Explicit declarations and validated links. Advanced syntax stays in Source / Preview.</small></div>
    {ir.kind==='c4'&&<form className="mg-sequence-fields" key={ir.title} onSubmit={e=>{e.preventDefault();const title=val(new FormData(e.currentTarget),'title');change(d=>{d.title=title})}}><label>Title<input name="title" maxLength={160} defaultValue={ir.title}/></label><button disabled={busy}>Apply title</button></form>}
    {ir.nodes.map((node,i)=><div className="mg-sequence-item" key={node.id+JSON.stringify(node)}>
      <div className="mg-sequence-item-head"><strong>{node.type+' · '+node.id}</strong><div className="mg-actions"><button disabled={busy||i===0} onClick={()=>change(d=>{[d.nodes[i-1],d.nodes[i]]=[d.nodes[i],d.nodes[i-1]]})}>Up</button><button disabled={busy||i===ir.nodes.length-1} onClick={()=>change(d=>{[d.nodes[i+1],d.nodes[i]]=[d.nodes[i],d.nodes[i+1]]})}>Down</button><button disabled={busy||ir.nodes.length===1||ir.links.some(l=>l.from===node.id||l.to===node.id)} onClick={()=>change(d=>{d.nodes.splice(i,1)})}>Remove node</button></div></div>
      <NodeForm ir={ir} node={node} busy={busy} apply={next=>change(d=>renameSystemNode(d,i,next))}/>
    </div>)}
    <details><summary>Add node</summary><NodeForm ir={ir} busy={busy} apply={node=>change(d=>{d.nodes.push(node)})}/></details>
    {ir.links.map((link,i)=><div className="mg-sequence-item" key={i+JSON.stringify(link)}><strong>{link.from+' → '+link.to}</strong><LinkForm ir={ir} link={link} busy={busy} apply={next=>change(d=>{d.links[i]=next})}/><button disabled={busy} onClick={()=>change(d=>{d.links.splice(i,1)})}>Remove relationship</button></div>)}
    <details><summary>Add relationship</summary><LinkForm ir={ir} busy={busy} apply={link=>change(d=>{d.links.push(link)})}/></details>
  </section>
}
