import {describe,it,expect,vi} from 'vitest'
import {sourceDiff,formatCandidate,reviewCandidate,candidateSource} from '../src/core/diagram-candidate'
const base={documentId:'draft-1',revision:4,source:'flowchart TD\n A[Start]\n B[End]\n A --> B\n'}
const proposed=base.source.replace('Start','New')
const render=async()=>'<svg/>'
describe('controlled candidate contract',()=>{
  it('preserves exact changed span including line endings',()=>{
    expect(sourceDiff('a\r\nb\r\nc\n','a\r\nB\nc\n')).toEqual({unchangedPrefix:1,unchangedSuffix:1,removed:'b\r\n',added:'B\n'})
    expect(sourceDiff('A\n','A')).toMatchObject({removed:'A\n',added:'A'})
    expect(sourceDiff('','X')).toMatchObject({removed:'',added:'X'})
  })
  it('formats only a supported semantic model',()=>{
    expect(formatCandidate(base.source)).toContain('A["Start"]')
    expect(()=>formatCandidate('sequenceDiagram\n A->>B: Hi')).toThrow('source-only')
  })
  it('validates exact candidate and requires explicit confirmation',async()=>{
    const local=vi.fn(render),c=await reviewCandidate(base,proposed,local)
    expect(local).toHaveBeenCalledWith(proposed)
    expect(c.diff.removed).toContain('Start')
    expect(()=>candidateSource(c,base,false)).toThrow('confirmation')
    expect(candidateSource(c,base,true)).toBe(proposed)
  })
  it('refuses stale source, revision and scope independently',async()=>{
    const c=await reviewCandidate(base,proposed,render)
    for(const current of [{...base,source:'changed'},{...base,revision:5},{...base,documentId:'other'}])expect(()=>candidateSource(c,current,true)).toThrow('changed')
  })
  it('snapshots the base before an asynchronous render',async()=>{
    const current={...base},p=reviewCandidate(current,proposed,render);current.revision++
    const c=await p
    expect(c.base.revision).toBe(4)
    expect(()=>candidateSource(c,current,true)).toThrow('changed')
  })
  it('rejects unsafe, unchanged, empty and failed previews',async()=>{
    const local=vi.fn(render)
    for(const source of [base.source,'','flowchart TD\n click A "https://example.com"','あ'.repeat(40000)])await expect(reviewCandidate(base,source,local)).rejects.toThrow()
    expect(local).not.toHaveBeenCalled()
    await expect(reviewCandidate(base,proposed,async()=>{throw Error('render failed')})).rejects.toThrow('render failed')
    await expect(reviewCandidate(base,proposed,async()=> '')).rejects.toThrow('preview')
  })
  it('flags an explicitly proposed source-only kind change',async()=>{
    const c=await reviewCandidate(base,'sequenceDiagram\n A->>B: Hi',render)
    expect(c).toMatchObject({sourceOnly:true,kindChanged:true})
  })
})

describe('candidate provenance',()=>{
  it('rejects reconstructed or tampered review objects',async()=>{
    const c=await reviewCandidate(base,proposed,render)
    expect(()=>candidateSource({...c,source:'changed'},base,true)).toThrow('not produced')
  })
})
