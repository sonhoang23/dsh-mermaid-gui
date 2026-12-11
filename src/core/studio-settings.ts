import {clampPanelWidth,PANEL_LIMITS} from './panel-sizing'
import {DIAGRAMS} from './diagram-registry'
export interface StudioPreferences {
 version:1
 locale:'en'|'vi'
 theme:'host'|'light'|'dark'
 focusCanvas:boolean
 paletteWidth:number
 inspectorWidth:number
 horizontalInspector:boolean
 minimap:boolean
 snap:boolean
 favorites:string[]
}
export const PREFS_KEY='dsh-mermaid-gui:studio-preferences:v1'
export const defaultPreferences=():StudioPreferences=>({version:1,locale:'en',theme:'host',focusCanvas:false,paletteWidth:PANEL_LIMITS.palette.initial,inspectorWidth:PANEL_LIMITS.inspector.initial,horizontalInspector:false,minimap:false,snap:false,favorites:[]})
const kinds=new Set<string>(DIAGRAMS.filter(d=>d.template).map(d=>d.kind))
/** Only presentation preferences are accepted; never store paths, source, or drafts. */
export function normalizePreferences(input:unknown):StudioPreferences{
 const d=defaultPreferences()
 if(!input||typeof input!=='object'||Array.isArray(input))return d
 const v=input as Record<string,unknown>
 if(v.version!==1)return d
 return {version:1,locale:v.locale==='vi'?'vi':'en',theme:v.theme==='light'||v.theme==='dark'?v.theme:'host',
 focusCanvas:v.focusCanvas===true,paletteWidth:typeof v.paletteWidth==='number'?clampPanelWidth('palette',v.paletteWidth):d.paletteWidth,
 inspectorWidth:typeof v.inspectorWidth==='number'?clampPanelWidth('inspector',v.inspectorWidth):d.inspectorWidth,
 horizontalInspector:v.horizontalInspector===true,minimap:v.minimap===true,snap:v.snap===true,
 favorites:Array.isArray(v.favorites)?[...new Set(v.favorites.filter((x):x is string=>typeof x==='string'&&kinds.has(x)))].slice(0,kinds.size):[]}
}
export function parsePreferences(raw:string|null):StudioPreferences{
 if(!raw||raw.length>8192)return defaultPreferences()
 try{return normalizePreferences(JSON.parse(raw))}catch{return defaultPreferences()}
}
