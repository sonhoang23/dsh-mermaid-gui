import {readFile,mkdir,writeFile,rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const pkg=JSON.parse(await readFile('package.json','utf8'))
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.match(commit,/^[0-9a-f]{40}$/)
assert.equal(pkg.private,true,'This workflow prepares private experimental packages only.')
assert.equal(pkg.dsh.manifestVersion,1)
assert.equal(pkg.dsh.bundle.patch,'./cordis.patch.yml')
assert.equal(pkg.dsh.client.platform,'web')
const root='release-candidate'
await mkdir(root,{recursive:true})
const dirs=[join(root,'first'),join(root,'second')]
for(const dir of dirs)await mkdir(dir,{recursive:true})
function pack(dir){
  const npm=process.platform==='win32'?'npm.cmd':'npm'
  const [result]=JSON.parse(execFileSync(npm,['pack','--ignore-scripts','--json','--pack-destination',dir],{encoding:'utf8',shell:process.platform==='win32'}))
  return result
}
const first=pack(dirs[0]),second=pack(dirs[1])
assert.equal(first.name,pkg.name);assert.equal(first.version,pkg.version)
const a=await readFile(join(dirs[0],first.filename)),b=await readFile(join(dirs[1],second.filename))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
assert.equal(hash(a),hash(b),'Two packs of the same build must have identical bytes.')
const paths=first.files.map(x=>x.path).sort()
for(const path of ['package.json','lib/index.js','lib/client.js','cordis.patch.yml','src/assets/icon.svg','README.md','README.vi.md','LICENSE','CHANGELOG.md','docs/ACCEPTANCE.md','docs/HOST_API_AUDIT.md','docs/CAPABILITIES.md','docs/DSH_INTEGRATION.md','docs/DISTRIBUTION.md','docs/RELEASE_READINESS.md'])assert.ok(paths.includes(path),'Missing '+path)
for(const path of paths)assert.ok(/^(?:lib\/[^/]+|src\/assets\/icon\.svg|docs\/(?:ACCEPTANCE|CAPABILITIES|DSH_INTEGRATION|HOST_API_AUDIT|DISTRIBUTION|RELEASE_READINESS)\.md|package\.json|README(?:\.vi)?\.md|LICENSE|CHANGELOG\.md|cordis\.patch\.yml)$/.test(path),'Unexpected packed file '+path)
assert.equal((await import('../lib/index.js')).name,pkg.name,'Server and package identity must match')
assert.equal((await readFile('cordis.patch.yml','utf8')).replace(/\r\n/g,'\n').trim(),'- insert:\n    - id: '+pkg.name+'\n      name: '+pkg.name,'Cordis and package identity must match')
assert.ok((await readFile('lib/client.js','utf8')).includes('window.__ModuleLoader__.load({ id: '+JSON.stringify(pkg.name)),'Client and package identity must match')
const artifact=join(root,first.filename)
await writeFile(artifact,a)
await writeFile(join(root,'manifest.json'),JSON.stringify({version:1,name:pkg.name,packageVersion:pkg.version,experimental:true,commit,filename:first.filename,bytes:a.length,sha256:hash(a),files:paths},null,2)+'\n')
for(const dir of dirs)await rm(dir,{recursive:true,force:true})
console.log('Verified experimental package:',artifact,'SHA256',hash(a))
