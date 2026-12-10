import {ensureTextSize,validMtime,WorkspaceConflict} from './workspace'
import type {Snapshot} from './workspace'
import {sourceDiff} from './diagram-candidate'
export type MergeResult={kind:'unchanged'|'identical'|'one-side'|'disjoint';source:string}|{kind:'overlap'}
export interface ConflictReview {
  readonly original:Readonly<Snapshot>
  readonly disk:Readonly<Snapshot>
  readonly draft:string
  readonly revision:number
  readonly merge:Readonly<MergeResult>
}
const split=(s:string)=>s.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g)??[]
export const sameSnapshot=(a:Snapshot,b:Snapshot)=>a.mtimeMs===b.mtimeMs&&a.content===b.content
/** Conservative merge of two contiguous line-level change spans. No conflict markers or hidden deletion. */
export function mergeWorkspaceText(original:string,disk:string,draft:string):MergeResult{
  ensureTextSize(original);ensureTextSize(disk);ensureTextSize(draft)
  if(original===disk&&original===draft)return {kind:'unchanged',source:original}
  if(disk===draft)return {kind:'identical',source:disk}
  if(disk===original)return {kind:'one-side',source:draft}
  if(draft===original)return {kind:'one-side',source:disk}
  const lines=split(original)
  const patch=(text:string)=>{const d=sourceDiff(original,text);return {start:d.unchangedPrefix,end:lines.length-d.unchangedSuffix,added:d.added}}
  const a=patch(disk),b=patch(draft),[first,second]=[a,b].sort((x,y)=>x.start-y.start)
  // Insertions at the same or touching boundary are ambiguous; require manual resolution.
  if(first.end>second.start||first.end===second.start&&(first.start===first.end||second.start===second.end))return {kind:'overlap'}
  const result=lines.slice(0,first.start).join('')+first.added+lines.slice(first.end,second.start).join('')+second.added+lines.slice(second.end).join('')
  ensureTextSize(result);return {kind:'disjoint',source:result}
}
const reviews=new WeakSet<object>()
export function prepareConflict(original:Snapshot,disk:Snapshot,draft:string,revision:number):ConflictReview{
  if(!validMtime(original.mtimeMs)||!validMtime(disk.mtimeMs)||!Number.isSafeInteger(revision)||revision<0)throw Error('Reliable file and draft revisions are required.')
  const result:ConflictReview=Object.freeze({original:Object.freeze({...original}),disk:Object.freeze({...disk}),draft,revision,merge:Object.freeze(mergeWorkspaceText(original.content,disk.content,draft))})
  reviews.add(result);return result
}
/** Adopt a user-chosen draft against a fresh read, never write to the host. */
export function resolveConflict(review:ConflictReview,original:Snapshot,currentDisk:Snapshot,currentDraft:string,revision:number,chosen:string,confirmed:boolean):{baseline:Snapshot;draft:string}{
  if(!confirmed||!reviews.has(review))throw Error('Explicit reviewed resolution required.')
  if(!sameSnapshot(review.original,original)||review.draft!==currentDraft||review.revision!==revision)throw Error('Local draft or baseline changed; reopen conflict review.')
  if(!sameSnapshot(review.disk,currentDisk))throw new WorkspaceConflict()
  ensureTextSize(chosen)
  return {baseline:{...currentDisk},draft:chosen}
}
