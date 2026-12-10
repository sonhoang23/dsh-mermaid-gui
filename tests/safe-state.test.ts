import {describe,expect,it} from 'vitest'
import {readState,writeState,allStateIds,scopeReferenced} from '../src/core/safe-state'
function parse(s:string){const r=readState(s);if(!r.ok)throw Error(r.reason);return r.ir}
describe('strict state adapter',()=>{
  it('preserves nested scopes, labels, ordered transitions and start/end markers',()=>{
    const ir=parse('stateDiagram-v2\n state "Ready now" as Ready\n state Active {\n state First\n state Second\n [*] --> First\n First --> Second : next\n Second --> [*]\n }\n [*] --> Ready\n Ready --> Active : start\n Active --> [*]')
    expect(allStateIds(ir.root)).toEqual(['Ready','Active','First','Second'])
    expect(scopeReferenced(ir.root,'Active')).toBe(true)
    expect(parse(writeState(ir))).toEqual(ir)
  })
  it.each(['stateDiagram-v2\n [*] --> Idle','stateDiagram-v2\n state A\n A --> B','stateDiagram-v2\n state A\n state B {\n state A\n }','stateDiagram-v2\n state A {\n }','stateDiagram-v2\n state A {\n state B\n }\n B --> A','stateDiagram-v2\n state A\n state B <<choice>>','stateDiagram-v2\n state A\n note right of A : text','stateDiagram-v2\n state A\n [*] --> [*]','stateDiagram-v2\n state A\n %% comment'])('protects unsupported source: %s',s=>expect(readState(s).ok).toBe(false))
  it('refuses loss of composite aliases or dangling transitions',()=>{
    const ir=parse('stateDiagram-v2\n state A {\n state B\n }\n state C\n A --> C')
    ir.root.states[0].label='Unsafe alias';expect(()=>writeState(ir)).toThrow()
    ir.root.states[0].label='';ir.root.states.pop();expect(()=>writeState(ir)).toThrow()
  })
})
