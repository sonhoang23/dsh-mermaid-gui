import { describe,expect,it } from 'vitest'
import { readEditableFlow,writeEditableFlow } from '../src/core/safe-flowchart'
import { groupFrames,translateMembers } from '../src/core/group-frames'
import { descendantNodeIds,reparentSubgraph } from '../src/core/subgraph-actions'
const parsed=readEditableFlow('flowchart TD\n subgraph G["Outer"]\n A[One]\n subgraph H["Inner"]\n B[Two]\n end\n end\n C[Three]\n B --> C\n')
if(!parsed.ok)throw Error(parsed.reason)
const ir=parsed.ir
const nodes=[{id:'A',position:{x:0,y:0}},{id:'B',position:{x:250,y:100}},{id:'C',position:{x:700,y:0}}]
describe('group frame geometry',()=>{
  it('encloses nested frames and excludes unrelated nodes',()=>{
    const frames=groupFrames(ir,nodes),g=frames.find(x=>x.id==='G')!,h=frames.find(x=>x.id==='H')!
    expect(g.x).toBeLessThan(h.x);expect(g.y).toBeLessThan(h.y)
    expect(g.x+g.width).toBeGreaterThan(h.x+h.width)
    expect(g.x+g.width).toBeLessThan(700)
    expect(frames.map(f=>f.id)).toEqual(['G','H'])
  })
  it('translates descendants without changing membership or original positions',()=>{
    expect(descendantNodeIds(ir,'G')).toEqual(['A','B'])
    expect(translateMembers(ir,nodes,'G',18,-18)).toEqual({A:{x:18,y:-18},B:{x:268,y:82}})
    expect(translateMembers(ir,nodes,'H',18,0)).toEqual({B:{x:268,y:100}})
    expect(nodes[0].position.x).toBe(0)
  })
  it('prevents cycles and preserves cross-group connections during reparenting',()=>{
    expect(reparentSubgraph(ir,'G','H')).toBeNull()
    expect(reparentSubgraph(ir,'H','H')).toBeNull()
    const next=reparentSubgraph(ir,'H')!
    expect(next.subgraphs.find(g=>g.id==='H')?.parent).toBeUndefined()
    expect(next.edges).toEqual(ir.edges)
    expect(readEditableFlow(writeEditableFlow(next)).ok).toBe(true)
  })
})
