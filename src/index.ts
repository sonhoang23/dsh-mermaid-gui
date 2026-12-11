import Schema from '@deepseek-ai/schemastery'
import type { Context } from '@deepseek-ai/cordis'

export interface PluginConfig {}
export const Config: Schema<PluginConfig> = Schema.object({})
export const name = 'dsh-mermaid-studio'
export function apply(_ctx: Context, _config: PluginConfig): void {
  // Native client is independent of host tools and Better Sidebar.
}
