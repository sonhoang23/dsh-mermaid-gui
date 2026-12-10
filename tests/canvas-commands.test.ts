import { describe,expect,it } from 'vitest'
import { canvasCommand,findNodes } from '../src/core/canvas-commands'
import type { IRNode } from '../src/core/ir-types'
const nodes:IRNode[]=[{id:'N1',label:'Start',shape:'rect'},{id:'N2',label:'Kết thúc',shape:'round'},{id:'START',label:'Other',shape:'rect'}]
const key=(key:string,overrides:Partial<Parameters<typeof canvasCommand>[0]>={})=>({key,ctrlKey:false,metaKey:false,altKey:false,shiftKey:false,repeat:false,...overrides})
describe('canvas commands',()=>{
  it('finds IDs and labels case-insensitively in source order',()=>{
    expect(findNodes(nodes,' START ').map(n=>n.id)).toEqual(['N1','START'])
    expect(findNodes(nodes,'kết').map(n=>n.id)).toEqual(['N2'])
    expect(findNodes(nodes,' ')).toEqual([])
    expect(findNodes(nodes,'missing')).toEqual([])
  })
  it('recognizes only explicit canvas commands',()=>{
    expect(canvasCommand(key('F',{ctrlKey:true}),false)).toBe('search')
    expect(canvasCommand(key('d',{metaKey:true}),false)).toBe('duplicate')
    expect(canvasCommand(key('Delete'),false)).toBe('delete')
    expect(canvasCommand(key('F2'),false)).toBe('edit')
    expect(canvasCommand(key('Escape'),false)).toBe('clear')
    expect(canvasCommand(key('Backspace'),false)).toBeUndefined()
    expect(canvasCommand(key('Tab'),false)).toBeUndefined()
    expect(canvasCommand(key('Tab',{shiftKey:true}),false)).toBeUndefined()
    expect(canvasCommand(key('c',{ctrlKey:true}),false)).toBe('copy')
    expect(canvasCommand(key('v',{metaKey:true}),false)).toBe('paste')
  })
  it('does not hijack inputs, composing, repeats or unrelated modifiers',()=>{
    expect(canvasCommand(key('Delete'),true)).toBeUndefined()
    expect(canvasCommand(key('f',{ctrlKey:true}),true)).toBeUndefined()
    expect(canvasCommand(key('Delete',{isComposing:true}),false)).toBeUndefined()
    expect(canvasCommand(key('Delete',{repeat:true}),false)).toBeUndefined()
    expect(canvasCommand(key('d',{ctrlKey:true,shiftKey:true}),false)).toBeUndefined()
    expect(canvasCommand(key('Delete',{altKey:true}),false)).toBeUndefined()
  })
})
