import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
const paths=['lib/index.js','lib/client.js','demo/app.js']
const files=await Promise.all(paths.map(async path=>{const bytes=await readFile(path);return {path,bytes:bytes.length,gzipBytes:gzipSync(bytes).length}}))
const report={version:1,files};console.log(JSON.stringify(report,null,2));await mkdir('browser-results',{recursive:true});await writeFile('browser-results/bundle-profile.json',JSON.stringify(report,null,2)+'\n')
