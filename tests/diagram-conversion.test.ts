import {describe,it,expect} from 'vitest'
import {convertDiagram} from '../src/core/diagram-conversion'
import {readDiagram} from '../src/core/diagram-registry'
const mind='mindmap\n root((Root))\n   First idea\n   Node1[Explicit]\n     Child\n'
const flow='flowchart LR\n A[Root] --> B(Left)\n A --> C((Right))\n'
describe('bounded diagram conversion',()=>{
  it('preserves mindmap labels, shape mapping, hierarchy and explicit safe IDs',()=>{
    const proposal=convertDiagram(mind,'flowchart'),r=readDiagram(proposal.source)
    if(!r.ok||r.kind!=='flowchart')throw Error('invalid conversion')
    expect(r.ir.nodes.map(n=>n.label)).toEqual(['Root','First idea','Explicit','Child'])
    expect(r.ir.nodes[2].id).toBe('Node1')
    expect(r.ir.edges).toHaveLength(3)
    expect(proposal.idChanges).toEqual([{from:'First idea',to:'Node2'}])
    expect(proposal.losses.length).toBeGreaterThan(1)
  })
  it('converts only a rooted tree and preserves child order and IDs',()=>{
    const proposal=convertDiagram(flow,'mindmap'),r=readDiagram(proposal.source)
    if(!r.ok||r.kind!=='mindmap')throw Error('invalid conversion')
    expect(r.ir.tree.children.map(n=>[n.id,n.shape])).toEqual([['B','round'],['C','circle']])
    expect(proposal.losses.join(' ')).toContain('LR')
  })
  it('refuses cycles, multiple parents, disconnected roots and non-tree graphs',()=>{
    for(const source of ['flowchart TD\n A-->B\n B-->A','flowchart TD\n A-->C\n B-->C','flowchart TD\n A-->B\n C','flowchart TD\n A-->B\n B-->C\n C-->B'])expect(()=>convertDiagram(source,'mindmap')).toThrow()
  })
  it('refuses unsupported shapes, edge semantics, comments and styles',()=>{
    for(const source of ['flowchart TD\n A{Decision} --> B','flowchart TD\n A -->|yes| B','flowchart TD\n A --- B','%% note\nflowchart TD\n A-->B','flowchart TD\n A-->B\n style A fill:#ff0000'])expect(()=>convertDiagram(source,'mindmap')).toThrow()
  })
  it('rejects unknown conversion and source-only syntax without producing a proposal',()=>{
    expect(()=>convertDiagram('sequenceDiagram\n A->>B: Hi','mindmap')).toThrow()
    expect(()=>convertDiagram(mind,'mindmap')).toThrow()
  })
})
