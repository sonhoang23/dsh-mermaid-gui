/** Workspace paths are supplied by the host, not by diagram source. */
export const isMermaidFile=(path:string)=>/\.(mmd|mermaid)$/i.test(path)
export const MAX_SOURCE_BYTES=100_000
export interface Snapshot {content:string;mtimeMs?:number}
export interface WorkspaceAccess {
  read(signal?:AbortSignal):Promise<Snapshot>
  write(content:string,expectedMtimeMs:number):Promise<number>
}
export function ensureTextSize(content:string):void {
  if(new TextEncoder().encode(content).length>MAX_SOURCE_BYTES)throw new Error('File exceeds 100 KB.')
}
export function validMtime(mtime:unknown):mtime is number {
  return typeof mtime==='number'&&Number.isFinite(mtime)&&mtime>=0
}
export class WorkspaceConflict extends Error {
  constructor(){super('File changed on disk. Export your draft, then reload or merge changes before saving.');this.name='WorkspaceConflict'}
}
/** Exact content comparison supplements the host's expectedMtimeMs write guard.
 * The host must enforce the guard; a client preflight alone is not atomic. */
export async function saveWorkspace(access:WorkspaceAccess,baseline:Snapshot,draft:string):Promise<Snapshot>{
  ensureTextSize(draft)
  if(!validMtime(baseline.mtimeMs))throw new Error('No reliable original modification time. Reload the file before saving.')
  const current=await access.read()
  if(current.mtimeMs!==baseline.mtimeMs||current.content!==baseline.content)throw new WorkspaceConflict()
  const mtimeMs=await access.write(draft,baseline.mtimeMs)
  if(!validMtime(mtimeMs))throw new Error('Write result has no reliable modification time. Reload to check the file before saving again.')
  return {content:draft,mtimeMs}
}
