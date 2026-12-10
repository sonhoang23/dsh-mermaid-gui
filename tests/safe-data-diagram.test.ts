import {describe,it,expect} from 'vitest'
import {readDataDiagram,writeDataDiagram,moveTreemapSubtree,removeTreemapSubtree,treemapSibling} from '../src/core/safe-data-diagram'
import type {DataKind} from '../src/core/safe-data-diagram'
const fixtures:Record<DataKind,string>={
  "gitgraph": "gitGraph\n  commit id: \"Initial\"\n  branch feature\n  commit id: \"Feature\"\n  checkout main\n  merge feature\n",
  "packet": "packet-beta\n  0-7: \"Header\"\n  8-15: \"Payload\"\n",
  "treemap": "treemap-beta\n\"Project\"\n  \"Design\": 20\n  \"Build\": 50\n"
}
describe('strict Git graph, packet and treemap adapters',()=>{
  for(const [kind,source] of Object.entries(fixtures) as [DataKind,string][]){
    it('round trips '+kind,()=>{
      const r=readDataDiagram(source,kind);if(!r.ok)throw Error(r.reason)
      expect(readDataDiagram(writeDataDiagram(r.ir),kind)).toEqual(r)
      expect(readDataDiagram(source+' %% comment\n',kind).ok).toBe(false)
    })
  }
  it('rejects missing branches, duplicate IDs and invalid merges',()=>{
    for(const s of [fixtures.gitgraph.replace('checkout main','checkout missing'),fixtures.gitgraph.replace('Feature','Initial'),fixtures.gitgraph.replace('merge feature','merge main'),fixtures.gitgraph+' cherry-pick id: "Initial"\n'])expect(readDataDiagram(s,'gitgraph').ok).toBe(false)
  })
  it('supports commit type and tag without dropping attributes',()=>{
    const s=fixtures.gitgraph.replace('id: "Initial"','id: "Initial" type: HIGHLIGHT tag: "v1"')
    const r=readDataDiagram(s,'gitgraph');if(!r.ok)throw Error(r.reason)
    expect(writeDataDiagram(r.ir)).toContain('type: HIGHLIGHT tag: "v1"')
  })
  it('requires contiguous bounded packet ranges',()=>{
    for(const s of [fixtures.packet.replace('8-15','7-15'),fixtures.packet.replace('8-15','9-15'),fixtures.packet.replace('8-15','8-99999'),fixtures.packet+' +8: "Data"\n'])expect(readDataDiagram(s,'packet').ok).toBe(false)
    const r=readDataDiagram(fixtures.packet+' 16: "Flag"\n','packet');if(!r.ok)throw Error(r.reason)
    expect(writeDataDiagram(r.ir)).toContain('16: "Flag"')
  })
  it('rejects empty sections, leaf children and invalid values',()=>{
    for(const s of [fixtures.treemap+'  "Empty"\n',fixtures.treemap+'    "Child": 1\n',fixtures.treemap.replace('20','0'),fixtures.treemap.replace('"Build"','"Design"'),fixtures.treemap+'  "Extra": 1:::class\n'])expect(readDataDiagram(s,'treemap').ok).toBe(false)
  })
  it('preserves nested section and sibling order',()=>{
    const s='treemap-beta\n"Top"\n  "Nested"\n    "Leaf": 5\n  "Peer": 8\n'
    const r=readDataDiagram(s,'treemap');if(!r.ok)throw Error(r.reason)
    expect(writeDataDiagram(r.ir)).toBe(s)
  })
  it('rejects row mutation that would orphan a branch or gap packet data',()=>{
    const g=readDataDiagram(fixtures.gitgraph,'gitgraph'),p=readDataDiagram(fixtures.packet,'packet')
    if(!g.ok||!p.ok)throw Error('fixture')
    g.ir.dataRows.splice(1,1);p.ir.dataRows.splice(0,1)
    expect(()=>writeDataDiagram(g.ir)).toThrow();expect(()=>writeDataDiagram(p.ir)).toThrow()
  })
})

describe('Treemap atomic subtree operations',()=>{
  const source='treemap-beta\n"Top"\n  "First"\n    "A": 3\n  "Second"\n    "B": 4\n  "Peer": 5\n'
  it('moves complete sibling sections without changing parentage',()=>{
    const r=readDataDiagram(source,'treemap');if(!r.ok)throw Error(r.reason)
    expect(moveTreemapSubtree(r.ir,1,1)).toBe(true)
    expect(writeDataDiagram(r.ir)).toBe('treemap-beta\n"Top"\n  "Second"\n    "B": 4\n  "First"\n    "A": 3\n  "Peer": 5\n')
  })
  it('does not cross parent boundaries',()=>{
    const r=readDataDiagram(source,'treemap');if(!r.ok)throw Error(r.reason)
    expect(treemapSibling(r.ir.dataRows,2,1)).toBe(-1)
    expect(moveTreemapSubtree(r.ir,2,-1)).toBe(false)
    expect(writeDataDiagram(r.ir)).toBe(source)
  })
  it('deletes a complete subtree, not its descendants alone',()=>{
    const r=readDataDiagram(source,'treemap');if(!r.ok)throw Error(r.reason)
    removeTreemapSubtree(r.ir,1)
    expect(writeDataDiagram(r.ir)).toBe('treemap-beta\n"Top"\n  "Second"\n    "B": 4\n  "Peer": 5\n')
  })
})
