import { describe,expect,it } from 'vitest'
import { emptyLayout,emptyLayoutHistory,recordLayout,stepLayout,placeNode } from '../src/core/layout-memory'
import { exportLayout,importLayout,restoreEmbeddedLayout,writeEmbeddedLayout } from '../src/core/layout-codec'
const source='flowchart TD\n A[Start] --> B[End]\n'
const initial={direction:'TD' as const,positions:{}}
const moved=placeNode(initial,'TD',{id:'A',x:12,y:34})
describe('explicit layout persistence',()=>{
  it('round-trips coordinates without embedding source or paths',()=>{
    const text=exportLayout(source,'TD',['A','B'],moved)
    expect(importLayout(text,source,'TD',['A','B'])).toEqual(moved)
    expect(text).not.toContain('Start')
    expect(text).not.toContain('workspace')
  })
  it('rejects stale source, different direction, or unknown IDs',()=>{
    const text=exportLayout(source,'TD',['A','B'],moved)
    expect(()=>importLayout(text,source+' ','TD',['A','B'])).toThrow()
    expect(()=>importLayout(text,source,'LR',['A','B'])).toThrow()
    expect(()=>importLayout(text,source,'TD',['B'])).toThrow()
  })
  it('rejects invalid schema, prototype keys, bounds and non-finite values',()=>{
    const text=exportLayout(source,'TD',['A','B'],moved),file=JSON.parse(text)
    expect(()=>importLayout(JSON.stringify({...file,version:2}),source,'TD',['A'])).toThrow()
    expect(()=>importLayout(JSON.stringify({...file,positions:{A:{x:1000001,y:0}}}),source,'TD',['A'])).toThrow()
    expect(()=>importLayout(JSON.stringify({...file,positions:{A:{x:null,y:0}}}),source,'TD',['A'])).toThrow()
    const bad=text.replace('"A":','"__proto__":')
    expect(()=>importLayout(bad,source,'TD',['__proto__'])).toThrow()
    expect(()=>importLayout(' '.repeat(100001),source,'TD',['A'])).toThrow()
  })
})
describe('independent layout history',()=>{
  it('undoes and redoes a layout change without mutating old memory',()=>{
    const history=recordLayout(emptyLayoutHistory(),initial,moved)
    const undo=stepLayout(history,moved,'undo')!
    expect(undo.memory).toEqual(initial)
    const redo=stepLayout(undo.history,undo.memory,'redo')!
    expect(redo.memory).toEqual(moved)
    expect(initial.positions).toEqual({})
  })
  it('ignores identical snapshots, caps history and clears redo on a new change',()=>{
    const h=emptyLayoutHistory()
    expect(recordLayout(h,initial,initial)).toBe(h)
    let hist=h,previous=emptyLayout()
    for(let i=0;i<60;i++){const next=placeNode(initial,'TD',{id:'A',x:i,y:0});hist=recordLayout(hist,previous,next);previous=next}
    expect(hist.past).toHaveLength(50)
    const undone=stepLayout(hist,previous,'undo')!
    expect(recordLayout(undone.history,undone.memory,moved).future).toEqual([])
  })
})

describe('workspace embedded layout',()=>{
  it('adds an inert comment, restores positions, and updates without duplicating metadata',()=>{
    const text=writeEmbeddedLayout(source,moved)
    expect(text.startsWith(source)).toBe(true)
    expect(text).toMatch(/\n%% dsh-mermaid-layout-v1 [0-9a-f]+\n$/)
    expect(restoreEmbeddedLayout(text)).toEqual(moved)
    const next=writeEmbeddedLayout(text,placeNode(moved,'TD',{id:'B',x:-20,y:80}))
    expect(next.match(/%% dsh-mermaid-layout-v1/g)).toHaveLength(1)
    expect(restoreEmbeddedLayout(next).positions.B).toEqual({x:-20,y:80})
    expect(writeEmbeddedLayout(next,initial)).toBe(source)
  })
  it('preserves ordinary comments and CRLF, and tolerates label changes',()=>{
    const original=source.replace(/\n/g,'\r\n')+'%% keep me\r\n'
    const text=writeEmbeddedLayout(original,moved)
    expect(text.startsWith(original)).toBe(true)
    expect(restoreEmbeddedLayout(text.replace('Start','Renamed'))).toEqual(moved)
    expect(writeEmbeddedLayout(text,initial)).toBe(original)
  })
  it('ignores removed IDs and incompatible directions without trusting malformed metadata',()=>{
    const text=writeEmbeddedLayout(source,moved)
    expect(restoreEmbeddedLayout(text.replace('A[Start] --> B[End]','B[End]')).positions).toEqual({})
    expect(restoreEmbeddedLayout(text.replace('flowchart TD','flowchart LR'))).toEqual(emptyLayout())
    const bad=source+'%% dsh-mermaid-layout-v1 00\n'
    expect(restoreEmbeddedLayout(bad)).toEqual(emptyLayout())
    expect(()=>writeEmbeddedLayout(bad,moved)).toThrow()
    expect(()=>writeEmbeddedLayout(text+text.split('\n').at(-2)+'\n',moved)).toThrow()
  })
})
