import {describe,it,expect} from 'vitest'
import {createBackup,readBackup} from '../src/core/draft-backup'
describe('portable draft recovery',()=>{
  it('round trips exact draft and baseline without host scope or paths',()=>{
    const backup=readBackup(createBackup('diagram.mmd','flowchart TD\r\n A','old\n'))
    expect(backup).toEqual({version:1,kind:'dsh-mermaid-draft',filename:'diagram.mmd',source:'flowchart TD\r\n A',original:'old\n'})
    expect(readBackup(createBackup('../secret.mmd','A','B')).filename).not.toContain('/')
  })
  it('rejects malformed, unknown and oversized backups',()=>{
    for(const s of ['null','{}','[]','{"kind":"dsh-mermaid-draft","version":2}',JSON.stringify({...readBackup(createBackup('a','A','B')),sessionId:'unexpected'})])expect(()=>readBackup(s)).toThrow()
    expect(()=>createBackup('a','あ'.repeat(40000),'B')).toThrow()
    expect(()=>readBackup(' '.repeat(500001))).toThrow()
  })
})
