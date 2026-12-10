import {useState} from 'react'
import {MINDMAP_SHAPES,mindmapIds,mindmapAt,moveMindmap} from '../core/safe-mindmap'
import type {MindmapIR,MindmapNode,MindmapShape} from '../core/safe-mindmap'
import {safeId,safeLabel} from '../core/safe-flowchart'
type Update=(fn:(root:MindmapNode)=>void)=>void
const val=(f:FormData,k:string)=>String(f.get(k)??'').trim()
function TreeNode({node,path,ids,busy,update,report,siblings}:{node:MindmapNode;path:number[];ids:string[];busy:boolean;update:Update;report:(s:string)=>void;siblings:number}){
  const [shape,setShape]=useState(node.shape)
  const [collapsed,setCollapsed]=useState(false),[adding,setAdding]=useState<'child'|'sibling'>()
  const i=path.at(-1)??0
  const move=(action:'up'|'down'|'indent'|'outdent')=>update(root=>{moveMindmap(root,path,action)})
  return <div className="mg-mindmap-node">
    <div className="mg-sequence-item-head"><strong>{node.label}</strong><div className="mg-actions">{node.children.length>0&&<button type="button" aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}>{collapsed?'Expand branch':'Collapse branch'}</button>}<button type="button" disabled={busy||path.length>=11||ids.length>=500} onClick={()=>setAdding('child')}>Named child</button>{path.length>0&&<button type="button" disabled={busy||ids.length>=500} onClick={()=>setAdding('sibling')}>Named sibling</button>}
      {path.length>0&&<><button type="button" disabled={busy||i===0} onClick={()=>move('up')}>Up</button><button type="button" disabled={busy||i===siblings-1} onClick={()=>move('down')}>Down</button><button type="button" disabled={busy||i===0} onClick={()=>move('indent')}>Indent</button><button type="button" disabled={busy||path.length<2} onClick={()=>move('outdent')}>Outdent</button><button type="button" disabled={busy} onClick={()=>{if(node.children.length&&!window.confirm('Remove this branch and all descendants?'))return;update(root=>{mindmapAt(root,path.slice(0,-1)).children.splice(i,1)})}}>Remove branch</button></>}
    </div></div>
    <form className="mg-sequence-fields" onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget),label=val(f,'label'),id=shape==='plain'?label:val(f,'id')
      if(!safeLabel(label)||shape!=='plain'&&!safeId(id)||id!==node.id&&ids.includes(id)){report('Use a unique ID and a plain-text label.');return}
      update(root=>Object.assign(mindmapAt(root,path),{id,label,shape}))
    }}>
      <label className="mg-sequence-text">Label<input name="label" defaultValue={node.label} maxLength={160} required/></label>
      <label>Shape<select value={shape} onChange={e=>setShape(e.target.value as MindmapShape)}>{MINDMAP_SHAPES.map(s=><option key={s}>{s}</option>)}</select></label>
      {shape!=='plain'&&<label>Node ID<input name="id" defaultValue={safeId(node.id)?node.id:''} required maxLength={80}/></label>}
      <button disabled={busy}>Apply node</button><button type="button" disabled={busy||path.length>=11||ids.length>=500} onClick={()=>update(root=>{let index=1,label='New idea '+index;while(ids.includes(label))label='New idea '+(++index);mindmapAt(root,path).children.push({id:label,label,shape:'plain',children:[]})})}>Add child</button>
    </form>
    {adding&&<form className="mg-sequence-fields" onSubmit={e=>{e.preventDefault();const label=val(new FormData(e.currentTarget),'name');if(!safeLabel(label)||ids.includes(label)||/[:/\\-]/.test(label)||['mindmap','end'].includes(label.toLowerCase())){report('Use a unique plain mindmap label.');return}update(root=>{const child:MindmapNode={id:label,label,shape:'plain',children:[]};if(adding==='child')mindmapAt(root,path).children.push(child);else mindmapAt(root,path.slice(0,-1)).children.splice(i+1,0,child)});setCollapsed(false);setAdding(undefined)}}><label>New idea label<input name="name" autoFocus required maxLength={160}/></label><button disabled={busy}>Add named idea</button><button type="button" onClick={()=>setAdding(undefined)}>Cancel</button></form>}
    {node.children.length>0&&<div className="mg-mindmap-children" hidden={collapsed}>{node.children.map((child,j)=><TreeNode key={child.id+':'+child.shape+':'+child.label} node={child} path={[...path,j]} ids={ids} busy={busy} update={update} report={report} siblings={node.children.length}/>)}</div>}
  </div>
}
export function MindmapEditor({ir,busy,onChange}:{ir:MindmapIR;busy:boolean;onChange:(next:MindmapIR)=>Promise<boolean>}){
  const [issue,setIssue]=useState('')
  return <section className="mg-sequence-editor" aria-label="Mindmap editor">
    <div className="mg-panel-heading"><strong>Mindmap tree</strong><small>Add children, reorder, indent or outdent branches. Preview renders the official Mermaid diagram.</small></div>
    <TreeNode key={ir.tree.id+':'+ir.tree.shape+':'+ir.tree.label} node={ir.tree} path={[]} ids={mindmapIds(ir.tree)} busy={busy} report={setIssue} siblings={1} update={fn=>{if(busy)return;setIssue('');const draft=structuredClone(ir);fn(draft.tree);void onChange(draft)}}/>
    {issue&&<small role="alert">{issue}</small>}
  </section>
}
