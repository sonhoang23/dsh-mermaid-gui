import {describe,it,expect} from 'vitest'
import {readEditableFlow,writeEditableFlow} from '../src/core/safe-flowchart'
import {quickAdd,quickConnect,changeEndpoints} from '../src/core/quick-graph'
const parsed=readEditableFlow('flowchart TD\n A[Start] -->|yes| B[End]\n')
if(!parsed.ok)throw Error(parsed.reason)
const ir=parsed.ir
describe('quick graph actions',()=>{
 it('adds connected and preceding nodes atomically',()=>{const n=quickAdd(ir,'next',{kind:'node',id:'A'},'rect','Next');expect(writeEditableFlow(n.ir)).toContain('A --> '+n.id);const p=quickAdd(ir,'previous',{kind:'node',id:'B'},'rect','Before');expect(writeEditableFlow(p.ir)).toContain(p.id+' --> B');expect(ir.nodes).toHaveLength(2)})
 it('inserts while retaining the original edge label and style',()=>{const n=quickAdd(ir,'insert',{kind:'edge',id:ir.edges[0].id},'rect','Middle');expect(n.ir.edges[0]).toMatchObject({source:'A',target:n.id,label:'yes',style:ir.edges[0].style});expect(n.ir.edges[1]).toMatchObject({source:n.id,target:'B'});expect(()=>writeEditableFlow(n.ir)).not.toThrow()})
 it('rejects duplicate and self connections',()=>{expect(()=>quickConnect(ir,'A','B')).toThrow();expect(()=>quickConnect(ir,'A','A')).toThrow();expect(writeEditableFlow(quickConnect(ir,'B','A'))).toContain('B --> A')})
 it('reconnects and reverses without losing metadata',()=>{const n=changeEndpoints(ir,ir.edges[0].id,'B','A');expect(n.edges[0]).toMatchObject({source:'B',target:'A',label:'yes'});expect(()=>writeEditableFlow(n)).not.toThrow()})
})

describe('quick graph preservation',()=>{
 it('copies node shape and metadata for connected duplicate',()=>{
  const original=structuredClone(ir);original.nodes[0].shape='round';original.nodes[0].color='#112233'
  const n=quickAdd(original,'duplicate-connected',{kind:'node',id:'A'},'rect','Copy')
  expect(n.ir.nodes.find(x=>x.id===n.id)).toMatchObject({shape:'round',color:'#112233',label:'Copy'})
  expect(n.ir.edges.at(-1)).toMatchObject({source:'A',target:n.id})
  expect(()=>writeEditableFlow(n.ir)).not.toThrow()
 })
 it('keeps next node inside selected group but creates standalone at root',()=>{
  const original=structuredClone(ir);original.subgraphs=[{id:'Group1',label:'Group'}];original.nodes[0].subgraph='Group1'
  expect(quickAdd(original,'next',{kind:'node',id:'A'},'rect','Child').ir.nodes.at(-1)?.subgraph).toBe('Group1')
  expect(quickAdd(original,'standalone',{kind:'node',id:'A'},'rect','Root').ir.nodes.at(-1)?.subgraph).toBeUndefined()
 })
 it('rejects insertion into undirected links and nonexistent selections',()=>{
  const original=structuredClone(ir);original.edges[0].head='none'
  expect(()=>quickAdd(original,'insert',{kind:'edge',id:original.edges[0].id},'rect','Middle')).toThrow()
  expect(()=>quickAdd(ir,'next',{kind:'node',id:'Missing'},'rect','Next')).toThrow()
 })
})
