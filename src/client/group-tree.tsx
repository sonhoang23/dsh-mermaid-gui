import type {MermaidIR} from '../core/ir-types'
import {descendantNodeIds} from '../core/subgraph-actions'
export function GroupTree({ir,active,collapsed,onGroup,onNode,onToggle}:{ir:MermaidIR;active:string;collapsed:ReadonlySet<string>;onGroup:(id:string)=>void;onNode:(id:string)=>void;onToggle:(id:string)=>void}){
  const branch=(parent?:string)=> <ul>{ir.subgraphs.filter(g=>(g.parent??undefined)===parent).map(g=><li key={g.id}><div className="mg-group-tree-row"><button type="button" aria-label={(collapsed.has(g.id)?'Expand ':'Collapse ')+g.label} aria-expanded={!collapsed.has(g.id)} onClick={()=>onToggle(g.id)}>{collapsed.has(g.id)?'▸':'▾'}</button><button type="button" aria-pressed={active===g.id} onClick={()=>onGroup(g.id)} title={g.label}>{g.label} <small>({descendantNodeIds(ir,g.id).length})</small></button></div>{!collapsed.has(g.id)&&branch(g.id)}</li>)}{ir.nodes.filter(n=>(n.subgraph??undefined)===parent).map(n=><li key={n.id}><button type="button" className="mg-group-tree-node" onClick={()=>onNode(n.id)} title={n.label}>· {n.label}</button></li>)}</ul>
  return <div className="mg-group-tree" aria-label="Group hierarchy">{branch()}</div>
}
