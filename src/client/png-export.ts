import { rasterSize } from '../core/editor-helpers'
/** Accept only the locally rendered, sanitized SVG from renderer.ts. */
export async function svgToPng(svg:string):Promise<Blob>{
  const documentSvg=new DOMParser().parseFromString(svg,'image/svg+xml')
  const root=documentSvg.documentElement
  if(root.localName!=='svg'||documentSvg.querySelector('parsererror'))throw Error('Invalid rendered SVG.')
  const viewBox=(root.getAttribute('viewBox')??'').trim().split(/[\s,]+/).map(Number)
  const width=viewBox.length===4?viewBox[2]:Number(root.getAttribute('width'))
  const height=viewBox.length===4?viewBox[3]:Number(root.getAttribute('height'))
  const size=rasterSize(width,height)
  root.setAttribute('width',String(size.width));root.setAttribute('height',String(size.height))
  const xml=new XMLSerializer().serializeToString(root)
  const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}))
  try{
    const image=new Image()
    await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error('Unable to rasterize the rendered SVG.'));image.src=url})
    const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('Canvas is unavailable.')
    ctx.drawImage(image,0,0,size.width,size.height)
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed.')),'image/png'))
  }finally{URL.revokeObjectURL(url)}
}
