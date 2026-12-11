import { describe,expect,it } from 'vitest'
import { readEditableFlow,writeEditableFlow,nextNodeId } from '../src/core/safe-flowchart'
import { createSubgraph,dissolveSubgraph,moveNodesToGroup,groupPath,groupDropTarget,hiddenByGroups,reparentSubgraph } from '../src/core/subgraph-actions'
function parse(source:string){
  const result=readEditableFlow(source)
  if(!result.ok)throw Error(result.reason)
  return result.ir
}
const sample='flowchart LR\n R[Root]\n subgraph G["Outer"]\n A[Start]\n subgraph H["Inner"]\n direction TB\n B{Decision}\n end\n end\n R --> A\n A -->|yes| B\n style B fill:#aabbcc\n'
describe('strict grouped flowcharts',()=>{
  it('round-trips nested membership, direction, style and cross-group edges',()=>{
    const ir=parse(sample),next=parse(writeEditableFlow(ir))
    expect(next.subgraphs).toEqual(ir.subgraphs)
    expect(next.nodes).toEqual(ir.nodes)
    expect(next.edges).toEqual(ir.edges)
    expect(groupPath(next,'H')).toBe('Outer / Inner')
  })
  it.each([
    'flowchart TD\n subgraph G["Group"]\n A --> B\n end',
    'flowchart TD\n subgraph G["Group"]\n end',
    'flowchart TD\n subgraph G["Group"]\n A[Node]',
    'flowchart TD\n subgraph G["Group"]\n G[Collision]\n end',
    'flowchart TD\n subgraph G["Group"]\n A[Node]\n end\n A --> B',
    'flowchart TD\n subgraph G["Group"]\n A[Node]\n end\n G --> A',
    'flowchart TD\n subgraph G["Group"]\n A[Node]\n end\n style G fill:#abcdef',
    'flowchart TD\n subgraph G["Group"]\n A[Node]\n direction LR\n end'
  ])('refuses ambiguous or unsupported grouped syntax: %s',source=>expect(readEditableFlow(source).ok).toBe(false))
  it('moves nodes, creates nested groups and dissolves without dropping edges',()=>{
    const ir=parse(sample)
    const created=createSubgraph(ir,['R'],'New','G')!
    const next=parse(writeEditableFlow(created.ir))
    expect(next.nodes.find(n=>n.id==='R')?.subgraph).toBe(created.id)
    expect(next.edges).toEqual(ir.edges)
    expect(groupPath(next,created.id)).toBe('Outer / New')
    const moved=moveNodesToGroup(next,['A'],created.id)!
    expect(parse(writeEditableFlow(moved)).nodes.find(n=>n.id==='A')?.subgraph).toBe(created.id)
    const dissolved=parse(writeEditableFlow(dissolveSubgraph(next,'G')))
    expect(dissolved.subgraphs.find(g=>g.id==='H')?.parent).toBeUndefined()
    expect(dissolved.nodes.find(n=>n.id==='A')?.subgraph).toBeUndefined()
    expect(dissolved.edges).toEqual(ir.edges)
    expect(ir.nodes.find(n=>n.id==='R')?.subgraph).toBeUndefined()
  })
  it('adds direct members without creating a new subgraph and supports explicit root or child creation',()=>{const ir=parse('flowchart TD\n A[Zalo]\n B[Website]\n C[Email]\n');const group=createSubgraph(ir,['A','B'],'Livechat')!;const moved=moveNodesToGroup(group.ir,['C'],group.id)!;const flat=parse(writeEditableFlow(moved));expect(flat.subgraphs).toHaveLength(1);expect(flat.nodes.every(n=>n.subgraph===group.id)).toBe(true);const child=createSubgraph(flat,['C'],'Email channels',group.id)!;expect(parse(writeEditableFlow(child.ir)).subgraphs.find(g=>g.id===child.id)?.parent).toBe(group.id)})
  it('selects deepest frozen drop target, rejects cycles and hides descendant nodes without mutation',()=>{const ir=parse(sample),frames=[{id:'G',x:0,y:0,width:300,height:300},{id:'H',x:50,y:50,width:100,height:100}];expect(groupDropTarget(ir,frames,{x:70,y:70})).toBe('H');expect(groupDropTarget(ir,frames,{x:70,y:70},'G')).toBeUndefined();expect(groupDropTarget(ir,frames,{x:70,y:70},'H')).toBe('G');expect(hiddenByGroups(ir,new Set(['G'])).nodes).toEqual(new Set(['A','B']));expect(hiddenByGroups(ir,new Set(['G'])).groups).toEqual(new Set(['H']));expect(ir.nodes).toHaveLength(3)})
  it('rejects empty groups, cycles, invalid membership, and reserves group IDs',()=>{
    const ir=parse(sample)
    expect(()=>writeEditableFlow(moveNodesToGroup(ir,['B'])!)).toThrow()
    ir.subgraphs[0].parent='H'
    expect(()=>writeEditableFlow(ir)).toThrow()
    const flat=parse('flowchart TD\n subgraph N1["Group"]\n A[Node]\n end')
    expect(nextNodeId(flat)).toBe('N2')
    flat.nodes[0].subgraph='missing'
    expect(()=>writeEditableFlow(flat)).toThrow()
  })
})
