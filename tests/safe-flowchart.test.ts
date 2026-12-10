import { describe, expect, it } from 'vitest'
import { EDITABLE_SHAPES, readEditableFlow, writeEditableFlow, nextNodeId, setEdgeKind } from '../src/core/safe-flowchart'
import { emptyIR } from '../src/core/ir-types'
import { emptyLayout, reconcilePositions } from '../src/core/layout-memory'
function parsed(source:string){
  const result=readEditableFlow(source)
  if(!result.ok)throw new Error(result.reason)
  return result.ir
}
describe('strict flowchart adapter',()=>{
  it('round-trips nodes, chains, compact syntax and Vietnamese',()=>{
    const ir=parsed('flowchart TD\n A[Khởi đầu]-->B{Hợp lệ?} --> C([Xong])\n')
    const next=parsed(writeEditableFlow(ir))
    expect(next.nodes).toEqual(ir.nodes)
    expect(next.edges).toEqual(ir.edges)
    expect(nextNodeId(ir)).toBe('N1')
  })
  it.each(EDITABLE_SHAPES)('round-trips shape %s',shape=>{
    const ir=emptyIR();ir.nodes.push({id:'N1',label:'Hello / world',shape})
    expect(parsed(writeEditableFlow(ir)).nodes).toEqual(ir.nodes)
  })
  it('keeps edge kinds, labels, duplicate links and styles',()=>{
    const ir=parsed('flowchart LR\n A["Start"] -->|Yes| B[Done]\n A -.->|Maybe| B\n B === A\n style A fill:#aabbcc,stroke:#112233\n')
    expect(parsed(writeEditableFlow(ir))).toEqual(ir)
    expect(ir.edges.map(x=>x.style)).toEqual(['solid','dotted','thick'])
    expect(ir.nodes[0].color).toBe('#aabbcc')
    setEdgeKind(ir.edges[0],'solid','none')
    expect(parsed(writeEditableFlow(ir)).edges[0].head).toBe('none')
  })
  it.each([
    'sequenceDiagram\n A->>B: Hello','flowchart TD; A --> B',
    'flowchart TD\n %%{init: {}}%%\n A --> B','flowchart TD\n subgraph S\n A --> B\n end',
    'flowchart TD\n A[Hello]:::important','flowchart TD\n A --> B\n style A fill:red',
    'flowchart TD\n A --> B\n click A "https://example.com"','flowchart TD\n A@{ shape: rect }',
    'flowchart TD\n A[First]\n A[Different]','flowchart TD\n A ----> B',
    'flowchart TD\n A --> B\n style A fill:#abcdef,stroke-width:2px',
    'flowchart TD\n A[Hello]\n style A fill:#abcdef\n style A fill:#123456',
    'flowchart TD\n A --> end','flowchart TD\n A --> B %% inline','flowchart TD\n constructor[Node]'
  ])('refuses unsupported syntax: %s',source=>expect(readEditableFlow(source).ok).toBe(false))
  it('rejects dangling edges and unsupported metadata rather than dropping them',()=>{
    const ir=parsed('flowchart TD\n A --> B')
    ir.nodes.pop()
    expect(()=>writeEditableFlow(ir)).toThrow()
    ir.rawLines.push('class A x')
    expect(()=>writeEditableFlow(ir)).toThrow()
  })
})
describe('layout memory',()=>{
  it('retains a dragged node across edits, ignores stale nodes and resets on direction change',()=>{
    const memory={direction:'TD' as const,positions:{A:{x:100,y:200},Gone:{x:1,y:2}}}
    const automatic={A:{x:0,y:0},B:{x:3,y:4}}
    expect(reconcilePositions(memory,'TD',automatic)).toEqual({A:{x:100,y:200},B:{x:3,y:4}})
    expect(reconcilePositions(memory,'LR',automatic)).toEqual(automatic)
    expect(reconcilePositions(emptyLayout(),'TD',automatic)).toEqual(automatic)
  })
})
