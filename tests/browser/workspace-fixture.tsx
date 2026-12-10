import { createRoot } from 'react-dom/client'
import type { BetterSidebarService } from 'dsh-better-sidebar'
import { WorkspaceStudio } from '../../src/client/workspace-studio'
const root=document.getElementById('root')
const service={hostRouteUrl:(route:string)=>'/mock/'+route} as BetterSidebarService
if(root)createRoot(root).render(<WorkspaceStudio path="/test/diagram.mmd" scope={{sessionId:'fixture-session',cwd:'/test'}} service={service}/>)
