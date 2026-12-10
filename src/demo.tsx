import { createRoot } from 'react-dom/client'
import { Studio } from './client/studio'
const root=document.getElementById('root')
if(root)createRoot(root).render(<Studio/>)
