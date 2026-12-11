import {readDesign,withDesign} from './diagram-design'
import {splitStyle,withStyle} from './diagram-style'
import {readDiagram,writeDiagram} from './diagram-registry'
import {assertRenderSafe} from './render-policy'
import {ensureTextSize} from './workspace'
export interface DraftScope {documentId:string;revision:number;source:string}
export interface SourceDiff {unchangedPrefix:number;unchangedSuffix:number;removed:string;added:string}
const reviewed=new WeakSet<object>()
export interface ReviewedCandidate {
  readonly version:1
  readonly base:Readonly<DraftScope>
  readonly source:string
  readonly diff:Readonly<SourceDiff>
  readonly svg:string
  readonly sourceOnly:boolean
  readonly kindChanged:boolean
}
function lines(s:string):string[]{return s.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g)??[]}
/** Exact changed span, not a minimal edit script. Preserves EOL and whitespace. */
export function sourceDiff(before:string,after:string):SourceDiff{
  ensureTextSize(before);ensureTextSize(after)
  const a=lines(before),b=lines(after)
  let prefix=0,suffix=0
  while(prefix<a.length&&prefix<b.length&&a[prefix]===b[prefix])prefix++
  while(suffix<a.length-prefix&&suffix<b.length-prefix&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++
  return {unchangedPrefix:prefix,unchangedSuffix:suffix,removed:a.slice(prefix,a.length-suffix).join(''),added:b.slice(prefix,b.length-suffix).join('')}
}
export function formatCandidate(source:string):string{
  assertRenderSafe(source)
  const parsed=readDiagram(source)
  if(!parsed.ok)throw Error('Formatting unavailable for source-only syntax. Original source is preserved.')
  return withDesign(withStyle(writeDiagram(parsed.kind,parsed.ir),splitStyle(source).style),readDesign(source))
}
/** Only the verified local renderer is supplied by the caller. No host writes. */
export async function reviewCandidate(base:DraftScope,source:string,render:(source:string)=>Promise<string>):Promise<ReviewedCandidate>{
  if(!base.documentId||!Number.isSafeInteger(base.revision)||base.revision<0)throw Error('Invalid draft scope.')
  const snapshot=Object.freeze({...base})
  ensureTextSize(snapshot.source);assertRenderSafe(source)
  if(!source.trim())throw Error('Candidate is empty.')
  if(snapshot.source===source)throw Error('Candidate is unchanged.')
  const diff=Object.freeze(sourceDiff(snapshot.source,source)),parsed=readDiagram(source),previous=readDiagram(snapshot.source)
  const svg=await render(source)
  if(!svg)throw Error('Candidate has no valid preview.')
  const result:ReviewedCandidate=Object.freeze({version:1,base:snapshot,source,diff,svg,sourceOnly:!parsed.ok,kindChanged:parsed.kind!==previous.kind})
  reviewed.add(result);return result
}
export function candidateSource(candidate:ReviewedCandidate,current:DraftScope,confirmed:boolean):string{
  if(!confirmed)throw Error('Explicit confirmation required.')
  if(!reviewed.has(candidate))throw Error('Candidate was not produced by local review.')
  if(candidate.base.documentId!==current.documentId||candidate.base.revision!==current.revision||candidate.base.source!==current.source)throw Error('Draft changed since review. Start a new review.')
  return candidate.source
}
