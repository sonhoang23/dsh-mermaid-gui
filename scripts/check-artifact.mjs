import {readFile,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve,dirname,basename} from 'node:path'
import assert from 'node:assert/strict'

const manifestPath=resolve(process.argv[2]??'release-candidate/manifest.json')
const m=JSON.parse(await readFile(manifestPath,'utf8'))
assert.equal(m.version,1,'Unsupported manifest version')
assert.equal(m.experimental,true,'Not an experimental candidate')
assert.match(m.name,/^dsh-mermaid-(gui|studio)$/)
assert.match(m.packageVersion,/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)
assert.equal(m.filename,m.name+'-'+m.packageVersion+'.tgz','Invalid artifact filename')
assert.equal(basename(m.filename),m.filename)
assert.match(m.sha256,/^[0-9a-f]{64}$/)
assert.match(m.commit,/^[0-9a-f]{40}$/,'Candidate must identify its exact source commit')
if(process.argv[3])assert.equal(m.commit,process.argv[3],'Candidate commit mismatch')
assert.ok(Number.isSafeInteger(m.bytes)&&m.bytes>0)
assert.ok(Array.isArray(m.files)&&m.files.every(x=>typeof x==='string'))
for(const path of ['package.json','lib/index.js','lib/client.js','README.md','README.vi.md','cordis.patch.yml','LICENSE'])assert.ok(m.files.includes(path),'Manifest missing '+path)
const file=resolve(dirname(manifestPath),m.filename)
assert.equal((await stat(file)).size,m.bytes,'Artifact length mismatch')
const actual=createHash('sha256').update(await readFile(file)).digest('hex')
assert.equal(actual,m.sha256,'Artifact SHA-256 mismatch')
console.log('Verified experimental artifact:',m.filename,'commit:',m.commit,'SHA256:',actual)
