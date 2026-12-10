import { describe,expect,it } from 'vitest'
import { DIAGRAMS,detectDiagram,readDiagram,writeDiagram,DEFAULT_TEMPLATE } from '../src/core/diagram-registry'
describe('diagram kind registry',()=>{
  it('detects exact headers with comments and CRLF without rewriting source',()=>{
    expect(detectDiagram('%% note\r\n\r\nsequenceDiagram\r\n A->>B: Hi')?.kind).toBe('sequence')
    expect(detectDiagram('graph LR\n A-->B')?.kind).toBe('flowchart')
    expect(detectDiagram('stateDiagram-v2\n [*] --> Idle')?.kind).toBe('state')
    expect(detectDiagram('flowchartish TD')).toBeUndefined()
  })
  it('keeps unsupported and malformed flowcharts in source-only mode',()=>{
    expect(readDiagram('sequenceDiagram\n A->>B: Hi')).toMatchObject({ok:false,kind:'sequence'})
    expect(readDiagram('sequenceDiagram\n participant A\n participant B\n A->>B: Hi')).toMatchObject({ok:true,kind:'sequence'})
    expect(readDiagram('flowchart TD\n A[broken')).toMatchObject({ok:false,kind:'flowchart'})
    expect(readDiagram('not a diagram')).toMatchObject({ok:false,kind:'unknown'})
  })
  it('routes only the supported flowchart adapter through semantic generation',()=>{
    const result=readDiagram(DEFAULT_TEMPLATE.source)
    if(!result.ok||result.kind!=='flowchart')throw Error('Expected flowchart model')
    expect(readDiagram(writeDiagram(result.kind,result.ir))).toMatchObject({ok:true,kind:'flowchart'})
    expect(()=>writeDiagram('sequence',result.ir)).toThrow()
  })
  it('recognizes remaining Mermaid families without enabling unimplemented mutations',()=>{
    for(const [source,kind] of [['gitGraph','gitgraph'],['requirementDiagram','requirement'],['C4Context','c4'],['packet-beta','packet'],['treemap-beta','treemap'],['wardley-beta','wardley'],['venn-beta','venn'],['ishikawa-beta','ishikawa'],['eventmodeling','eventmodeling'],['railroad-ebnf-beta','railroad'],['swimlane-beta','swimlane']]){
      expect(detectDiagram(source)?.kind).toBe(kind)
      expect(readDiagram(source)).toMatchObject({ok:false,kind})
    }
  })
  it('has unique descriptors and templates with matching capability',()=>{
    expect(new Set(DIAGRAMS.map(d=>d.kind)).size).toBe(DIAGRAMS.length)
    const templates=DIAGRAMS.flatMap(d=>d.template?[d.template.id]:[])
    expect(new Set(templates).size).toBe(templates.length)
    for(const d of DIAGRAMS)if(d.template){
      expect(detectDiagram(d.template.source)?.kind).toBe(d.kind)
      expect(readDiagram(d.template.source).ok).toBe(d.visual)
    }
  })
})
