import {describe,expect,it} from 'vitest'
import {readMindmap,writeMindmap,moveMindmap,mindmapIds} from '../src/core/safe-mindmap'
function parse(s:string){const r=readMindmap(s);if(!r.ok)throw Error(r.reason);return r.ir}
describe('strict mindmap tree',()=>{
  it('round-trips shaped nodes, labels and sibling order',()=>{
    const ir=parse('mindmap\n root((Idea))\n   Context\n     a[Evidence]\n   b(Action)\n     c{{Plan}}\n')
    expect(mindmapIds(ir.tree)).toEqual(['root','Context','a','b','c'])
    expect(parse(writeMindmap(ir))).toEqual(ir)
  })
  it('moves whole subtrees and supports indent/outdent',()=>{
    const ir=parse('mindmap\n  root((Idea))\n    A\n      X\n    B\n    C')
    expect(moveMindmap(ir.tree,[1],'indent')).toBe(true)
    expect(ir.tree.children[0].children.map(n=>n.id)).toEqual(['X','B'])
    expect(moveMindmap(ir.tree,[0,1],'outdent')).toBe(true)
    expect(moveMindmap(ir.tree,[0],'down')).toBe(true)
    expect(ir.tree.children.map(n=>n.id)).toEqual(['B','A','C'])
    expect(parse(writeMindmap(ir))).toEqual(ir)
  })
  it.each(['mindmap\n A\n B','mindmap\n A\n   B\n  C','mindmap\n A\n\tB','mindmap\n A\n  A','mindmap\n root((Idea))\n  A:::class','mindmap\n root((Idea))\n  A\n  ::icon(fa fa-book)','mindmap\n root((Idea))\n  %% comment'])('rejects ambiguous or unsupported input %s',s=>expect(readMindmap(s).ok).toBe(false))
})
