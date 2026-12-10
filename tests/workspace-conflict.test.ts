import {describe,it,expect} from 'vitest'
import {mergeWorkspaceText,prepareConflict,resolveConflict} from '../src/core/workspace-conflict'
const base={content:'A\r\nB\r\nC\r\nD\r\n',mtimeMs:10},disk={content:'X\r\nB\r\nC\r\nD\r\n',mtimeMs:11},draft='A\r\nB\r\nC\r\nY\r\n'
describe('conservative workspace conflict resolution',()=>{
  it('combines independent changes preserving exact line endings',()=>{
    expect(mergeWorkspaceText(base.content,disk.content,draft)).toEqual({kind:'disjoint',source:'X\r\nB\r\nC\r\nY\r\n'})
  })
  it('returns identical or one-sided changes without rewriting bytes',()=>{
    expect(mergeWorkspaceText('A','B','B')).toEqual({kind:'identical',source:'B'})
    expect(mergeWorkspaceText('A','A','B')).toEqual({kind:'one-side',source:'B'})
    expect(mergeWorkspaceText('A','A','A')).toEqual({kind:'unchanged',source:'A'})
  })
  it('does not guess overlapping or ambiguous insertions',()=>{
    expect(mergeWorkspaceText('A\nB\n','X\nB\n','Y\nB\n')).toEqual({kind:'overlap'})
    expect(mergeWorkspaceText('A\nB\n','A\nX\nB\n','A\nY\nB\n')).toEqual({kind:'overlap'})
  })
  it('rechecks remote content, mtime, draft and revision',()=>{
    const review=prepareConflict(base,disk,draft,7)
    expect(()=>resolveConflict(review,base,{...disk,mtimeMs:12},draft,7,'Merged',true)).toThrow('changed')
    expect(()=>resolveConflict(review,base,{...disk,content:'changed'},draft,7,'Merged',true)).toThrow('changed')
    expect(()=>resolveConflict(review,base,disk,'changed',7,'Merged',true)).toThrow('changed')
    expect(()=>resolveConflict(review,base,disk,draft,8,'Merged',true)).toThrow('changed')
    expect(()=>resolveConflict(review,base,disk,draft,7,'Merged',false)).toThrow('reviewed')
  })
  it('adopts a chosen draft without writing or altering snapshots',()=>{
    const review=prepareConflict(base,disk,draft,7)
    expect(resolveConflict(review,base,disk,draft,7,'Merged',true)).toEqual({baseline:disk,draft:'Merged'})
    expect(base.mtimeMs).toBe(10)
    expect(()=>resolveConflict({...review},base,disk,draft,7,'Merged',true)).toThrow('reviewed')
  })
  it('rejects missing revisions and oversized merged source',()=>{
    expect(()=>prepareConflict({content:'A'},disk,draft,7)).toThrow('revision')
    const review=prepareConflict(base,disk,draft,7)
    expect(()=>resolveConflict(review,base,disk,draft,7,'あ'.repeat(40000),true)).toThrow('100 KB')
  })
})
