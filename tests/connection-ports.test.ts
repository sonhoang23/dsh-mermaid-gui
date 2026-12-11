import {describe,it,expect} from 'vitest'
import {PORT_IDS,SHAPE_POLYGONS,portPoint,visiblePorts,worldPort,portEdit} from '../src/core/connection-ports'
import {EDITABLE_SHAPES,readEditableFlow,writeEditableFlow} from '../src/core/safe-flowchart'
import {emptyDesign,checkedDesign,designAfterGraphWrite,readDesign,withDesign,connectorSides} from '../src/core/diagram-design'
import {renderFlowchartPreview} from '../src/core/flowchart-preview'
import type {MermaidIR} from '../src/core/ir-types'
const read=(s:string):MermaidIR=>{const p=readEditableFlow(s);if(!p.ok)throw Error(p.reason);return p.ir}
describe('native connection port geometry and persistence',()=>{
  it('offers four default ports, direction-sensitive two, eight, and retains referenced ports',()=>{
    expect(visiblePorts(4,'TD')).toEqual(['top','right','bottom','left'])
    expect(visiblePorts(2,'LR')).toEqual(['right','left'])
    expect(visiblePorts(2,'TD',['right','top-left'])).toEqual(['top','right','bottom','top-left'])
    expect(visiblePorts(8,'TD')).toEqual(PORT_IDS)
  })
  it('computes all shape outline ports for default and resized geometry',()=>{
    for(const shape of EDITABLE_SHAPES)for(const [w,h] of [[160,60],[220,95],[60,80]]){
      const p=PORT_IDS.map(id=>portPoint(shape,id,w,h))
      for(const v of p){expect(Number.isFinite(v.x)&&Number.isFinite(v.y)).toBe(true);expect(v.x).toBeGreaterThanOrEqual(-.001);expect(v.x).toBeLessThanOrEqual(w+.001);expect(v.y).toBeGreaterThanOrEqual(-.001);expect(v.y).toBeLessThanOrEqual(h+.001)}
      expect(new Set(p.map(v=>v.x.toFixed(3)+','+v.y.toFixed(3))).size).toBe(8)
    }
    expect(portPoint('rhombus','top')).toEqual({x:80,y:1})
    expect(portPoint('circle','right')).toEqual({x:108,y:30})
    expect(portPoint('parallelogram','left').x).toBeCloseTo(9.5)
    expect(portPoint('cylinder','top').y).toBeCloseTo(1.5)
    expect(worldPort({x:100,y:200,width:240,height:100},'rect','right')).toEqual({x:340,y:250})
  })
  it('maps new and reconnected parallel edges atomically to canonical source IDs',()=>{
    const ir=read('flowchart TD\n A[Start]\n B[Finish]\n C[Other]\n A --> B\n A --> B\n')
    const d=emptyDesign();d.edges[ir.edges[0].id]={sourceSide:'left',targetSide:'right',color:'#123456'};d.edges[ir.edges[1].id]={sourceSide:'bottom',targetSide:'top'}
    const draft=structuredClone(ir);draft.edges.push({id:'new-edge',source:'A',target:'B',head:'arrow',style:'solid',length:2})
    const parsed=read(writeEditableFlow(draft))
    const next=designAfterGraphWrite(d,ir,draft,parsed,portEdit(2,'right','left',draft))
    expect(next.edges[parsed.edges[0].id]).toEqual(d.edges[ir.edges[0].id])
    expect(next.edges[parsed.edges[1].id]).toEqual(d.edges[ir.edges[1].id])
    expect(next.edges[parsed.edges[2].id]).toEqual({sourceSide:'right',targetSide:'left'})
    const reconnect=structuredClone(parsed);reconnect.edges[0].target='C'
    const canonical=read(writeEditableFlow(reconnect))
    const changed=designAfterGraphWrite(next,parsed,reconnect,canonical,portEdit(0,'top-left','bottom-right',reconnect))
    expect(changed.edges[canonical.edges[0].id]).toMatchObject({sourceSide:'top-left',targetSide:'bottom-right',color:'#123456'})
    expect(changed.edges[canonical.edges[1].id]).toEqual(next.edges[parsed.edges[1].id])
    expect(changed.edges[canonical.edges[2].id]).toEqual(next.edges[parsed.edges[2].id])
    const metadata=readDesign(withDesign(writeEditableFlow(reconnect),changed))
    expect(metadata).toEqual(changed)
    expect(()=>checkedDesign({...changed,nodes:{A:{ports:6}}})).toThrow()
    expect(()=>checkedDesign({...changed,edges:{x:{sourceSide:'arbitrary'}}})).toThrow()
  })
  it('uses the same shape anchor in exported static SVG',()=>{
    const ir=read('flowchart TD\n A{Decision} --> B((Finish))\n')
    const d=emptyDesign();d.edges[ir.edges[0].id]={sourceSide:'right',targetSide:'left',route:'straight'}
    const svg=renderFlowchartPreview(ir,{direction:'TD',positions:{A:{x:10,y:20},B:{x:300,y:100}}},undefined,d)
    expect(svg).toContain('M169 50 L352 130')
    expect(connectorSides('TD',d.edges[ir.edges[0].id])).toEqual({source:'right',target:'left'})
  })
})
