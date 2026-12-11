import {splitStyle} from './diagram-style'
import {ensureTextSize} from './workspace'
/** Conservative boundary: no configuration, interactive directives, remote/local resources or raw markup. */
export function assertRenderSafe(source:string):void{
  ensureTextSize(source)
  source=splitStyle(source).body
  if(/^\s*---|%%\s*\{|(?:https?|ftp|file|data|javascript|blob|mailto):|\/\/|<\s*\/?[a-z][^>]*>|\bclick\s+|\b(?:img|image)\s*:|\b(?:href|src|srcset)\s*[:=]|\burl\s*\(|@(?:import|font-face|namespace)\b|(?:-webkit-)?image-set\s*\(|(?:&?#(?:x0*3c|0*60)|&lt|#lt);/im.test(source)||
    /^\s*(?:style|classDef|linkStyle|UpdateElementStyle|UpdateRelStyle)\b.*\\/im.test(source)){
    throw Error('Preview disabled for configuration, HTML, URLs or interactive directives in untrusted source.')
  }
}
export function localSvgFragment(value:string):boolean{return /^#[A-Za-z0-9_.:-]+$/.test(value.trim())}
/** Only local SVG fragment URLs survive. Reject resource CSS and obfuscated syntax. */
export function assertStaticSvgCss(value:string):void{
  if(/[\\\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value))throw Error('Unsafe SVG CSS escape or control character.')
  const css=value.replace(/\/\*[\s\S]*?\*\//g,'')
  if(/@(?:import|font-face|namespace)\b|(?:-webkit-)?image-set\s*\(|\bexpression\s*\(|-moz-binding\b/i.test(css))throw Error('SVG CSS may load an external resource.')
  const rest=css.replace(/\burl\s*\(([^)]*)\)/gi,(_,arg:string)=>{
    const trimmed=arg.trim(),fragment=/^(['"])(.*)\1$/.test(trimmed)?trimmed.slice(1,-1):trimmed
    if(!localSvgFragment(fragment))throw Error('SVG URL must reference a local fragment.')
    return ''
  })
  if(/\burl\s*\(/i.test(rest))throw Error('Invalid SVG URL.')
}
