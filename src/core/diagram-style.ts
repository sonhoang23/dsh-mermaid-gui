import {ensureTextSize} from './workspace'
export const THEMES=['default','neutral','dark','forest','base','neo','neo-dark','redux','redux-dark','redux-color','redux-dark-color'] as const
export const LOOKS=['classic','neo','handDrawn'] as const
export const FONTS=['system','Arial','Georgia','monospace'] as const
export const CURVES=['linear','basis','step','monotoneX'] as const
export type DiagramStyle={theme:typeof THEMES[number];look:typeof LOOKS[number];font:typeof FONTS[number];curve:typeof CURVES[number];size:number;colors?:{primaryColor:string;primaryTextColor:string;primaryBorderColor:string;lineColor:string;secondaryColor:string;tertiaryColor:string;background:string}}
const prefix='%% dsh-mermaid-style-v1 '
export const DEFAULT_STYLE:DiagramStyle={theme:'default',look:'classic',font:'system',curve:'basis',size:16}
const keys=['primaryColor','primaryTextColor','primaryBorderColor','lineColor','secondaryColor','tertiaryColor','background'] as const
const record=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v)
const oneOf=<T extends string>(values:readonly T[],value:unknown):value is T=>typeof value==='string'&&values.includes(value as T)
export function checkedStyle(v:unknown):DiagramStyle{
  if(!record(v)||Object.keys(v).some(k=>!['theme','look','font','curve','size','colors'].includes(k))||!oneOf(THEMES,v.theme)||!oneOf(LOOKS,v.look)||!oneOf(FONTS,v.font)||!oneOf(CURVES,v.curve)||typeof v.size!=='number'||!Number.isInteger(v.size)||v.size<10||v.size>28)throw Error('Invalid diagram style.')
  const out:DiagramStyle={theme:v.theme,look:v.look,font:v.font,curve:v.curve,size:v.size}
  if(v.colors!==undefined){
    if(v.theme!=='base'||!record(v.colors)||Object.keys(v.colors).length!==keys.length||keys.some(k=>typeof (v.colors as Record<string,unknown>)[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(String((v.colors as Record<string,unknown>)[k]))))throw Error('Invalid diagram palette.')
    out.colors=Object.fromEntries(keys.map(k=>[k,String((v.colors as Record<string,unknown>)[k]).toLowerCase()])) as NonNullable<DiagramStyle['colors']>
  }
  return out
}
export function splitStyle(source:string):{body:string;style?:DiagramStyle}{
  const lines=source.split(/\r?\n/)
  const reserved=lines.filter(l=>l.trimStart().startsWith('%% dsh-mermaid-style-'))
  if(!reserved.length)return {body:source}
  if(reserved.length!==1||!lines[0].startsWith(prefix)||lines[0].length>1024)throw Error('Invalid or duplicate diagram style metadata.')
  const style=checkedStyle(JSON.parse(lines[0].slice(prefix.length)))
  return {body:source.slice(lines[0].length+(source[lines[0].length]==='\r'?2:source[lines[0].length]==='\n'?1:0)),style}
}
export function withStyle(source:string,style?:DiagramStyle):string{
  const {body}=splitStyle(source)
  const next=style?prefix+JSON.stringify(checkedStyle(style))+(source.includes('\r\n')?'\r\n':'\n')+body:body
  ensureTextSize(next);return next
}
const palette=(primaryColor:string,primaryTextColor:string,primaryBorderColor:string,secondaryColor:string,tertiaryColor:string,background='#ffffff'):DiagramStyle=>({...DEFAULT_STYLE,theme:'base',colors:{primaryColor,primaryTextColor,primaryBorderColor,lineColor:primaryBorderColor,secondaryColor,tertiaryColor,background}})
export const PRESETS:Record<string,DiagramStyle>={
  Ocean:palette('#e0f2fe','#0c4a6e','#0284c7','#bae6fd','#dbeafe'),
  Nordic:palette('#e2e8f0','#334155','#64748b','#f1f5f9','#cbd5e1'),
  Pastel:palette('#ede9fe','#594273','#a78bfa','#fbcfe8','#bbf7d0'),
  Cyberpunk:palette('#312e81','#ffffff','#22d3ee','#581c87','#164e63','#151329'),
  Sunset:palette('#ffedd5','#9a3412','#ea580c','#fef3c7','#fecaca'),
  Corporate:palette('#e5eef7','#16365c','#2563a0','#dbeafe','#e2e8f0'),
  Monochrome:palette('#f5f5f5','#171717','#737373','#e5e5e5','#d4d4d4'),
  Nature:palette('#ecfccb','#365314','#65a30d','#dcfce7','#fef9c3')
}
export function styleConfig(style?:DiagramStyle){
  if(!style)return {}
  const s=checkedStyle(style)
  const fontFamily=s.font==='system'?'Arial, sans-serif':s.font==='monospace'?'monospace':s.font
  return {theme:s.theme,look:s.look,fontFamily,fontSize:s.size,themeVariables:{fontFamily,fontSize:s.size+'px',...(s.colors??{}),...(s.colors&&s.colors.background==='#151329'?{darkMode:true}:{})},flowchart:{htmlLabels:false,curve:s.curve}}
}
