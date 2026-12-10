/** Pure editor/export helpers. No browser, host or network dependency. */
export function markdownFence(source:string):string{
  let length=3
  for(const match of source.matchAll(/`+/g))length=Math.max(length,match[0].length+1)
  const fence='`'.repeat(length)
  return fence+'mermaid\n'+source+(source.endsWith('\n')?'':'\n')+fence+'\n'
}
export function lineRange(source:string,line:number):{start:number;end:number}|null{
  if(!Number.isInteger(line)||line<1)return null
  let start=0
  for(let n=1;n<line;n++){
    const next=source.indexOf('\n',start)
    if(next<0)return null
    start=next+1
  }
  const next=source.indexOf('\n',start)
  let end=next<0?source.length:next
  if(end>start&&source[end-1]==='\r')end--
  return {start,end}
}
/** Only navigate to a line explicitly identified by the renderer. */
export function diagnosticLine(message:string,source:string):number|null{
  const match=/\b(?:parse error on line|error on line|line)\s+(\d+)\b/i.exec(message)
  if(!match)return null
  const line=Number(match[1])
  return lineRange(source,line)?line:null
}
export function rasterSize(width:number,height:number):{width:number;height:number}{
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('SVG has invalid dimensions.')
  const scale=Math.min(2,4096/width,4096/height)
  return {width:Math.max(1,Math.min(4096,Math.round(width*scale))),height:Math.max(1,Math.min(4096,Math.round(height*scale)))}
}
