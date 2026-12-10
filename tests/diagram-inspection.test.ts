import {describe,it,expect,vi} from 'vitest'
import {DIAGRAMS,DEFAULT_TEMPLATE} from '../src/core/diagram-registry'
import {inspectDiagram,analyzeDiagram,validateDiagram} from '../src/core/diagram-inspection'
describe('read-only diagram inspection contract',()=>{
  it('reports metrics for every editable template without claiming renderer validation',()=>{
    for(const d of DIAGRAMS)if(d.template&&d.visual){
      const report=inspectDiagram(d.template.source)
      expect(report).toMatchObject({version:1,kind:d.kind,security:'allowed',adapter:'editable-subset',renderer:'not-checked'})
      expect(Object.keys(report.metrics).length).toBeGreaterThan(0)
    }
  })
  it('returns counts and insights without echoing source text',()=>{
    const source='flowchart TD\n A[Private label]\n B[Isolated]\n A --> A\n'
    const report=analyzeDiagram(source)
    expect(report.metrics).toMatchObject({nodes:2,edges:1,isolated:1,selfLoops:1})
    expect(report.insights).toHaveLength(2)
    expect(JSON.stringify(report)).not.toContain('Private label')
  })
  it('separates adapter fallback from renderer validity',async()=>{
    const validate=vi.fn(async()=>{})
    const source='sequenceDiagram\n Alice->>Bob: Hi'
    expect(await validateDiagram(source,validate)).toMatchObject({kind:'sequence',adapter:'source-only',renderer:'valid'})
    expect(validate).toHaveBeenCalledWith(source)
  })
  it('reports explicit renderer diagnostic lines and preserves the input',async()=>{
    const source=DEFAULT_TEMPLATE.source
    const report=await validateDiagram(source,async()=>{throw Error('Parse error on line 2')})
    expect(report.renderer).toBe('invalid')
    expect(report.diagnostics.at(-1)).toMatchObject({stage:'renderer',line:2})
    expect(DEFAULT_TEMPLATE.source).toBe(source)
  })
  it('never invokes validation on blocked content or oversized UTF-8',async()=>{
    const validate=vi.fn(async()=>{})
    for(const source of ['flowchart TD\n click A "https://example.com"','%%{init: {}}%%\nflowchart TD\n A','あ'.repeat(40000)]){
      expect(await validateDiagram(source,validate)).toMatchObject({security:'blocked',renderer:'blocked',adapter:'not-checked'})
    }
    expect(validate).not.toHaveBeenCalled()
  })
  it('does not mark unexecuted validation passed',async()=>{
    expect((await validateDiagram(DEFAULT_TEMPLATE.source)).renderer).toBe('not-checked')
  })
})

describe('inspection output confidentiality',()=>{
  it('does not expose renderer diagnostic snippets or arbitrary thrown values',async()=>{
    const source='flowchart TD\n A[Private marker]\n';const report=await validateDiagram(source,async()=>{throw Error('Parse error on line 2: Private marker; /private/path')});expect(report.diagnostics.at(-1)).toMatchObject({stage:'renderer',line:2});expect(JSON.stringify(report)).not.toContain('Private marker');expect(JSON.stringify(report)).not.toContain('/private/path')
  })
  it('does not echo a malformed adapter input',()=>{const report=inspectDiagram('flowchart TD\n A[Private secret');expect(report.adapter).toBe('source-only');expect(JSON.stringify(report)).not.toContain('Private secret')})
})
