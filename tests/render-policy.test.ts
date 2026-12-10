import {describe,it,expect} from 'vitest'
import {assertRenderSafe,assertStaticSvgCss,localSvgFragment} from '../src/core/render-policy'
describe('renderer and static SVG resource policy',()=>{
  it('allows standard local diagrams and safe color styles',()=>{
    expect(()=>assertRenderSafe('flowchart TD\n A[Start] --> B[End]\n style A fill:#ff0000')).not.toThrow()
    expect(()=>assertRenderSafe('classDiagram\n A <|-- B')).not.toThrow()
  })
  it('blocks relative, remote, data and CSS-obfuscated resources before rendering',()=>{
    for(const source of ['flowchart TD\n A[Start]\n style A fill:url(/tracker.svg)','flowchart TD\n A[Start]\n classDef a fill:u\\72l(/tracker.svg)','flowchart TD\n A@{img: "/tracker.svg"}','flowchart TD\n A[&lt;img src=x&gt;]','flowchart TD\n A[#60;img src=x#62;]','flowchart TD\n A[Start]\n style A fill:image-set("/tracker.svg")','%%{init: {}}%%\nflowchart TD\n A','flowchart TD\n A[Start]\n click A href "/x"'])expect(()=>assertRenderSafe(source)).toThrow('Preview disabled')
  })
  it('allows SVG marker and filter fragment references',()=>{
    for(const value of ['url(#arrow-1)','fill: url("#localGradient")','filter: url(#foo)','color: red; @keyframes move { to { opacity: 1 } }'])expect(()=>assertStaticSvgCss(value)).not.toThrow()
    expect(localSvgFragment('#dshMermaid1-arrow')).toBe(true)
    expect(localSvgFragment('/x#arrow')).toBe(false)
  })
  it('rejects external and escaped CSS resource values',()=>{
    for(const value of ['url(/tracker.svg)','url(https://example.com/a)','url(data:image/svg+xml,x)','url("#a b")','@import "theme.css"','@font-face{src:url(#font)}','image-set("a.svg")','u\\72l(/x)','url('])expect(()=>assertStaticSvgCss(value)).toThrow()
  })
})
