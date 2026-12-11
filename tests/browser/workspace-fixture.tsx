import {createRoot} from 'react-dom/client'
import {useState} from 'react'
import type {BetterSidebarService} from 'dsh-better-sidebar'
import {WorkspaceStudio} from '../../src/client/workspace-studio'
import {MarkdownWorkspace} from '../../src/client/markdown-workspace'
import {Studio} from '../../src/client/studio'
import type {WorkspaceContext} from '../../src/client/workspace-picker'
const root=document.getElementById('root')
const service={hostRouteUrl:(route:string)=>'/mock/'+route} as BetterSidebarService
const scope={sessionId:'fixture-session',cwd:'/test'}
function Fixture(){
  const [opened,setOpened]=useState(''),[newFamily,setNewFamily]=useState<string>(),context:WorkspaceContext={service,scope,open:path=>setOpened(path),newDiagram:kind=>setNewFamily(kind)}
  const nav=new URLSearchParams(location.search).has('navigation')
  if(!nav)return <WorkspaceStudio path="/test/diagram.mmd" scope={scope} service={service}/>
  return <div style={{height:'100%',display:'flex',flexDirection:'column'}}><div role="status" data-testid="opened-path">{opened}</div><div hidden={!!newFamily} style={{flex:1,minHeight:0}}>{opened.endsWith('.md')?<MarkdownWorkspace key={opened} path={opened} scope={scope} service={service} context={context}/>:opened?<WorkspaceStudio key={opened} path={opened} scope={scope} service={service} context={context}/>:<Studio workspaceContext={context}/>}</div>{newFamily&&<><button type="button" onClick={()=>setNewFamily(undefined)}>Return to original draft</button><div style={{flex:1,minHeight:0}}><Studio initialFamily={newFamily} workspaceContext={context}/></div></>}</div>
}
if(root)createRoot(root).render(<Fixture/>)
