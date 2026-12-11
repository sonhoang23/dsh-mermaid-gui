import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'studio-artifact-'))
try{
  const bytes=Buffer.from('test artifact bytes'),name='dsh-mermaid-gui',packageVersion='0.1.1',commit='a'.repeat(40)
  const m={version:1,experimental:true,name,packageVersion,commit,filename:name+'-'+packageVersion+'.tgz',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),files:['package.json','lib/index.js','lib/client.js','README.md','README.vi.md','cordis.patch.yml','LICENSE']}
  const manifest=join(dir,'manifest.json'),artifact=join(dir,m.filename)
  await writeFile(artifact,bytes)
  const run=(sha=commit)=>spawnSync(process.execPath,['scripts/check-artifact.mjs',manifest,sha],{encoding:'utf8'})
  await writeFile(manifest,JSON.stringify(m))
  assert.equal(run().status,0)
  assert.notEqual(run('b'.repeat(40)).status,0)
  await writeFile(artifact,Buffer.alloc(bytes.length,88))
  assert.notEqual(run().status,0)
  await writeFile(artifact,bytes)
  await writeFile(manifest,JSON.stringify({...m,filename:'../'+m.filename}))
  assert.notEqual(run().status,0)
  await writeFile(manifest,JSON.stringify({...m,experimental:false}))
  assert.notEqual(run().status,0)
  console.log('PASS artifact verifier: valid checksum, wrong commit, tamper, path traversal, non-experimental manifest')
}finally{await rm(dir,{recursive:true,force:true})}
