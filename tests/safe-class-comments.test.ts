import { describe,expect,it } from 'vitest'
import { readEditableFlow,writeEditableFlow } from '../src/core/safe-flowchart'
import { copyFragment,pasteFragment,deleteNodes } from '../src/core/graph-actions'
function parse(source:string){const r=readEditableFlow(source);if(!r.ok)throw Error(r.reason);return r.ir}
describe('safe comments and classes',()=>{
  it('preserves exact standalone comment text and order across a graph edit',()=>{
    const ir=parse('%% introduction\nflowchart TD\n  %% first note\n A[Start] --> B[End]\n %% last note\n')
    ir.nodes[0].label='Beginning'
    const next=parse(writeEditableFlow(ir))
    expect(next.comments).toEqual({leading:['%% introduction'],body:['  %% first note',' %% last note']})
    expect(next.nodes[0].label).toBe('Beginning')
  })
  it('round-trips explicit class definitions and membership across groups',()=>{
    const ir=parse('flowchart TD\n subgraph G["Group"]\n A[Node]\n end\n B[Other]\n A --> B\n classDef accent fill:#ABCDEF,stroke:#112233\n class A,B accent\n')
    const next=parse(writeEditableFlow(ir))
    expect(next.classes).toEqual([{name:'accent',fill:'#abcdef',stroke:'#112233'}])
    expect(next.nodes.map(n=>n.className)).toEqual(['accent','accent'])
    expect(next.subgraphs).toEqual(ir.subgraphs)
    const duplicate=pasteFragment(ir,copyFragment(ir,['A']))!
    expect(parse(writeEditableFlow(duplicate.ir)).nodes.find(n=>n.id===duplicate.ids[0])?.className).toBe('accent')
    expect(parse(writeEditableFlow(deleteNodes(ir,['B']))).classes).toEqual(ir.classes)
  })
  it.each([
    'flowchart TD\n A[Node]\n classDef x fill:red',
    'flowchart TD\n A[Node]\n classDef x fill:#abcdef,stroke-width:2px',
    'flowchart TD\n A[Node]\n classDef x fill:url(https://example.com)',
    'flowchart TD\n A[Node]\n classDef default fill:#abcdef',
    'flowchart TD\n A[Node]\n class A missing',
    'flowchart TD\n A[Node]\n classDef x fill:#abcdef\n class B x',
    'flowchart TD\n A[Node]\n classDef x fill:#abcdef\n class A x\n class A x',
    'flowchart TD\n A[Node]\n style A fill:#abcdef\n classDef x fill:#abcdef\n class A x',
    'flowchart TD\n A[Node]\n classDef x fill:#abcdef\n B[Other]',
    'flowchart TD\n A[Node]:::x',
    'flowchart TD\n %%{init: {}}%%\n A[Node]',
    'flowchart TD\n A[Node] %% inline',
    'flowchart TD\n subgraph G["Group"]\n A[Node]\n classDef x fill:#abcdef\n end'
  ])('protects unsupported source: %s',source=>expect(readEditableFlow(source).ok).toBe(false))
  it('refuses invalid metadata instead of silently dropping it',()=>{
    const ir=parse('flowchart TD\n A[Node]\n classDef x fill:#abcdef\n class A x')
    ir.classes=[]
    expect(()=>writeEditableFlow(ir)).toThrow()
  })
})
