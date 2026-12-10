import type { BetterSidebarService } from 'dsh-better-sidebar'
import { ensureTextSize, isMermaidFile, validMtime, WorkspaceRenameContention } from '../core/workspace'
import type { WorkspaceAccess, Snapshot } from '../core/workspace'
import {isDiagramDocument,directChild,diagramFilename,createDiagramCopy} from '../core/workspace-navigation'
export interface Scope {sessionId:string;cwd?:string}
type ReadResult={kind:'text';content:string;mtimeMs?:number;size:number}|{kind:'binary'|'too-large';size:number}
// Better Sidebar v0.32.1 writeWorkspaceText reports failed temp-sibling
// replacement as a 400 fs-error. Do not retry other permission failures,
// revision conflicts, malformed envelopes or ambiguous network failures.
const renameContention=/^cannot write "[^\r\n]+": (?:EPERM|EBUSY): [^\r\n]+, rename '[^\r\n]+\.dsh-sidebar-tmp-[0-9a-f-]{36}\.tmp' -> '[^\r\n]+'$/i
async function envelope<T>(response:Response,write=false):Promise<T>{
  const result=await response.json().catch(()=>null) as {ok?:boolean;value?:T;error?:{code?:string;message?:string}}|null
  if(!response.ok||result?.ok!==true||result.value===undefined){
    const message=result?.error?.message
    if(write&&response.status===400&&result?.ok===false&&result.error?.code==='fs-error'&&typeof message==='string'&&renameContention.test(message))throw new WorkspaceRenameContention(message)
    throw new Error(typeof message==='string'?message:'HTTP '+response.status)
  }
  return result.value
}
/** Route contract follows dsh-uml / Better Sidebar 0.32.1.
 * All requests remain scoped to the originating DSH session. */
export function workspaceAccess(service:BetterSidebarService,scope:Scope,path:string):WorkspaceAccess{
  if(!isMermaidFile(path))throw Error('Expected a Mermaid file.')
  return workspaceTextAccess(service,scope,path)
}
/** Only the explicit Markdown fence editor uses this wider document allowlist. */
export function workspaceTextAccess(service:BetterSidebarService,scope:Scope,path:string):WorkspaceAccess{
  if(!scope.sessionId||!isDiagramDocument(path))throw new Error('Expected a scoped Mermaid or Markdown document.')
  const payload={sessionId:scope.sessionId,path,...(scope.cwd?{cwd:scope.cwd}:{})}
  return {
    async read(signal):Promise<Snapshot>{
      const value=await envelope<ReadResult>(await fetch(service.hostRouteUrl('sidebar/api/fs.read'),{
        method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal
      }))
      if(value.kind!=='text'||typeof value.content!=='string')throw new Error('File is binary or too large.')
      ensureTextSize(value.content)
      return {content:value.content,mtimeMs:validMtime(value.mtimeMs)?value.mtimeMs:undefined}
    },
    async write(content,expectedMtimeMs):Promise<number>{
      ensureTextSize(content)
      if(!validMtime(expectedMtimeMs))throw new Error('Invalid expected modification time.')
      const query=new URLSearchParams({...payload,expectedMtimeMs:String(expectedMtimeMs)})
      const value=await envelope<{mtimeMs?:number}>(await fetch(service.hostRouteUrl('sidebar/write?'+query.toString()),{
        method:'POST',headers:{'content-type':'text/plain; charset=utf-8'},body:content
      }),true)
      if(!validMtime(value.mtimeMs))throw new Error('Write status uncertain: missing new mtime. Reload to verify.')
      return value.mtimeMs
    }
  }
}

export interface WorkspaceEntry{name:string;path:string;isDir:boolean;hidden:boolean;isSymlink:boolean;broken:boolean}
async function call<T>(service:BetterSidebarService,scope:Scope,method:string,payload:object,signal?:AbortSignal):Promise<T>{
  if(!scope.sessionId)throw Error('No workspace session.')
  return envelope<T>(await fetch(service.hostRouteUrl('sidebar/api/'+method),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...payload,sessionId:scope.sessionId,...(scope.cwd?{cwd:scope.cwd}:{})}),signal}))
}
export async function workspaceRoot(service:BetterSidebarService,scope:Scope,signal?:AbortSignal):Promise<string>{
  const value=await call<{sessionId:string;cwd:string}>(service,scope,'session.cwd',{},signal)
  if(value.sessionId!==scope.sessionId||typeof value.cwd!=='string'||!value.cwd)throw Error('Workspace root unavailable.')
  return value.cwd
}
export async function workspaceEntries(service:BetterSidebarService,scope:Scope,parent:string,signal?:AbortSignal):Promise<{entries:WorkspaceEntry[];truncated:boolean}>{
  const result=await call<{entries:WorkspaceEntry[];truncated:boolean}>(service,scope,'fs.tree',{path:parent},signal)
  if(!Array.isArray(result.entries))throw Error('Invalid workspace listing.')
  const entries=result.entries.filter(e=>e&&typeof e.name==='string'&&typeof e.path==='string'&&typeof e.isDir==='boolean'&&e.isSymlink===false&&e.broken===false&&e.hidden===false&&directChild(parent,e.name,e.path)&&(e.isDir||isDiagramDocument(e.name)))
  return {entries:entries.slice(0,500),truncated:!!result.truncated||entries.length>500}
}
export async function saveWorkspaceCopy(service:BetterSidebarService,scope:Scope,parent:string,name:string,source:string):Promise<string>{
  diagramFilename(name);let created=''
  await createDiagramCopy({create:async filename=>{
    const value=await call<{path:string}>(service,scope,'fs.createFile',{path:parent,name:filename})
    if(typeof value.path!=='string'||!directChild(parent,filename,value.path))throw Error('Create result path unexpected. Check Files before retrying.')
    created=value.path;return workspaceAccess(service,scope,created)
  }},name,source)
  return created
}
