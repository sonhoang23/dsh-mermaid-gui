import type { ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { Studio } from './studio'
import type { BetterSidebarService, FileViewerProps, TabComponentProps } from 'dsh-better-sidebar'
import { WorkspaceStudio } from './workspace-studio'
import { isMermaidFile } from '../core/workspace'

const ID = 'dsh-mermaid-gui'
const KEY = ID + ':native'
export const inject: string[] = []
interface NativeProps { useTabInfo: () => { tab: { id: string; visible: boolean } } }
interface Tabs {
  register(descriptor: {
    id: string; kind: string; keepMounted: boolean; priority: 'extension'
    title: (address: string) => string
    guide: { id: string; title: () => string; description: () => string; order: number }[]
  }): () => void
}
interface Slots {
  inject(name: string, cb: () => () => void): () => void
  register(descriptor: { name: string; key: string; inject: (sessionId: string) => object },
    component: (props: NativeProps) => ReactNode): () => void
}
function NativeStudio({ useTabInfo }: NativeProps) {
  const { tab } = useTabInfo()
  return <div style={{height:'100%',minHeight:0}}><Studio key={tab.id} visible={tab.visible} /></div>
}
const FILE_TAB=ID+':file'
const fileName=(path:string)=>path.split(/[\\/]/).pop()??path
const icon=()=> <span role="img" aria-label="Mermaid">◇</span>
function registerSidebar(service:BetterSidebarService):()=>void{
  const disposers:Array<()=>void>=[]
  const open=(path:string,sessionId:string)=>service.openTab({type:FILE_TAB,id:FILE_TAB+':'+path,title:'Mermaid: '+fileName(path),path},{sessionId})
  const viewer=(props:FileViewerProps):ReactNode=>{
    if(props.largeFile||props.content===undefined)return <p role="status">Mermaid file is too large or not text.</p>
    return <WorkspaceStudio key={props.scope.sessionId+':'+(props.scope.cwd??'')+':'+props.path}
      path={props.path} scope={props.scope} service={service} visible={props.visible}
      onToolbarState={props.onToolbarState} onToolbarControls={props.onToolbarControls}/>
  }
  try{
    disposers.push(service.registerFileViewer({id:ID+':viewer',title:'Mermaid Diagram',icon,
      exts:['mmd','mermaid'],priority:100,fetchStrategy:'fsRead',component:viewer}))
    disposers.push(service.registerTab({id:FILE_TAB,title:'Mermaid Studio',description:'Edit workspace Mermaid files',
      icon,hidden:true,dedupeKey:tab=>tab.path,component:(props:TabComponentProps)=>props.tab.path?
        <WorkspaceStudio key={props.scope.sessionId+':'+(props.scope.cwd??'')+':'+props.tab.path} path={props.tab.path} scope={props.scope} service={service}/>:
        <p>Select a Mermaid file in Files.</p>}))
    disposers.push(service.registerFileAction({id:ID+':open-file',label:'Open in Mermaid Studio',icon,order:51,
      when:row=>!row.isDir&&Boolean(row.sessionId)&&isMermaidFile(row.path),
      run:row=>{if(row.sessionId)open(row.path,row.sessionId)}}))
    disposers.push(service.registerTabAction({id:ID+':open-tab',label:'Mermaid',title:'Open in Mermaid Studio',icon,order:51,
      when:tab=>!tab.isDir&&tab.tabType==='editor'&&isMermaidFile(tab.path),
      run:tab=>{open(tab.path,tab.sessionId)}}))
  }catch(error){disposers.reverse().forEach(dispose=>dispose());throw error}
  return ()=>{disposers.reverse().forEach(dispose=>dispose())}
}
export function apply(ctx: Context): void {
  ctx.effect(() => {
    const seat = ctx.inject(['sidebarRightTabs'], injected => {
      const tabs = (injected as unknown as { get(name: string): unknown }).get('sidebarRightTabs') as Tabs | undefined
      if (!tabs) return
      const slots = (ctx as unknown as { slots: Slots }).slots
      const disposeTab = tabs.register({
        id: KEY, kind: ID, keepMounted: true, priority: 'extension',
        title: () => 'Mermaid Studio',
        guide: [{ id: KEY, title: () => 'Mermaid Studio', description: () => 'Visual Mermaid editing', order: 71 }],
      })
      try {
        const disposeSlot = slots.inject('sidebar.right.pane.tab', () => slots.register({
          name: 'sidebar.right.pane.tab', key: KEY, inject: () => ({}),
        }, NativeStudio))
        return () => { disposeSlot(); disposeTab() }
      } catch (error) { disposeTab(); throw error }
    })
    return () => { void seat.dispose() }
  }, 'dsh-mermaid-gui: native studio')
  ctx.effect(()=>{
    const seat=ctx.inject(['betterSidebar'],injected=>{
      const service=(injected as unknown as {get(name:string):unknown}).get('betterSidebar') as BetterSidebarService|undefined
      return service?registerSidebar(service):undefined
    })
    return ()=>{void seat.dispose()}
  }, 'dsh-mermaid-gui: optional Better Sidebar')
}
