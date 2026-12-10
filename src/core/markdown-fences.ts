import {ensureTextSize,validMtime,WorkspaceConflict} from './workspace'
import type {Snapshot} from './workspace'
type Line={text:string;eol:string;start:number;end:number}
export interface MermaidFence {
  id:string
  openingLine:number
  bodyStart:number
  bodyEnd:number
  closingLine:number
  marker:string
  indentation:string
  eol:string
  source:string
}
function linesOf(text:string):Line[]{
  const lines:Line[]=[];let start=0
  for(const m of text.matchAll(/\r\n|\r|\n/g)){
    const at=m.index!,end=at+m[0].length
    lines.push({text:text.slice(start,at),eol:m[0],start,end});start=end
  }
  if(start<text.length)lines.push({text:text.slice(start),eol:'',start,end:text.length})
  return lines
}
const opening=/^( {0,3})(\x60{3,}|~{3,})(.*)$/
function closes(text:string,marker:string):boolean{
  const m=/^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(text)
  return !!m&&m[1][0]===marker[0]&&m[1].length>=marker.length
}
function unindent(text:string,n:number):string{
  let count=0;while(count<n&&text[count]===' ')count++
  return text.slice(count)
}
/** Intentionally bounded top-level Markdown scanner, not a full CommonMark parser.
 * Skip opaque non-Mermaid fences; do not expose unclosed fences or attributes.
 * Fail closed on raw HTML blocks and unsupported frontmatter to avoid treating
 * embedded fence-looking text as an editable diagram. No filesystem operations. */
export function indexMermaidFences(markdown:string):MermaidFence[]{
  ensureTextSize(markdown)
  const lines=linesOf(markdown),result:MermaidFence[]=[]
  let start=0
  if(lines[0]?.text.replace(/^\uFEFF/,'')==='---'){
    const end=lines.findIndex((l,i)=>i>0&&/^(?:---|\.\.\.)[ \t]*$/.test(l.text))
    if(end<0)throw Error('Unclosed or ambiguous Markdown frontmatter.')
    start=end+1
  }
  for(let i=start;i<lines.length;i++){
    const raw=i===0?lines[i].text.replace(/^\uFEFF/,''):lines[i].text
    if(/^ {0,3}(?:>|(?:[-+*]|\d{1,9}[.)])[ \t]+)|^\t/.test(raw))throw Error('Markdown containers require a full parser; fence editing is unavailable.')
    if(/^ {0,3}<(?:[A-Za-z/!?])/.test(raw))throw Error('Raw HTML blocks require a Markdown parser; fence editing is unavailable.')
    const m=opening.exec(raw)
    if(!m||m[2][0]==='\x60'&&m[3].includes('\x60'))continue
    const [_,indentation,marker,info]=m,begin=i
    let end=i+1
    while(end<lines.length&&!closes(lines[end].text,marker))end++
    if(end===lines.length)break
    if(info.trim()==='mermaid'&&lines[begin].eol){
      if(result.length>=200)throw Error('Too many Mermaid fences.')
      const bodyStart=lines[begin].end,bodyEnd=lines[end].start
      const source=lines.slice(begin+1,end).map(l=>unindent(l.text,indentation.length)+l.eol).join('')
      result.push({id:'fence:'+lines[begin].start+':'+bodyEnd,openingLine:begin+1,bodyStart,bodyEnd,closingLine:end+1,marker,indentation,eol:lines[begin].eol,source})
    }
    i=end
  }
  return result
}
/** Exact snapshot and revision required; offsets are recomputed from the baseline.
 * Returns only a proposed document. Caller must enforce atomic host write guards. */
export function replaceMermaidFence(current:Snapshot,baseline:Snapshot,fenceId:string,draft:string):string{
  if(!validMtime(baseline.mtimeMs))throw Error('No reliable original Markdown revision.')
  if(current.content!==baseline.content||current.mtimeMs!==baseline.mtimeMs)throw new WorkspaceConflict()
  const fence=indexMermaidFences(baseline.content).find(f=>f.id===fenceId)
  if(!fence)throw Error('Selected Mermaid fence is missing.')
  ensureTextSize(draft)
  if(draft===fence.source)return baseline.content
  const lines=linesOf(draft)
  const body=lines.map(l=>{
    const text=fence.indentation+l.text
    if(closes(text,fence.marker))throw Error('Draft would close its containing Markdown fence. Use a longer fence in the original Markdown first.')
    return text+fence.eol
  }).join('')
  const next=baseline.content.slice(0,fence.bodyStart)+body+baseline.content.slice(fence.bodyEnd)
  ensureTextSize(next)
  // Reindex to verify the replacement did not alter fence boundaries or other blocks.
  const after=indexMermaidFences(next)
  const replaced=after.find(f=>f.openingLine===fence.openingLine)
  if(!replaced||replaced.bodyStart!==fence.bodyStart||replaced.bodyEnd!==fence.bodyStart+body.length||replaced.marker!==fence.marker)throw Error('Markdown fence boundary changed.')
  return next
}
