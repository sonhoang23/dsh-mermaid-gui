import {describe,it,expect} from 'vitest'
import {readArchitecture,readBlock,writeLayout,renameLayoutRow} from '../src/core/safe-layout-diagram'
const architecture='architecture-beta\n group api(cloud)[API]\n service app(server)[App] in api\n service db(database)[DB] in api\n app:R --> L:db\n'
const block='block-beta\n columns 3\n A["Input"]:2\n space\n B["Output"]\n A --> B\n'
describe('strict architecture and block adapters',()=>{
  it('round trips architecture groups and directional links',()=>{
    const r=readArchitecture(architecture);if(!r.ok)throw Error(r.reason)
    expect(readArchitecture(writeLayout(r.ir))).toEqual(r)
    renameLayoutRow(r.ir,1,{type:'service',id:'web',icon:'server',label:'App',parent:'api'})
    expect(writeLayout(r.ir)).toContain('web:R --> L:db')
  })
  it('rejects unknown icon, missing parent, unknown link and metadata',()=>{
    for(const s of [architecture.replace('(server)','(logos:aws)'),architecture.replace('in api','in missing'),architecture.replace('L:db','L:missing'),architecture+' %% comment\n'])expect(readArchitecture(s).ok).toBe(false)
  })
  it('blocks removal of referenced groups or endpoints',()=>{
    const r=readArchitecture(architecture);if(!r.ok)throw Error(r.reason)
    r.ir.rows.splice(0,1);expect(()=>writeLayout(r.ir)).toThrow()
  })
  it('round trips grid columns, spans, spaces and links',()=>{
    const r=readBlock(block);if(!r.ok)throw Error(r.reason)
    expect(readBlock(writeLayout(r.ir))).toEqual(r)
    expect(readBlock(block.replace('block-beta','block')).ok).toBe(true)
    r.ir.columns=1;expect(()=>writeLayout(r.ir)).toThrow()
  })
  it('rejects implicit or composite blocks and duplicate identities',()=>{
    for(const s of [block+' C D\n',block+' block:x\n',block+' A["Again"]\n',block.replace('A --> B','A --> Missing'),block+' classDef x fill:red\n'])expect(readBlock(s).ok).toBe(false)
  })
  it('rejects injected extra rows during semantic generation',()=>{
    const r=readBlock(block);if(!r.ok)throw Error(r.reason)
    r.ir.rows.push({type:'block',id:'C',label:'X"]\n D["Y',span:'1'})
    expect(()=>writeLayout(r.ir)).toThrow()
  })
})
