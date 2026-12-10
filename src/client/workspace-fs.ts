import type { BetterSidebarService } from 'dsh-better-sidebar'
import { ensureTextSize, isMermaidFile, validMtime } from '../core/workspace'
import type { WorkspaceAccess, Snapshot } from '../core/workspace'
export interface Scope {sessionId:string;cwd?:string}
type ReadResult={kind:'text';content:string;mtimeMs?:number;size:number}|{kind:'binary'|'too-large';size:number}
async function envelope<T>(response:Response):Promise<T>{
  const result=await response.json().catch(()=>null) as {ok?:boolean;value?:T;error?:{message?:string}}|null
  if(!response.ok||result?.ok!==true||result.value===undefined)throw new Error(result?.error?.message??('HTTP '+response.status))
  return result.value
}
/** Route contract follows dsh-uml / Better Sidebar 0.32.1.
 * All requests remain scoped to the originating DSH session. */
export function workspaceAccess(service:BetterSidebarService,scope:Scope,path:string):WorkspaceAccess{
  if(!scope.sessionId||!isMermaidFile(path))throw new Error('Expected a scoped Mermaid file (.mmd or .mermaid).')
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
      }))
      if(!validMtime(value.mtimeMs))throw new Error('Write status uncertain: missing new mtime. Reload to verify.')
      return value.mtimeMs
    }
  }
}
