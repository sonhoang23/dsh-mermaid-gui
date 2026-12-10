import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BetterSidebarService } from 'dsh-better-sidebar'
import { workspaceAccess } from '../src/client/workspace-fs'
import { WorkspaceRenameContention, saveWorkspace } from '../src/core/workspace'
const scope={sessionId:'session-1',cwd:'C:\\workspace'}
const path='C:\\workspace\\diagram.mmd'
const service={hostRouteUrl:(route:string)=>'https://example.test/'+route} as BetterSidebarService
const ok=(value:unknown)=>new Response(JSON.stringify({ok:true,value}),{status:200,headers:{'content-type':'application/json'}})
afterEach(()=>vi.unstubAllGlobals())
describe('Better Sidebar scoped routes',()=>{
  it('reads using session, cwd and exact path',async()=>{
    const fetchMock=vi.fn(async (_url:string,_init:RequestInit)=>ok({kind:'text',content:'flowchart TD',mtimeMs:123,size:12}))
    vi.stubGlobal('fetch',fetchMock)
    expect(await workspaceAccess(service,scope,path).read()).toEqual({content:'flowchart TD',mtimeMs:123})
    const [url,init]=fetchMock.mock.calls[0]
    expect(url).toBe('https://example.test/sidebar/api/fs.read')
    expect(JSON.parse(String(init.body))).toEqual({...scope,path})
    expect(init.method).toBe('POST')
  })
  it('writes text with the expected revision encoded in the host route',async()=>{
    const fetchMock=vi.fn(async (_url:string,_init:RequestInit)=>ok({mtimeMs:124}))
    vi.stubGlobal('fetch',fetchMock)
    expect(await workspaceAccess(service,scope,path).write('flowchart LR',123)).toBe(124)
    const [url,init]=fetchMock.mock.calls[0]
    expect(new URL(url).pathname).toBe('/sidebar/write')
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({...scope,path,expectedMtimeMs:'123'})
    expect(init.body).toBe('flowchart LR')
  })
  it('rejects missing scope and unsupported extensions without accessing the host',()=>{
    const fetchMock=vi.fn()
    vi.stubGlobal('fetch',fetchMock)
    expect(()=>workspaceAccess(service,{sessionId:''},path)).toThrow()
    expect(()=>workspaceAccess(service,scope,'notes.md')).toThrow()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('preserves explicit server errors',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({ok:false,error:{message:'revision mismatch'}}),{status:409})))
    await expect(workspaceAccess(service,scope,path).write('flowchart LR',123)).rejects.toThrow('revision mismatch')
  })
  const renameError=(code:string)=>"cannot write \""+path+"\": "+code+": operation not permitted, rename '"+scope.cwd+"\\.diagram.mmd.dsh-sidebar-tmp-f775fee4-f2a9-491b-abf2-5c7136659f0b.tmp' -> '"+path+"'"
  const reject=(message:string,code='fs-error',status=400)=>new Response(JSON.stringify({ok:false,error:{code,message}}),{status})
  it.each(['EPERM','EBUSY'])('recognizes only explicit host temp rename failure (%s)',async code=>{
    vi.stubGlobal('fetch',vi.fn(async()=>reject(renameError(code))))
    await expect(workspaceAccess(service,scope,path).write('flowchart LR',123)).rejects.toBeInstanceOf(WorkspaceRenameContention)
  })
  it('retries a failed host rename using a fresh read and unchanged expected mtime',async()=>{
    const snapshot={kind:'text',content:'flowchart TD',mtimeMs:123,size:12}
    const fetchMock=vi.fn().mockResolvedValueOnce(ok(snapshot)).mockResolvedValueOnce(reject(renameError('EPERM'))).mockResolvedValueOnce(ok(snapshot)).mockResolvedValueOnce(ok({mtimeMs:124}))
    vi.stubGlobal('fetch',fetchMock)
    expect(await saveWorkspace(workspaceAccess(service,scope,path),{content:snapshot.content,mtimeMs:123},'flowchart LR')).toEqual({content:'flowchart LR',mtimeMs:124})
    expect(fetchMock).toHaveBeenCalledTimes(4)
    for(const index of [1,3]){
      expect(new URL(fetchMock.mock.calls[index][0]).searchParams.get('expectedMtimeMs')).toBe('123')
      expect(fetchMock.mock.calls[index][1].body).toBe('flowchart LR')
    }
  })
  it.each([
    ["EPERM: operation not permitted, open 'diagram.mmd'",'fs-error',400],
    [renameError('EACCES'),'fs-error',400],
    [renameError('EPERM'),'fs-conflict',409],
    [renameError('EPERM'),'other-error',400],
  ] as const)('does not classify unrelated or ambiguous errors as retryable (%s)',async(message,code,status)=>{
    vi.stubGlobal('fetch',vi.fn(async()=>reject(message,code,status)))
    const promise=workspaceAccess(service,scope,path).write('flowchart LR',123)
    await expect(promise).rejects.toThrow(message)
    await expect(promise).rejects.not.toBeInstanceOf(WorkspaceRenameContention)
  })
  it('rejects binary and oversize responses',async()=>{
    const fetchMock=vi.fn().mockResolvedValueOnce(ok({kind:'binary',size:10})).mockResolvedValueOnce(ok({kind:'text',content:'x'.repeat(100001),size:100001,mtimeMs:1}))
    vi.stubGlobal('fetch',fetchMock)
    const access=workspaceAccess(service,scope,path)
    await expect(access.read()).rejects.toThrow('binary')
    await expect(access.read()).rejects.toThrow('100 KB')
  })
})
