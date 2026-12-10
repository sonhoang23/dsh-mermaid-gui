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
/** Explicit host rejection before atomic replacement; not an ambiguous transport failure. */
export class WorkspaceRenameContention extends Error {
  constructor(message:string){super(message);this.name='WorkspaceRenameContention'}
}
const RENAME_RETRY_DELAYS=[100,250,500] as const
export class WorkspaceConflict extends Error {
  constructor(){super('File changed on disk. Export your draft, then reload or merge changes before saving.');this.name='WorkspaceConflict'}
}
/** Exact content comparison supplements the host's expectedMtimeMs write guard.
 * The host must enforce the guard; a client preflight alone is not atomic. */
export async function saveWorkspace(access:WorkspaceAccess,baseline:Snapshot,draft:string):Promise<Snapshot>{
  ensureTextSize(draft)
  if(!validMtime(baseline.mtimeMs))throw new Error('No reliable original modification time. Reload the file before saving.')
  for(let attempt=0;;attempt++){
    // Revalidate the exact original revision on every attempt. Never adopt a
    // newer revision automatically, even when the attempted draft matches it.
    const current=await access.read()
    if(current.mtimeMs!==baseline.mtimeMs||current.content!==baseline.content)throw new WorkspaceConflict()
    let mtimeMs:number
    try{mtimeMs=await access.write(draft,baseline.mtimeMs)}
    catch(error){
      if(!(error instanceof WorkspaceRenameContention))throw error
      if(attempt>=RENAME_RETRY_DELAYS.length)throw new Error('File could not be replaced after 4 attempts. It may be locked or read-only. Your draft is retained; close other editors or check file permissions, then Save again or use Export MMD / Save As. '+error.message)
      await new Promise<void>(resolve=>setTimeout(resolve,RENAME_RETRY_DELAYS[attempt]))
      continue
    }
    if(!validMtime(mtimeMs))throw new Error('Write result has no reliable modification time. Reload to check the file before saving again.')
    return {content:draft,mtimeMs}
  }
}
