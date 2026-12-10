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
