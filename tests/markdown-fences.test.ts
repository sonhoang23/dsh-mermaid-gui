import {describe,it,expect} from 'vitest'
import {indexMermaidFences,replaceMermaidFence} from '../src/core/markdown-fences'
import {WorkspaceConflict} from '../src/core/workspace'
const tick=String.fromCharCode(96),f=tick.repeat(3),long=tick.repeat(4)
const mmd=(source:string)=>f+'mermaid\n'+source+'\n'+f+'\n'
const snapshot=(content:string,mtimeMs=10)=>({content,mtimeMs})
describe('bounded Markdown fence index and replacement',()=>{
  it('indexes multiple Mermaid fences and skips opaque other fences',()=>{
    const doc='Intro\n'+mmd('flowchart TD\n A-->B')+long+'text\n'+mmd('flowchart TD\n C-->D')+long+'\n'+mmd('sequenceDiagram\n A->>B: Hi')
    const fences=indexMermaidFences(doc)
    expect(fences).toHaveLength(2)
    expect(fences.map(x=>x.source)).toEqual(['flowchart TD\n A-->B\n','sequenceDiagram\n A->>B: Hi\n'])
  })
  it('changes only the selected body and preserves other Markdown bytes',()=>{
    const before='Intro\n'+mmd('flowchart TD\n A-->B')+'Middle\n',after='Outro\n'+mmd('flowchart TD\n X-->Y')
    const doc=before+mmd('flowchart TD\n C-->D')+after
    const id=indexMermaidFences(doc)[1].id
    expect(replaceMermaidFence(snapshot(doc),snapshot(doc),id,'flowchart LR\n C-->E')).toBe(before+mmd('flowchart LR\n C-->E')+after)
  })
  it('retains tilde delimiters, indentation and CRLF outside and inside the body',()=>{
    const doc='Header\r\n  ~~~~mermaid  \r\n  flowchart TD\r\n    A-->B\r\n  ~~~~~ \r\nTail'
    const [fence]=indexMermaidFences(doc)
    expect(fence.source).toBe('flowchart TD\r\n  A-->B\r\n')
    expect(replaceMermaidFence(snapshot(doc),snapshot(doc),fence.id,'flowchart LR\n  A-->C')).toBe('Header\r\n  ~~~~mermaid  \r\n  flowchart LR\r\n    A-->C\r\n  ~~~~~ \r\nTail')
  })
  it('preserves exact no-op body with mixed indentation and line endings',()=>{
    const doc='  '+f+'mermaid\r\n flowchart TD\n  A-->B\r\n '+f+'\n'
    const [fence]=indexMermaidFences(doc)
    expect(replaceMermaidFence(snapshot(doc),snapshot(doc),fence.id,fence.source)).toBe(doc)
  })
  it('ignores unclosed and non-exact Mermaid info strings',()=>{
    expect(indexMermaidFences(f+'mermaid title=abc\nA\n'+f+'\n'+f+'mermaid\nB')).toEqual([])
  })
  it('rejects stale content and stale mtime independently',()=>{
    const doc=mmd('flowchart TD\n A-->B'),[fence]=indexMermaidFences(doc)
    expect(()=>replaceMermaidFence(snapshot(doc+'Changed'),snapshot(doc),fence.id,'A')).toThrow(WorkspaceConflict)
    expect(()=>replaceMermaidFence(snapshot(doc,11),snapshot(doc),fence.id,'A')).toThrow(WorkspaceConflict)
    expect(()=>replaceMermaidFence(snapshot(doc),{content:doc},fence.id,'A')).toThrow('revision')
  })
  it('rejects delimiter collision but accepts a shorter embedded fence',()=>{
    const doc=long+'mermaid\nflowchart TD\n'+long+'\n',[fence]=indexMermaidFences(doc)
    expect(()=>replaceMermaidFence(snapshot(doc),snapshot(doc),fence.id,'A\n'+long+'\nB')).toThrow('close')
    expect(replaceMermaidFence(snapshot(doc),snapshot(doc),fence.id,'A\n'+f+'\nB')).toBe(long+'mermaid\nA\n'+f+'\nB\n'+long+'\n')
  })
  it('handles empty bodies and removal without rewriting the delimiters',()=>{
    const doc=mmd('A'),[fence]=indexMermaidFences(doc)
    expect(replaceMermaidFence(snapshot(doc),snapshot(doc),fence.id,'')).toBe(f+'mermaid\n'+f+'\n')
    expect(indexMermaidFences(f+'mermaid\n'+f+'\n')[0].source).toBe('')
  })
  it('protects frontmatter and refuses raw HTML ambiguity',()=>{
    const doc='---\nexample: |\n  '+f+'mermaid\n  A\n  '+f+'\n---\n'+mmd('B')
    expect(indexMermaidFences(doc).map(x=>x.source)).toEqual(['B\n'])
    expect(()=>indexMermaidFences('<pre>\n'+mmd('A')+'</pre>')).toThrow('Raw HTML')
    expect(()=>indexMermaidFences('---\n'+mmd('A'))).toThrow('frontmatter')
  })
  it('rejects invalid ID and over-size documents',()=>{
    const doc=mmd('A')
    expect(()=>replaceMermaidFence(snapshot(doc),snapshot(doc),'missing','B')).toThrow('missing')
    expect(()=>indexMermaidFences('あ'.repeat(40000))).toThrow('100 KB')
  })
})

describe('container ambiguity',()=>{
  it('refuses list and quote contexts rather than indexing an ambiguous nested fence',()=>{
    expect(()=>indexMermaidFences('- Item\n  '+f+'mermaid\n  A\n  '+f+'\n')).toThrow('containers')
    expect(()=>indexMermaidFences('> quoted\n'+mmd('A'))).toThrow('containers')
    expect(indexMermaidFences(mmd('flowchart TD\n A --> B'))).toHaveLength(1)
  })
})
