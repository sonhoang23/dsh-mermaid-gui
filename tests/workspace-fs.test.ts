import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BetterSidebarService } from 'dsh-better-sidebar'
import { workspaceAccess } from '../src/client/workspace-fs'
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
  it('rejects binary and oversize responses',async()=>{
    const fetchMock=vi.fn().mockResolvedValueOnce(ok({kind:'binary',size:10})).mockResolvedValueOnce(ok({kind:'text',content:'x'.repeat(100001),size:100001,mtimeMs:1}))
    vi.stubGlobal('fetch',fetchMock)
    const access=workspaceAccess(service,scope,path)
    await expect(access.read()).rejects.toThrow('binary')
    await expect(access.read()).rejects.toThrow('100 KB')
  })
})
