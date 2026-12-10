import {describe,expect,it} from 'vitest'
import {readRecord,writeRecord,readClassMember,readERMember,recordReferenced} from '../src/core/safe-record-diagram'
import type {RecordKind} from '../src/core/safe-record-diagram'
function parse(s:string,k:RecordKind){const r=readRecord(s,k);if(!r.ok)throw Error(r.reason);return r.ir}
describe('class diagram strict adapter',()=>{
  it('preserves class member types, method parameters, visibility and cardinality',()=>{
    const ir=parse('classDiagram\n class User {\n +string name\n -find(int count, string query) string\n }\n class Order\n User "1" --> "0..*" Order : places\n','class')
    expect(ir.entities[0].members[1]).toEqual({kind:'method',visibility:'-',name:'find',type:'string',parameters:'int count, string query'})
    expect(parse(writeRecord(ir),'class')).toEqual(ir)
    expect(recordReferenced(ir,'Order')).toBe(true)
  })
  it.each(['classDiagram\n A --> B','classDiagram\n class A\n namespace X {','classDiagram\n class A {\n <<interface>>\n }','classDiagram\n class A {\n +List~T~ items\n }','classDiagram\n class A\n %% comment','classDiagram\n class A\n class A'])('rejects unsupported source %s',s=>expect(readRecord(s,'class').ok).toBe(false))
  it('guards invalid fields and dangling relationships',()=>{
    expect(readClassMember('+string')).toBeNull()
    const ir=parse('classDiagram\n class A\n class B\n A --> B','class');ir.entities.pop();expect(()=>writeRecord(ir)).toThrow()
  })
})
describe('ER diagram strict adapter',()=>{
  it('round-trips explicit entities, keys, comments and both relationship styles',()=>{
    const ir=parse('erDiagram\n USER {\n int id PK\n int orderId PK, FK "Order ID"\n }\n ORDER {\n string title\n }\n USER ||--o{ ORDER : places\n ORDER }o..|| USER : "owned by"','er')
    expect(ir.entities[0].members[1]).toEqual({kind:'attribute',name:'orderId',type:'int',keys:'PK, FK',comment:'Order ID'})
    expect(parse(writeRecord(ir),'er')).toEqual(ir)
  })
  it.each(['erDiagram\n A ||--o{ B : places','erDiagram\n A {\n int id PK, PK\n }','erDiagram\n A {\n int id "bad <b>"\n }','erDiagram\n A\n A ||--?? A : invalid','erDiagram\n A\n direction LR','erDiagram\n A\n %% note'])('rejects unsupported ER source %s',s=>expect(readRecord(s,'er').ok).toBe(false))
  it('rejects mixed model member kinds',()=>{
    const ir=parse('erDiagram\n A {\n int id PK\n }','er')
    ir.entities[0].members=[readClassMember('+int id')!];expect(()=>writeRecord(ir)).toThrow()
    expect(readERMember('int id FK, FK')).toBeNull()
  })
})
