import {useSyncExternalStore} from 'react'
import type { ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { Studio } from './studio'
import type { BetterSidebarService, FileViewerProps, TabComponentProps } from 'dsh-better-sidebar'
import { WorkspaceStudio } from './workspace-studio'
import { isMermaidFile } from '../core/workspace'
import {familyByKind} from '../core/diagram-families'
import {isMarkdownFile,isDiagramDocument} from '../core/workspace-navigation'
import {MarkdownWorkspace} from './markdown-workspace'
import type {WorkspaceContext} from './workspace-picker'

const ID = 'dsh-mermaid-gui'
const KEY = ID + ':native'
export const inject: string[] = []
interface NativeProps { sessionId?:string; useTabInfo: () => { tab: { id: string; visible: boolean } } }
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
let optionalService:BetterSidebarService|undefined
const listeners=new Set<()=>void>()
const subscribe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}
const snapshot=()=>optionalService
function publishService(service:BetterSidebarService|undefined){optionalService=service;listeners.forEach(fn=>fn())}
function NativeStudio({ useTabInfo,sessionId }: NativeProps) {
  const { tab } = useTabInfo(),service=useSyncExternalStore(subscribe,snapshot,snapshot)
  return <div style={{height:'100%',minHeight:0}}><Studio key={(sessionId??'')+':'+tab.id} visible={tab.visible} workspaceContext={service&&sessionId?contextFor(service,{sessionId}):undefined}/></div>
}
const FILE_TAB=ID+':file'
const DRAFT_TAB=ID+':draft'
let draftSequence=0
const draftId=()=>DRAFT_TAB+':'+Date.now().toString(36)+':'+(++draftSequence)
const fileName=(path:string)=>path.split(/[\\/]/).pop()??path
function contextFor(service:BetterSidebarService,scope:{sessionId:string;cwd?:string}):WorkspaceContext{return {service,scope,open:path=>{if(!isDiagramDocument(path))return;service.openTab({type:FILE_TAB,id:FILE_TAB+':'+path,title:'Mermaid: '+fileName(path),path},scope)},newDiagram:kind=>{const family=familyByKind(kind);if(!family)throw Error('Unknown diagram family.');if(!service.isTabEnabled(DRAFT_TAB))throw Error('Mermaid draft tabs are disabled in Better Sidebar settings.');service.openTab({type:DRAFT_TAB,title:'New '+family.label,meta:{family:family.kind}},scope)}}}
const icon=()=> <span role="img" aria-label="Mermaid">◇</span>
function registerSidebar(service:BetterSidebarService):()=>void{
  const disposers:Array<()=>void>=[]
  const open=(path:string,sessionId:string)=>contextFor(service,{sessionId}).open(path)
  const viewer=(props:FileViewerProps):ReactNode=>{
    if(props.largeFile||props.content===undefined)return <p role="status">Mermaid file is too large or not text.</p>
    return <WorkspaceStudio key={props.scope.sessionId+':'+(props.scope.cwd??'')+':'+props.path}
      path={props.path} scope={props.scope} service={service} context={contextFor(service,props.scope)} visible={props.visible}
      onToolbarState={props.onToolbarState} onToolbarControls={props.onToolbarControls}/>
  }
  try{
    disposers.push(service.registerFileViewer({id:ID+':viewer',title:'Mermaid Diagram',icon,
      exts:['mmd','mermaid'],priority:100,fetchStrategy:'fsRead',component:viewer}))
    disposers.push(service.registerTab({id:FILE_TAB,title:'Mermaid Studio',description:'Edit workspace Mermaid files',
      icon,hidden:true,dedupeKey:tab=>tab.path,component:(props:TabComponentProps)=>props.tab.path?
        isMarkdownFile(props.tab.path)?<MarkdownWorkspace key={props.scope.sessionId+':'+(props.scope.cwd??'')+':'+props.tab.path} path={props.tab.path} scope={props.scope} service={service} context={contextFor(service,props.scope)}/>:
        <WorkspaceStudio key={props.scope.sessionId+':'+(props.scope.cwd??'')+':'+props.tab.path} path={props.tab.path} scope={props.scope} service={service} context={contextFor(service,props.scope)}/>:
        <p>Select a Mermaid file in Files.</p>}))
    disposers.push(service.registerTab({id:DRAFT_TAB,title:'Mermaid draft',description:'Independent diagram draft',icon,hidden:true,
      createTab:()=>({tab:{id:draftId(),type:DRAFT_TAB,title:'Mermaid draft'}}),
      component:(props:TabComponentProps)=>{
        const meta=props.tab.meta as {family?:unknown}|undefined,family=familyByKind(meta?.family)
        if(!family)return <p role="alert">Template seed unavailable. Close this tab and choose the example again, or download the MMD from Diagram families.</p>
        return <Studio key={props.scope.sessionId+':'+props.tab.id} initialFamily={family.kind} workspaceContext={contextFor(service,props.scope)} visible={props.visible}/>
      }}))
    disposers.push(service.registerTab({id:ID+':workspace',title:'Workspace Mermaid Studio',description:'Open and save diagrams in the current workspace',icon,order:72,component:(props:TabComponentProps)=><Studio key={props.scope.sessionId+':'+(props.scope.cwd??'')+':'+props.tab.id} workspaceContext={contextFor(service,props.scope)} visible={props.visible}/>}))
    disposers.push(service.registerFileAction({id:ID+':open-markdown',label:'Edit Mermaid blocks',icon,order:52,when:row=>!row.isDir&&Boolean(row.sessionId)&&isMarkdownFile(row.path),run:row=>{if(row.sessionId)open(row.path,row.sessionId)}}))
    disposers.push(service.registerTabAction({id:ID+':open-markdown-tab',label:'Mermaid blocks',title:'Edit Mermaid blocks',icon,order:52,when:tab=>!tab.isDir&&tab.tabType==='editor'&&isMarkdownFile(tab.path),run:tab=>open(tab.path,tab.sessionId)}))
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
    const seat = ctx.inject(['slots', 'sidebarRightTabs'], injected => {
      const { slots, sidebarRightTabs: tabs } = injected as unknown as { slots: Slots; sidebarRightTabs?: Tabs }
      if (!tabs) return
      const disposeTab = tabs.register({
        id: KEY, kind: ID, keepMounted: true, priority: 'extension',
        title: () => 'Mermaid Studio',
        guide: [{ id: KEY, title: () => 'Mermaid Studio', description: () => 'Visual Mermaid editing', order: 71 }],
      })
      try {
        const disposeSlot = slots.inject('sidebar.right.pane.tab', () => slots.register({
          name: 'sidebar.right.pane.tab', key: KEY, inject: (sessionId) => ({sessionId}),
        }, NativeStudio))
        return () => { disposeSlot(); disposeTab() }
      } catch (error) { disposeTab(); throw error }
    })
    return () => { void seat.dispose() }
  }, 'dsh-mermaid-gui: native studio')
  ctx.effect(()=>{
    const seat=ctx.inject(['betterSidebar'],injected=>{
      const service=(injected as unknown as {betterSidebar?:BetterSidebarService}).betterSidebar
      if(!service)return
      const dispose=registerSidebar(service);publishService(service)
      return ()=>{if(optionalService===service)publishService(undefined);dispose()}
    })
    return ()=>{void seat.dispose()}
  }, 'dsh-mermaid-gui: optional Better Sidebar')
}
