import { describe,expect,it } from 'vitest'
import { readSequence,writeSequence,participantReferenced } from '../src/core/safe-sequence'
const sample='sequenceDiagram\n actor A as Người dùng\n participant B as Server\n A->>B: Request\n alt Valid\n B-->>A: OK\n loop Retry\n A->>B: Retry\n end\n else Invalid\n B-->>A: Error\n end\n par First\n A->B: One\n and Second\n B-->A: Two\n end\n'
function parsed(s:string){const r=readSequence(s);if(!r.ok)throw Error(r.reason);return r.ir}
describe('strict sequence adapter',()=>{
  it('round-trips participants, aliases, arrows, message order and nested fragments',()=>{
    const ir=parsed(sample)
    expect(parsed(writeSequence(ir))).toEqual(ir)
    expect(ir.participants[0]).toEqual({id:'A',kind:'actor',alias:'Người dùng'})
    expect(ir.items.map(i=>i.kind)).toEqual(['message','fragment','fragment'])
    expect(participantReferenced(ir,'A')).toBe(true)
    expect(participantReferenced(ir,'C')).toBe(false)
  })
  it('retains explicit order and guards references after edits',()=>{
    const ir=parsed(sample)
    ir.participants.reverse()
    expect(parsed(writeSequence(ir)).participants.map(p=>p.id)).toEqual(['B','A'])
    ir.participants.pop()
    expect(()=>writeSequence(ir)).toThrow()
  })
  it.each([
    'sequenceDiagram\n A->>B: Implicit',
    'sequenceDiagram\n participant A\n participant A',
    'sequenceDiagram\n participant A\n participant end',
    'sequenceDiagram\n participant A\n participant B\n A->>B: Hi\n participant C',
    'sequenceDiagram\n participant A\n Note over A: Hello',
    'sequenceDiagram\n participant A\n activate A',
    'sequenceDiagram\n participant A\n autonumber',
    'sequenceDiagram\n participant A\n %% comment',
    'sequenceDiagram\n participant A\n alt X\n A->>A: Hi',
    'sequenceDiagram\n participant A\n else X',
    'sequenceDiagram\n participant A\n opt X\n else Y\n end',
    'sequenceDiagram\n participant A\n A->>+A: Activate',
    'sequenceDiagram\n participant A\n A->>A: <b>HTML</b>'
  ])('refuses unsupported source without rewriting: %s',source=>expect(readSequence(source).ok).toBe(false))
  it('rejects a model containing an impossible branch',()=>{
    const ir=parsed('sequenceDiagram\n participant A\n opt X\n A->>A: Message\n end')
    const f=ir.items[0]
    if(f.kind!=='fragment')throw Error('Expected fragment')
    f.branches.push({label:'Bad',items:[]})
    expect(()=>writeSequence(ir)).toThrow()
  })
})
