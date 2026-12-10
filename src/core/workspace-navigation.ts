import {ensureTextSize,isMermaidFile,validMtime,saveWorkspace} from './workspace'
import type {WorkspaceAccess,Snapshot} from './workspace'
export const isMarkdownFile=(path:string)=>/\.(md|markdown)$/i.test(path)
export const isDiagramDocument=(path:string)=>isMermaidFile(path)||isMarkdownFile(path)
/** Single portable filename, never an arbitrary path or Windows device. */
export function diagramFilename(name:string):string{
  if(name!==name.trim()||name.length>120||!isMermaidFile(name)||!/^[\p{L}\p{M}\p{N}_][\p{L}\p{M}\p{N} ._-]*$/u.test(name)||/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(name))throw Error('Use a single .mmd or .mermaid filename (no paths or reserved names).')
  return name
}
export function childName(name:string):boolean{return !!name&&name!=='.'&&name!=='..'&&!/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(name)&&!/[. ]$/.test(name)}
export function pathKey(path:string):string{
  const p=path.replace(/\\/g,'/').replace(/\/+$/,'')
  return /^[A-Za-z]:|^\/\//.test(p)?p.toLowerCase():p
}
export function directChild(parent:string,name:string,path:string):boolean{
  return childName(name)&&pathKey(parent.replace(/[\\/]+$/,'')+'/'+name)===pathKey(path)
}
export interface CreateCopyOps{create(name:string):Promise<WorkspaceAccess>}
export class CopyIncomplete extends Error{
  constructor(name:string,reason:unknown){super('New file '+name+' may have been created, but saving could not be confirmed. Check Files; your original draft is unchanged. '+String(reason instanceof Error?reason.message:reason));this.name='CopyIncomplete'}
}
/** Exclusive empty create followed by the existing guarded save. No rollback delete. */
export async function createDiagramCopy(ops:CreateCopyOps,name:string,source:string):Promise<Snapshot>{
  diagramFilename(name);ensureTextSize(source)
  const access=await ops.create(name)
  try{
    const baseline=await access.read()
    if(baseline.content!==''||!validMtime(baseline.mtimeMs))throw Error('New file is no longer empty or has no reliable revision.')
    if(source==='')return baseline
    const saved=await saveWorkspace(access,baseline,source)
    const actual=await access.read()
    if(actual.mtimeMs!==saved.mtimeMs||actual.content.replace(/\r\n/g,'\n')!==source.replace(/\r\n/g,'\n'))throw Error('Saved copy could not be verified.')
    return actual
  }catch(err){throw new CopyIncomplete(name,err)}
}
