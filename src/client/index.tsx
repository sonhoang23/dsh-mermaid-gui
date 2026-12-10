import type { ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { Studio } from './studio'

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
  return <Studio key={tab.id} />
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
}
