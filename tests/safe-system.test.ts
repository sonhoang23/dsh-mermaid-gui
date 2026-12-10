import {describe,it,expect} from 'vitest'
import {readSystem,writeSystem,renameSystemNode} from '../src/core/safe-system'
const requirement="requirementDiagram\n  requirement access {\n    id: 1\n    text: Users authenticate\n    risk: medium\n    verifymethod: test\n  }\n  element service {\n    type: service\n  }\n  service - satisfies -> access\n",c4="C4Context\n  title Service context\n  Person(user, \"User\")\n  System(app, \"Application\", \"Handles requests\")\n  Rel(user, app, \"Uses\")\n"
describe('strict requirement and C4 adapters',()=>{
  it('round trips requirement and element fields and relationships',()=>{
    const r=readSystem(requirement,'requirement');if(!r.ok)throw Error(r.reason)
    expect(readSystem(writeSystem(r.ir),'requirement')).toEqual(r)
    renameSystemNode(r.ir,0,{...r.ir.nodes[0],id:'login'})
    expect(writeSystem(r.ir)).toContain('service - satisfies -> login')
  })
  it('rejects missing fields, duplicate values and invalid references',()=>{
    for(const s of [requirement.replace('risk: medium','risk: none'),requirement.replace('id: 1','text: Duplicate'),requirement.replace('-> access','-> absent'),requirement+' %% comment\n'])expect(readSystem(s,'requirement').ok).toBe(false)
  })
  it('round trips C4 elements, descriptions and links',()=>{
    const r=readSystem(c4,'c4');if(!r.ok)throw Error(r.reason)
    expect(readSystem(writeSystem(r.ir),'c4')).toEqual(r)
    renameSystemNode(r.ir,0,{...r.ir.nodes[0],id:'customer'})
    expect(writeSystem(r.ir)).toContain('Rel(customer, app')
  })
  it('preserves technology and description positions for containers',()=>{
    const s='C4Container\n Container(api, "API", "TypeScript", "Handles requests")\n'
    const r=readSystem(s,'c4');if(!r.ok)throw Error(r.reason)
    expect(r.ir.nodes[0].fields).toEqual(['API','TypeScript','Handles requests'])
    expect(readSystem(writeSystem(r.ir),'c4')).toEqual(r)
  })
  it('rejects boundary, style, unknown or lossy syntax',()=>{
    for(const s of [c4+' Boundary(b, "Group") {\n }\n',c4+' UpdateElementStyle(app, $bgColor="red")\n',c4.replace('Rel(user, app','Rel(user, missing'),c4.replace('Person(user, "User")','Person(user, "User", "Description", "Sprite")')])expect(readSystem(s,'c4').ok).toBe(false)
  })
  it('refuses dangling or duplicate node mutations',()=>{
    const r=readSystem(c4,'c4');if(!r.ok)throw Error(r.reason)
    r.ir.nodes.splice(0,1);expect(()=>writeSystem(r.ir)).toThrow()
  })
})
