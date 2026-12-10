import { describe,expect,it,vi } from 'vitest'
import { isMermaidFile,saveWorkspace,WorkspaceConflict,WorkspaceRenameContention } from '../src/core/workspace'
describe('workspace save contract',()=>{
  const baseline={content:'flowchart TD\n A-->B',mtimeMs:10}
  const draft='flowchart TD\n A-->C'
  function access(current=baseline){return {read:vi.fn(async()=>current),write:vi.fn(async(_text:string,_mtime:number)=>11)}}
  it('recognizes only Mermaid file extensions',()=>{
    expect(isMermaidFile('C:\\work\\a.MMD')).toBe(true)
    expect(isMermaidFile('foo.mermaid')).toBe(true)
    expect(isMermaidFile('notes.md')).toBe(false)
    expect(isMermaidFile('a.mmd.txt')).toBe(false)
  })
  it('compares the original snapshot and passes the expected revision',async()=>{
    const a=access()
    expect(await saveWorkspace(a,baseline,draft)).toEqual({content:draft,mtimeMs:11})
    expect(a.write).toHaveBeenCalledWith(draft,10)
  })
  it.each([{content:baseline.content,mtimeMs:12},{content:'external edit',mtimeMs:10}])('blocks changed file %o',async current=>{
    const a=access(current)
    await expect(saveWorkspace(a,baseline,draft)).rejects.toBeInstanceOf(WorkspaceConflict)
    expect(a.write).not.toHaveBeenCalled()
  })
  it('blocks missing or invalid original revision',async()=>{
    const a=access()
    await expect(saveWorkspace(a,{content:baseline.content},draft)).rejects.toThrow()
    expect(a.read).not.toHaveBeenCalled()
    expect(a.write).not.toHaveBeenCalled()
  })
  it('does not silently retry a host write rejection',async()=>{
    const a=access();a.write.mockRejectedValueOnce(new Error('conflict'))
    await expect(saveWorkspace(a,baseline,draft)).rejects.toThrow('conflict')
    expect(a.write).toHaveBeenCalledTimes(1)
  })
  it('retries explicit atomic rename contention with the original revision',async()=>{
    const a=access()
    a.write.mockRejectedValueOnce(new WorkspaceRenameContention('locked')).mockRejectedValueOnce(new WorkspaceRenameContention('busy'))
    expect(await saveWorkspace(a,baseline,draft)).toEqual({content:draft,mtimeMs:11})
    expect(a.read).toHaveBeenCalledTimes(3)
    expect(a.write.mock.calls).toEqual([[draft,10],[draft,10],[draft,10]])
  })
  it.each([{content:baseline.content,mtimeMs:12},{content:'external edit',mtimeMs:10}])('stops retry when disk changed %o',async current=>{
    const a=access()
    a.read.mockResolvedValueOnce(baseline).mockResolvedValueOnce(current)
    a.write.mockRejectedValueOnce(new WorkspaceRenameContention('locked'))
    await expect(saveWorkspace(a,baseline,draft)).rejects.toBeInstanceOf(WorkspaceConflict)
    expect(a.write).toHaveBeenCalledTimes(1)
  })
  it('does not retry indefinitely and preserves an actionable failure',async()=>{
    const a=access()
    a.write.mockRejectedValue(new WorkspaceRenameContention('locked'))
    await expect(saveWorkspace(a,baseline,draft)).rejects.toThrow('Your draft is retained')
    expect(a.read).toHaveBeenCalledTimes(4)
    expect(a.write).toHaveBeenCalledTimes(4)
  })
  it('does not retry an ambiguous transport failure',async()=>{
    const a=access()
    a.write.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(saveWorkspace(a,baseline,draft)).rejects.toThrow('Failed to fetch')
    expect(a.write).toHaveBeenCalledTimes(1)
  })
  it('enforces UTF-8 size limit before any write',async()=>{
    const a=access()
    await expect(saveWorkspace(a,baseline,'あ'.repeat(40000))).rejects.toThrow('100 KB')
    expect(a.write).not.toHaveBeenCalled()
  })
})
