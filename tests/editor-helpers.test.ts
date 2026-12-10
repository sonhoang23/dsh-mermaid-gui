import { describe,expect,it } from 'vitest'
import { markdownFence,lineRange,diagnosticLine,rasterSize } from '../src/core/editor-helpers'
describe('editor diagnostics',()=>{
  it('resolves exact line offsets including CRLF and empty lines',()=>{
    expect(lineRange('A\r\nBB\n','2' as unknown as number)).toBeNull()
    expect(lineRange('A\r\nBB\n',2)).toEqual({start:3,end:5})
    expect(lineRange('A\r\nBB\n',3)).toEqual({start:6,end:6})
    expect(lineRange('A',2)).toBeNull()
  })
  it('only navigates explicit in-range diagnostic lines',()=>{
    expect(diagnosticLine('Parse error on line 2:','A\nB')).toBe(2)
    expect(diagnosticLine('Parse error on line 9:','A\nB')).toBeNull()
    expect(diagnosticLine('Unknown problem','A\nB')).toBeNull()
  })
})
describe('local export helpers',()=>{
  it('fences source without truncating embedded backticks or content',()=>{
    const tick=String.fromCharCode(96)
    const source='flowchart TD\n A["'+tick.repeat(4)+'"]'
    expect(markdownFence(source)).toBe(tick.repeat(5)+'mermaid\n'+source+'\n'+tick.repeat(5)+'\n')
    expect(markdownFence('A\n')).toBe(tick.repeat(3)+'mermaid\nA\n'+tick.repeat(3)+'\n')
  })
  it('bounds raster dimensions and rejects non-finite geometry',()=>{
    expect(rasterSize(100,50)).toEqual({width:200,height:100})
    expect(rasterSize(8000,4000)).toEqual({width:4096,height:2048})
    expect(rasterSize(1,100000)).toEqual({width:1,height:4096})
    expect(()=>rasterSize(0,1)).toThrow()
    expect(()=>rasterSize(Infinity,1)).toThrow()
  })
})
