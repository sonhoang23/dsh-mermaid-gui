import { useEffect, useMemo, useState } from 'react'
import { ReactFlow, Background, Controls, MarkerType, applyNodeChanges, Handle, Position } from '@xyflow/react'
import type { Node, Edge, NodeProps, Connection } from '@xyflow/react'
import type { MermaidIR, IRNode, Direction } from '../core/ir-types'
import { computeLayout } from '../core/dagre'
import { EDITABLE_SHAPES, nextNodeId, safeLabel } from '../core/safe-flowchart'

type VisualNode = Node<{ label: string; shape: IRNode['shape']; direction: Direction }, 'mermaidNode'>
function MermaidNode({ data, selected }: NodeProps<VisualNode>) {
  const horizontal = data.direction === 'LR' || data.direction === 'RL'
  const reverse = data.direction === 'RL' || data.direction === 'BT'
  const target = horizontal ? (reverse ? Position.Right : Position.Left) : (reverse ? Position.Bottom : Position.Top)
  const source = horizontal ? (reverse ? Position.Left : Position.Right) : (reverse ? Position.Top : Position.Bottom)
  return <div className={'mg-node mg-shape-' + data.shape + (selected ? ' mg-selected' : '')}>
    <Handle type="target" position={target} />
    {data.shape === 'rhombus' && <svg className="mg-diamond" viewBox="0 0 160 60" aria-hidden="true"><polygon points="80,1 159,30 80,59 1,30" /></svg>}
    <div className="mg-node-label">{data.label}</div>
    <Handle type="source" position={source} />
  </div>
}
const nodeTypes = { mermaidNode: MermaidNode }
function layout(ir: MermaidIR): VisualNode[] {
  const pos = computeLayout(ir.nodes, ir.edges, [], ir.direction)
  return ir.nodes.map(n => ({ id: n.id, type: 'mermaidNode', position: pos[n.id] ?? {x:0,y:0},
    data: { label: n.label, shape: n.shape, direction: ir.direction } }))
}

export function Canvas({ ir, onChange, busy }: { ir: MermaidIR; onChange: (next: MermaidIR) => void; busy: boolean }) {
  const [nodes, setNodes] = useState<VisualNode[]>(() => layout(ir))
  const [selected, setSelected] = useState<{ kind:'node'|'edge'; id:string } | null>(null)
  const [issue, setIssue] = useState('')
  useEffect(() => {
    setNodes(layout(ir))
    setSelected(prev => prev && (prev.kind === 'node' ? ir.nodes : ir.edges).some(n => n.id === prev.id) ? prev : null)
  }, [ir])
  const edges: Edge[] = useMemo(() => ir.edges.map(e => ({ id:e.id, source:e.source, target:e.target,
    markerEnd:{type:MarkerType.ArrowClosed}, selected:selected?.kind==='edge' && selected.id===e.id })), [ir, selected])
  const node = selected?.kind==='node' ? ir.nodes.find(n => n.id===selected.id) : undefined
  const edge = selected?.kind==='edge' ? ir.edges.find(e => e.id===selected.id) : undefined
  const mutate = (fn: (draft: MermaidIR) => void) => {
    if (busy) return
    setIssue('')
    const next = structuredClone(ir); fn(next); onChange(next)
  }
  const add = () => mutate(d => {
    const id = nextNodeId(d); d.nodes.push({ id, label:'New node', shape:'rect' })
  })
  const connect = (c: Connection) => {
    if (!c.source || !c.target || ir.edges.some(e => e.source===c.source && e.target===c.target)) return
    mutate(d => { d.edges.push({ id:'e'+Date.now(), source:c.source, target:c.target, style:'solid', head:'arrow', length:3 }) })
  }
  const remove = () => mutate(d => {
    if (node) {
      d.nodes = d.nodes.filter(n => n.id!==node.id)
      d.edges = d.edges.filter(e => e.source!==node.id && e.target!==node.id)
    } else if (edge) d.edges = d.edges.filter(e => e.id!==edge.id)
  })
  return <div className="mg-visual">
    <div className="mg-toolbar">
      <button disabled={busy} onClick={add}>+ Node</button>
      <label>Direction <select disabled={busy} value={ir.direction} onChange={e => mutate(d => {d.direction=e.target.value as Direction})}>
        {['TD','TB','LR','RL','BT'].map(s => <option key={s}>{s}</option>)}
      </select></label>
      <button onClick={() => setNodes(layout(ir))}>Auto layout</button>
      <span className="mg-muted">Drag nodes; connect handles.</span>
    </div>
    <div className="mg-visual-body">
      <div className="mg-canvas">
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView
          onNodesChange={changes => setNodes(prev => applyNodeChanges(changes.filter(c => c.type==='position'||c.type==='select'||c.type==='dimensions'),prev))}
          onConnect={connect} nodesConnectable={!busy} deleteKeyCode={null}
          onNodeClick={(_, n) => setSelected({kind:'node', id:n.id})}
          onEdgeClick={(_, e) => setSelected({kind:'edge', id:e.id})}
          onPaneClick={() => setSelected(null)} minZoom={0.15} maxZoom={3}>
          <Background gap={18} /><Controls showInteractive={false}/>
        </ReactFlow>
      </div>
      <aside className="mg-inspector" aria-label="Inspector">
        <strong>Inspector</strong>
        {node ? <form key={node.id+'-'+node.label+'-'+node.shape} onSubmit={e => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const label = String(f.get('label')).trim()
          const shape = String(f.get('shape')) as IRNode['shape']
          if (!safeLabel(label)) {setIssue('Use 1–160 plain-text characters (no Mermaid markup).'); return}
          mutate(d => {const n=d.nodes.find(n=>n.id===node.id)!;n.label=label;n.shape=shape})
        }}>
          <small>ID: {node.id}</small>
          <label>Label<input name="label" defaultValue={node.label} required maxLength={160}/></label>
          <label>Shape<select name="shape" defaultValue={node.shape}>{EDITABLE_SHAPES.map(s=><option key={s}>{s}</option>)}</select></label>
          <button disabled={busy} type="submit">Apply</button>
          <button disabled={busy} type="button" onClick={remove}>Delete node</button>
        </form> : edge ? <><small>{edge.source} → {edge.target}</small><button disabled={busy} onClick={remove}>Delete connection</button></> :
          <small>Select a node or edge to edit.</small>}
        {issue && <small role="alert">{issue}</small>}
      </aside>
    </div>
    <small className="mg-muted">{ir.nodes.length} nodes · {ir.edges.length} edges · Drag positions are temporary.</small>
  </div>
}
