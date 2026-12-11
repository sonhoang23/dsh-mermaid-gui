import {emptyDesign,nodeSize,nodeSizes,connectorPath,connectorSides,connectorAnchor} from './diagram-design'
import type {DiagramDesign} from './diagram-design'
import {computeLayout} from './dagre'
import {reconcilePositions} from './layout-memory'
import type {LayoutMemory} from './layout-memory'
import type {MermaidIR,IRNode} from './ir-types'
import {groupFrames} from './group-frames'
import {canvasAppearance} from './diagram-style'
import type {DiagramStyle} from './diagram-style'

const esc=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
const color=(v:string|undefined,fallback:string)=>v&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback
const num=(v:number)=>Math.round(v*1000)/1000
const polygon:Partial<Record<IRNode['shape'],string>>={rhombus:'80,1 159,30 80,59 1,30',hexagon:'20,1 140,1 159,30 140,59 20,59 1,30',asymmetric:'1,1 138,1 159,30 138,59 1,59',parallelogram:'18,1 159,1 142,59 1,59',parallelogram_alt:'1,1 142,1 159,59 18,59',trapezoid:'20,1 140,1 159,59 1,59',trapezoid_alt:'1,1 159,1 140,59 20,59'}
function shape(node:IRNode,look:string):string{
  if(polygon[node.shape])return '<polygon points="'+polygon[node.shape]+'"/>'
  if(node.shape==='circle')return '<circle cx="80" cy="30" r="28"/>'
  if(node.shape==='cylinder')return '<path d="M1 10 Q80 -7 159 10 V50 Q80 67 1 50 Z"/><path d="M1 10 Q80 27 159 10" fill="none"/>'
  if(node.shape==='subroutine')return '<rect x="1" y="1" width="158" height="58" rx="4"/><path d="M14 1V59M146 1V59" fill="none"/>'
  const radius=node.shape==='stadium'?30:node.shape==='round'?14:look==='neo'||look==='handDrawn'?9:5
  return '<rect x="1" y="1" width="158" height="58" rx="'+radius+'"/>'
}
function labelLines(label:string,limit:number):string[]{
  const out:string[]=[];let line=''
  for(const word of label.split(/\s+/)){
    const pieces=Array.from(word)
    while(pieces.length>limit){
      if(line){out.push(line);line=''}
      out.push(pieces.splice(0,limit).join(''))
    }
    const tail=pieces.join('')
    if(!tail)continue
    if(line&&Array.from(line+' '+tail).length>limit){out.push(line);line=tail}else line+=(line?' ':'')+tail
  }
  if(line)out.push(line)
  return out
}
function labelText(label:string,x:number,y:number,size:number,ink:string,maxWidth=146,align:'left'|'center'|'right'='center'):string{
  const lines=labelLines(label,Math.max(4,Math.floor(maxWidth/(size*.65))))
  x+=align==='left'?-maxWidth/2:align==='right'?maxWidth/2:0
  const step=size*1.15
  return '<text x="'+num(x)+'" y="'+num(y-(lines.length-1)*step/2+size*.34)+'" fill="'+ink+'" stroke="none" font-size="'+size+'" text-anchor="'+(align==='left'?'start':align==='right'?'end':'middle')+'">'+lines.map((line,i)=>'<tspan x="'+num(x)+'" dy="'+(i?num(step):0)+'">'+esc(line)+'</tspan>').join('')+'</text>'
}
/** Static SVG for the editable subset, using exactly the canvas world positions.
 * No DOM snapshot, HTML labels, imported CSS or untrusted markup. */
export function renderFlowchartPreview(ir:MermaidIR,memory:LayoutMemory,style?:DiagramStyle,design:DiagramDesign=emptyDesign()):string{
  if(!ir.nodes.length)throw Error('No flowchart nodes to preview.')
  const appearance=canvasAppearance(style)
  const fill=appearance?.primaryColor??'#ececff',ink=appearance?.primaryTextColor??'#222222',border=appearance?.primaryBorderColor??'#9370db',line=appearance?.lineColor??'#333333',background=appearance?.background??'#ffffff',secondary=appearance?.secondaryColor??'#ffffde'
  const font=appearance?.font??'Arial, sans-serif',size=appearance?.size??13,look=appearance?.look??'classic'
  const pos=reconcilePositions(memory,ir.direction,computeLayout(ir.nodes,ir.edges,ir.subgraphs,ir.direction,undefined,nodeSizes(design)))
  const frames=groupFrames(ir,ir.nodes.map(n=>({id:n.id,position:pos[n.id]})),design)
  const obstacles=ir.nodes.map(n=>({id:n.id,...pos[n.id],...nodeSize(design,n.id)}))
  const routeFor=(e:MermaidIR['edges'][number])=>{const ed=design.edges[e.id],as=nodeSize(design,e.source),bs=nodeSize(design,e.target),sides=connectorSides(ir.direction,ed),a=connectorAnchor({...pos[e.source],...as},sides.source),b=connectorAnchor({...pos[e.target],...bs},sides.target);return connectorPath(a.x,a.y,b.x,b.y,sides.source==='left'||sides.source==='right',ed?.route??(style?.curve==='linear'?'straight':style?.curve==='step'?'orthogonal':'curve'),ed?.offset,ed?.waypoints,ed?.route==='avoid'?obstacles.filter(o=>o.id!==e.source&&o.id!==e.target):[])}
  const routes=new Map(ir.edges.map(e=>[e.id,routeFor(e)]))
  const rects=[...ir.nodes.map(n=>({...pos[n.id],...nodeSize(design,n.id)})),...frames,...design.annotations,...Array.from(routes.values()).flatMap(r=>r.points.map(p=>({...p,width:0,height:0})))]
  const minX=Math.min(...rects.map(r=>r.x))-36,minY=Math.min(...rects.map(r=>r.y))-36
  const width=Math.max(...rects.map(r=>r.x+r.width))-minX+36,height=Math.max(...rects.map(r=>r.y+r.height))-minY+36
  if(![minX,minY,width,height].every(Number.isFinite)||width<=0||height<=0||width>2_100_000||height>2_100_000)throw Error('Flowchart layout is outside the preview bounds.')
  const groups=frames.map(g=>{const d=design.groups[g.id];return '<g><rect x="'+num(g.x)+'" y="'+num(g.y)+'" width="'+num(g.width)+'" height="'+num(g.height)+'" rx="'+(d?.radius??8)+'" fill="'+(d?.fill??secondary)+'" fill-opacity="'+(d?.fill?1:.2)+'" stroke="'+(d?.stroke??border)+'" stroke-width="'+(d?.strokeWidth??1.5)+'" stroke-dasharray="6 4"/>'+labelText(g.label,g.x+g.width/2,g.y+14,12,d?.ink??ink,g.width-12)+'</g>'}).join('')
  const edgeColors=Array.from(new Set(ir.edges.map(e=>design.edges[e.id]?.color??line)))
  const edges=ir.edges.map(e=>{
    const a=pos[e.source],b=pos[e.target];if(!a||!b)return ''
    const ed=design.edges[e.id],route=routes.get(e.id)!

    const mx=route.x,my=route.y
    const marker=e.head==='arrow'?' marker-end="url(#studio-arrow-'+edgeColors.indexOf(ed?.color??line)+')"':e.head==='circle'?' marker-end="url(#studio-circle)"':e.head==='cross'?' marker-end="url(#studio-cross)"':''
    return '<g>'+(route.blocked?'<title>Automatic route unresolved; adjust ports or manual waypoints.</title>':'')+'<path d="'+route.d+'" fill="none" stroke="'+(ed?.color??line)+'" stroke-width="'+(ed?.width??(e.style==='thick'?3:1.5))+'"'+(ed?.dash==='dashed'?' stroke-dasharray="8 5"':ed?.dash==='dotted'?' stroke-dasharray="2 4"':ed?.dash==='solid'?'':e.style==='dotted'?' stroke-dasharray="5 4"':'')+marker+'/>'+(e.label?labelText(e.label,mx,my-8,Math.min(size,14),ed?.labelColor??ink,180):'')+'</g>'
  }).join('')
  const nodes=ir.nodes.map(n=>{
    const p=pos[n.id],nd=design.nodes[n.id],ns=nodeSize(design,n.id),cls=ir.classes?.find(c=>c.name===n.className)
    const nodeFill=color(nd?.fill??n.color??cls?.fill,fill),nodeBorder=color(nd?.stroke??n.borderColor??cls?.stroke,border)
    const maxWidth=ns.width*(n.shape==='circle'?.3:n.shape==='rhombus'?.65:.91)
    // Fit the full label rather than dropping or clipping long text.
    let fitted=Math.min(nd?.fontSize??size,n.shape==='circle'?12:n.shape==='rhombus'?16:40)
    while(fitted>5&&labelLines(n.label,Math.max(4,Math.floor(maxWidth/(fitted*.65)))).length*fitted*1.15> (ns.height*(n.shape==='rhombus'?.5:.8)))fitted--
    const rectShape=n.shape==='rect'||n.shape==='round'||n.shape==='stadium'
    const geometry=rectShape&&nd?.radius!==undefined?'<rect x="1" y="1" width="'+(ns.width-2)+'" height="'+(ns.height-2)+'" rx="'+nd.radius+'"/>':'<g transform="scale('+(ns.width/160)+' '+(ns.height/60)+')">'+shape(n,look)+'</g>'
    return '<g data-node-id="'+esc(n.id)+'" transform="translate('+num(p.x)+' '+num(p.y)+')"><title>'+esc(n.label)+'</title><g fill="'+nodeFill+'" stroke="'+nodeBorder+'" stroke-width="'+(nd?.strokeWidth??(look==='handDrawn'?2:1.5))+'">'+geometry+'</g>'+labelText(n.label,ns.width/2,ns.height/2,fitted,nd?.ink??ink,maxWidth,nd?.align)+'</g>'
  }).join('')
  const arrowDefs=edgeColors.map((c,i)=>'<marker id="studio-arrow-'+i+'" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="'+c+'"/></marker>').join('')
  const annotations=design.annotations.map(a=>'<g data-annotation-id="'+esc(a.id)+'">'+(a.kind==='divider'?'<path d="M'+a.x+' '+(a.y+a.height/2)+' H'+(a.x+a.width)+'" stroke="'+a.stroke+'" stroke-width="2"/>':(a.kind==='text'?'':'<rect x="'+a.x+'" y="'+a.y+'" width="'+a.width+'" height="'+a.height+'" rx="3" fill="'+a.fill+'" stroke="'+a.stroke+'"/>')+labelText(a.text,a.x+a.width/2,a.y+a.height/2,a.fontSize,a.ink,a.width-12))+'</g>').join('')
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[minX,minY,width,height].map(num).join(' ')+'" width="'+num(width)+'" height="'+num(height)+'" font-family="'+esc(font)+'"><defs>'+arrowDefs+'<marker id="studio-circle" markerWidth="8" markerHeight="8" refX="4" refY="4"><circle cx="4" cy="4" r="3" fill="'+background+'" stroke="'+line+'"/></marker><marker id="studio-cross" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto"><path d="M1 1 L7 7 M7 1 L1 7" fill="none" stroke="'+line+'"/></marker></defs><rect x="'+num(minX)+'" y="'+num(minY)+'" width="'+num(width)+'" height="'+num(height)+'" fill="'+background+'"/>'+groups+edges+nodes+annotations+'</svg>'
}
