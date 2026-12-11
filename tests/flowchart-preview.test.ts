import {describe,it,expect} from 'vitest'
import {readDiagram} from '../src/core/diagram-registry'
import {renderFlowchartPreview} from '../src/core/flowchart-preview'
import {emptyLayout} from '../src/core/layout-memory'
import {PRESETS} from '../src/core/diagram-style'
describe('Studio flowchart static preview',()=>{
  it('renders real text, exact manual positions and custom palette without HTML',()=>{
    const p=readDiagram('flowchart TD\n A[Bat dau] --> B{Kiem tra}\n B --> C[Ket thuc]\n')
    if(!p.ok||p.kind!=='flowchart')throw Error(p.ok?'Unexpected diagram kind':p.reason)
    const svg=renderFlowchartPreview(p.ir,{direction:'TD',positions:{A:{x:123,y:456},B:{x:-50,y:20}}},PRESETS.Ocean)
    expect(svg).toContain('data-node-id="A" transform="translate(123 456)"')
    expect(svg).toContain('data-node-id="B" transform="translate(-50 20)"')
    expect(svg).toContain('Bat dau');expect(svg).toContain('Kiem tra');expect(svg).toContain('#e0f2fe')
    expect(svg).not.toMatch(/foreignObject|<script|<image|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i)
    expect(renderFlowchartPreview(p.ir,emptyLayout())).not.toEqual(svg)
  })
  it('keeps Vietnamese labels, classes and groups',()=>{
    const p=readDiagram('flowchart LR\n subgraph G["Nhom"]\n A["Bắt đầu"]\n B["Kết thúc"]\n end\n A --> B\n classDef accent fill:#123456,stroke:#112233\n class A accent\n')
    if(!p.ok||p.kind!=='flowchart')throw Error(p.ok?'Unexpected diagram kind':p.reason)
    const svg=renderFlowchartPreview(p.ir,emptyLayout())
    expect(svg).toContain('Bắt đầu');expect(svg).toContain('Kết thúc');expect(svg).toContain('Nhom');expect(svg).toContain('#123456')
  })
})
