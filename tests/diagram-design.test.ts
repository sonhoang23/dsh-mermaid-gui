import {describe,it,expect} from 'vitest'
import {checkedDesign,emptyDesign,readDesign,withDesign,diagramBody,reconcileDesign,gridPositions,connectorSides,connectorAnchor,connectorPath,alignedPosition,avoidRoute} from '../src/core/diagram-design'
import {readDiagram} from '../src/core/diagram-registry'
import {assertRenderSafe} from '../src/core/render-policy'
import {workflowDesignTemplate} from '../src/core/design-templates'
import {restoreEmbeddedLayout} from '../src/core/layout-codec'
import {renderFlowchartPreview} from '../src/core/flowchart-preview'
import {splitStyle} from '../src/core/diagram-style'
import {formatCandidate} from '../src/core/diagram-candidate'
import {emptyLayout} from '../src/core/layout-memory'
describe('advanced design',()=>{
  const source='flowchart TD\n A[Start] --> B[Finish]\n'
  it('round-trips strict metadata, preserves body and rejects unknown values',()=>{
    const d=emptyDesign();d.nodes.A={width:240,height:100,fill:'#123456',fontSize:20}
    const styled=withDesign(source,d)
    expect(diagramBody(styled)).toBe(source);expect(readDesign(styled)).toEqual(d);expect(readDiagram(styled)).toEqual(readDiagram(source))
    expect(readDesign(formatCandidate(styled))).toEqual(d);expect(()=>assertRenderSafe(styled)).not.toThrow()
    expect(()=>checkedDesign({...d,nodes:{A:{width:-1}}})).toThrow()
    expect(()=>checkedDesign({...d,nodes:{A:{fill:'url(/track)'}}})).toThrow()
    expect(()=>checkedDesign({...d,nodes:{A:{html:'bad'}}})).toThrow()
    expect(()=>assertRenderSafe(withDesign(source+' click A href "/bad"',d))).toThrow()
    expect(()=>readDesign(styled+styled)).toThrow()
  })
  it('retains only surviving node design and sizes grids correctly',()=>{
    const d=emptyDesign();d.nodes.A={width:240};d.nodes.B={height:100}
    const before=readDiagram(source),after=readDiagram('flowchart TD\n A[Start]\n')
    if(!before.ok||before.kind!=='flowchart'||!after.ok||after.kind!=='flowchart')throw Error('Invalid fixture')
    expect(reconcileDesign(d,before.ir,after.ir).nodes).toEqual({A:{width:240}})
    expect(gridPositions(['A','B','C'],d,2,10,20,30)).toEqual({A:{x:10,y:20},B:{x:280,y:20},C:{x:10,y:150}})
    expect(connectorSides('TD',{sourceSide:'right'})).toEqual({source:'right',target:'top'})
    expect(connectorAnchor({x:10,y:20,width:240,height:100},'right')).toEqual({x:250,y:70})
    expect(connectorPath(0,0,100,100,true,'orthogonal',20).d).toBe('M0 0 H70 V100 H100')
    expect(connectorPath(0,0,100,100,true,'orthogonal',0,[{x:30,y:40}]).d).toBe('M0 0 H30 V40 H100 V100')
    expect(alignedPosition({id:'A',x:2,y:3,width:160,height:60},[{id:'B',x:0,y:0,width:160,height:60}])).toMatchObject({x:0,y:0,guideX:0,guideY:0})
  })
  it('finds an available orthogonal lane around an obstacle and reports unresolved overlap',()=>{const r=avoidRoute({x:0,y:0},{x:200,y:0},[{x:70,y:-20,width:60,height:40}],true);expect(r.blocked).toBe(false);expect(r.points.some(p=>Math.abs(p.y)>=34)).toBe(true);expect(avoidRoute({x:0,y:0},{x:200,y:0},[{x:-10,y:-10,width:30,height:30}],true).blocked).toBe(true)})
  it('renders reference template with grouped colors, positions, annotations and edge styles',()=>{
    const source=workflowDesignTemplate(),parsed=readDiagram(source),d=readDesign(source)
    if(!parsed.ok||parsed.kind!=='flowchart')throw Error(parsed.ok?'wrong kind':parsed.reason)
    expect(()=>assertRenderSafe(source)).not.toThrow()
    const memory=restoreEmbeddedLayout(source)
    expect(memory.positions.Meta).toEqual({x:0,y:90})
    expect(parsed.ir.subgraphs.length).toBe(3)
    const svg=renderFlowchartPreview(parsed.ir,memory,splitStyle(source).style,d)
    expect(svg).toContain('Workflow design example');expect(svg).toContain('data-annotation-id="Guide"')
    expect(svg).toContain('data-node-id="Meta" transform="translate(0 90)"')
    expect(svg).toContain('#6886ab');expect(svg).not.toContain('foreignObject')
    expect(renderFlowchartPreview(parsed.ir,emptyLayout(),undefined,d)).not.toBe(svg)
  })
})
