import { describe, expect, it } from 'vitest'
import { readEditableFlow, writeEditableFlow, nextNodeId } from '../src/core/safe-flowchart'
describe('restricted visual flowchart', () => {
  it('round-trips simple nodes, shapes and directed edges', () => {
    const original='flowchart TD\n A[Khởi đầu] --> B{Hợp lệ?}\n B --> C([Xong])\n'
    const parsed=readEditableFlow(original)
    expect(parsed.ok).toBe(true)
    if(!parsed.ok)throw new Error(parsed.reason)
    const next=readEditableFlow(writeEditableFlow(parsed.ir))
    expect(next.ok).toBe(true)
    if(!next.ok)throw new Error(next.reason)
    expect(next.ir.nodes.map(n=>[n.id,n.label,n.shape])).toEqual(parsed.ir.nodes.map(n=>[n.id,n.label,n.shape]))
    expect(next.ir.edges.map(e=>[e.source,e.target])).toEqual(parsed.ir.edges.map(e=>[e.source,e.target]))
    expect(nextNodeId(parsed.ir)).toBe('N1')
  })
  it.each(['sequenceDiagram\n A->>B: Hello','flowchart TD; A --> B','flowchart TD\n A -->|yes| B','flowchart TD\n %% comment\n A --> B','flowchart TD\n subgraph S\n A --> B\n end','flowchart TD\n A[Hello]:::important','flowchart TD\n A --> B\n style A fill:red','flowchart TD\n A --> B\n click A "https://example.com"','flowchart TD\n A@{ shape: rect }'])('rejects unsafe or unsupported input: %s', source => {
    expect(readEditableFlow(source).ok).toBe(false)
  })
})
