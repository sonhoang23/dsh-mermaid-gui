import { describe,expect,it } from 'vitest'
import { copyFragment,pasteFragment,deleteNodes,arrangeNodes } from '../src/core/graph-actions'
import { readEditableFlow,writeEditableFlow } from '../src/core/safe-flowchart'
import { emptyIR } from '../src/core/ir-types'
const flow=readEditableFlow('flowchart TD\n A[Start] -->|yes| B{Decision}\n B -.-> C[End]\n B --> A\n style A fill:#abcdef\n')
if(!flow.ok)throw Error(flow.reason)
const ir=flow.ir
describe('atomic group graph actions',()=>{
  it('copies only internal edges and remaps IDs without changing the original',()=>{
    const original=structuredClone(ir)
    const fragment=copyFragment(ir,['A','B'])
    expect(fragment.nodes.map(n=>n.id)).toEqual(['A','B'])
    expect(fragment.edges.map(e=>[e.source,e.target])).toEqual([['A','B'],['B','A']])
    const result=pasteFragment(ir,fragment)!
    expect(result.ids).toEqual(['N1','N2'])
    expect(result.ir.edges.slice(-2).map(e=>[e.source,e.target,e.label])).toEqual([['N1','N2','yes'],['N2','N1',undefined]])
    expect(result.ir.nodes.find(n=>n.id==='N1')?.color).toBe('#abcdef')
    expect(readEditableFlow(writeEditableFlow(result.ir)).ok).toBe(true)
    expect(ir).toEqual(original)
  })
  it('deletes selected nodes and all incident edges in one candidate',()=>{
    const next=deleteNodes(ir,['A','C'])
    expect(next.nodes.map(n=>n.id)).toEqual(['B'])
    expect(next.edges).toEqual([])
    expect(ir.nodes).toHaveLength(3)
    expect(readEditableFlow(writeEditableFlow(next)).ok).toBe(true)
  })
  it('rejects empty or over-limit fragments and unmapped edges',()=>{
    expect(pasteFragment(ir,{nodes:[],edges:[]})).toBeNull()
    const big=emptyIR()
    big.nodes=Array.from({length:500},(_,i)=>({id:'N'+i,label:'Node',shape:'rect'}))
    expect(pasteFragment(big,copyFragment(ir,['A']))).toBeNull()
    expect(pasteFragment(ir,{nodes:[ir.nodes[0]],edges:[ir.edges[0]]})).toBeNull()
  })
  it('aligns and distributes session coordinates only',()=>{
    const nodes=[{id:'A',position:{x:30,y:5}},{id:'B',position:{x:0,y:12}},{id:'C',position:{x:90,y:40}},{id:'D',position:{x:8,y:9}}]
    expect(arrangeNodes(nodes,['A','B','C'],'distribute-x')).toEqual({B:{x:0,y:12},A:{x:45,y:5},C:{x:90,y:40}})
    expect(arrangeNodes(nodes,['A','B'],'align-y')).toEqual({A:{x:30,y:5},B:{x:0,y:5}})
    expect(arrangeNodes(nodes,['A'],'align-x')).toBeNull()
    expect(nodes[0].position.x).toBe(30)
  })
})
