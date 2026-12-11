import {describe,it,expect} from 'vitest'
import {DEFAULT_STYLE,PRESETS,splitStyle,withStyle,checkedStyle,styleConfig,canvasAppearance,THEMES} from '../src/core/diagram-style'
import {assertRenderSafe} from '../src/core/render-policy'
import {formatCandidate} from '../src/core/diagram-candidate'
import {convertDiagram} from '../src/core/diagram-conversion'
import {DIAGRAMS,readDiagram} from '../src/core/diagram-registry'
describe('diagram style metadata',()=>{
  it('preserves every template body and visual adapter',()=>{for(const d of DIAGRAMS){if(!d.template)continue;const source=d.template.source,styled=withStyle(source,PRESETS.Ocean);expect(splitStyle(styled).body).toBe(source);expect(readDiagram(styled)).toEqual(readDiagram(source));expect(withStyle(styled)).toBe(source);expect(()=>assertRenderSafe(styled)).not.toThrow()}})
  it('rejects arbitrary settings, invalid colors, duplicate or displaced metadata',()=>{
    expect(()=>checkedStyle({...DEFAULT_STYLE,securityLevel:'loose'})).toThrow()
    expect(()=>checkedStyle({...PRESETS.Ocean,colors:{...PRESETS.Ocean.colors,primaryColor:'url(/x)'}})).toThrow()
    const body='flowchart TD\n A[Start]\n',styled=withStyle(body,DEFAULT_STYLE)
    expect(()=>splitStyle(styled+styled)).toThrow()
    expect(()=>splitStyle(body+styled)).toThrow()
    expect(()=>assertRenderSafe(withStyle(body+' click A href "/x"',DEFAULT_STYLE))).toThrow()
    expect(()=>assertRenderSafe('---\nconfig: {}\n---\n'+body)).toThrow()
  })
  it('retains style through formatting and explicit conversion',()=>{const source=withStyle('flowchart TD\n A[Start] --> B[Finish]\n',PRESETS.Ocean);expect(splitStyle(formatCandidate(source)).style).toEqual(PRESETS.Ocean);expect(splitStyle(convertDiagram(source,'mindmap').source).style).toEqual(PRESETS.Ocean)})
  it('maps every theme to an editor palette and preserves custom colors',()=>{expect(canvasAppearance()).toBeUndefined();for(const theme of THEMES){const result=canvasAppearance({...DEFAULT_STYLE,theme});expect(result?.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);expect(result?.background).toMatch(/^#[0-9a-f]{6}$/i)}expect(canvasAppearance({...PRESETS.Ocean,curve:'linear',look:'neo'})).toMatchObject({...PRESETS.Ocean.colors,edgeType:'straight',look:'neo'})})
  it('allows only bounded renderer options',()=>{expect(styleConfig(PRESETS.Ocean)).toMatchObject({theme:'base',flowchart:{htmlLabels:false},themeVariables:{primaryColor:'#e0f2fe'}});expect(styleConfig()).toEqual({})})
})
