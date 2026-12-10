import DOMPurify from 'dompurify'
import {assertStaticSvgCss,localSvgFragment} from '../core/render-policy'
/** Sanitize and inspect an inert fragment before serializing the static SVG.
 * Generated CSS and reference attributes are checked separately from DOMPurify's tag/attribute filter. */
export function sanitizeStaticSvg(svg:string):string{
  const fragment=DOMPurify.sanitize(svg,{RETURN_DOM_FRAGMENT:true,USE_PROFILES:{svg:true,svgFilters:true},
    FORBID_TAGS:['foreignObject','a','image','script','iframe','object','embed','link','animate','animateMotion','animateTransform','set','feImage'],
    FORBID_ATTR:['src','srcset','xml:base']})
  if(!fragment)throw Error('SVG sanitization returned no fragment.')
  const root=fragment.firstElementChild
  if(fragment.children.length!==1||!root||root.localName!=='svg'||root.namespaceURI!=='http://www.w3.org/2000/svg')throw Error('Renderer did not return a standalone SVG.')
  for(const element of [root,...root.querySelectorAll('*')]){
    if(element.localName==='style')assertStaticSvgCss(element.textContent??'')
    for(const attr of [...element.attributes]){
      const name=attr.name.toLowerCase()
      if(name==='href'||name==='xlink:href'){
        if(!localSvgFragment(attr.value))throw Error('SVG link must reference a local fragment.')
      }else if(name==='style'||/\burl\s*\(/i.test(attr.value))assertStaticSvgCss(attr.value)
    }
  }
  return new XMLSerializer().serializeToString(root)
}
