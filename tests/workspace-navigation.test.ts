import {describe,it,expect,vi} from 'vitest'
import {diagramFilename,directChild,createDiagramCopy} from '../src/core/workspace-navigation'
import {bindMarkdownFence} from '../src/core/markdown-workspace'
import {indexMermaidFences} from '../src/core/markdown-fences'
const tick=String.fromCharCode(96).repeat(3)
const markdown='Intro\n'+tick+'mermaid\nflowchart TD\n A[Start]\n'+tick+'\nMiddle\n'+tick+'mermaid\nflowchart LR\n B[Other]\n'+tick+'\nTail\n'
function disk(content:string){
  let snap={content,mtimeMs:1}
  const read=vi.fn(async()=>({...snap})),write=vi.fn(async(text:string,mtime:number)=>{if(mtime!==snap.mtimeMs)throw Error('Conflict');snap={content:text,mtimeMs:mtime+1};return snap.mtimeMs})
  return {read,write,external:(text:string)=>{snap={content:text,mtimeMs:snap.mtimeMs+1}}}
}
describe('workspace navigation and exclusive copies',()=>{
  it('refuses traversal, arbitrary extensions and device names',()=>{for(const name of ['../a.mmd','C:\\a.mmd','a.md','CON.mmd',' a.mmd','a.mmd ','a/b.mmd'])expect(()=>diagramFilename(name)).toThrow();expect(diagramFilename('Sơ đồ.mmd')).toBe('Sơ đồ.mmd');expect(directChild('C:\\work','a.mmd','C:\\work\\a.mmd')).toBe(true);expect(directChild('/work','a.mmd','/other/a.mmd')).toBe(false)})
  it('creates then revision-guards a new empty file',async()=>{const file=disk(''),create=vi.fn(async()=>file);expect(await createDiagramCopy({create},'a.mmd','flowchart TD\n A')).toMatchObject({mtimeMs:2});expect(create).toHaveBeenCalledWith('a.mmd');expect(file.write).toHaveBeenCalledWith('flowchart TD\n A',1)})
  it('never writes if create fails or the destination changed',async()=>{const file=disk('existing'),create=vi.fn(async()=>file);await expect(createDiagramCopy({create},'a.mmd','draft')).rejects.toThrow('may have been created');expect(file.write).not.toHaveBeenCalled();create.mockRejectedValueOnce(Error('already exists'));await expect(createDiagramCopy({create},'a.mmd','draft')).rejects.toThrow('already exists');expect(file.write).not.toHaveBeenCalled()})
})
describe('selected Markdown workspace fence',()=>{
  it('preserves surrounding document and other fences across repeated saves',async()=>{const file=disk(markdown),initial=await file.read(),f=indexMermaidFences(markdown)[0],binding=bindMarkdownFence(file,initial,f.id);await binding.access.write('flowchart TD\n A[Longer label]',1);expect((await file.read()).content).toBe(markdown.replace('A[Start]','A[Longer label]'));expect(await binding.access.read()).toEqual({content:'flowchart TD\n A[Longer label]',mtimeMs:2});await binding.access.write('flowchart TD\n A[Again]\n',2);expect((await file.read()).content).toBe(markdown.replace('A[Start]','A[Again]'))})
  it('rejects external changes even outside the selected fence',async()=>{const file=disk(markdown),binding=bindMarkdownFence(file,await file.read(),indexMermaidFences(markdown)[0].id);file.external(markdown.replace('Tail','Changed tail'));await expect(binding.access.read()).rejects.toThrow('changed on disk');await expect(binding.access.write('flowchart TD\n A',1)).rejects.toThrow('changed on disk');expect(file.write).not.toHaveBeenCalled()})
  it('refuses an injected closing fence',async()=>{const file=disk(markdown),binding=bindMarkdownFence(file,await file.read(),indexMermaidFences(markdown)[0].id);await expect(binding.access.write(tick+'\n',1)).rejects.toThrow('close');expect(file.write).not.toHaveBeenCalled()})
})
