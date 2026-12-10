import {ensureTextSize} from './workspace'
export interface DraftBackup {version:1;kind:'dsh-mermaid-draft';filename:string;source:string;original:string}
export const MAX_BACKUP_BYTES=500_000
const filename=(value:string)=>value.replace(/[\\/]/g,'_').replace(/[\u0000-\u001f\u007f]/g,'').slice(0,100)||'diagram.mmd'
export function createBackup(name:string,source:string,original:string):string{
  ensureTextSize(source);ensureTextSize(original)
  const backup:DraftBackup={version:1,kind:'dsh-mermaid-draft',filename:filename(name),source,original}
  const text=JSON.stringify(backup)
  if(new TextEncoder().encode(text).length>MAX_BACKUP_BYTES)throw Error('Backup exceeds 500 KB.')
  return text
}
export function readBackup(text:string):DraftBackup{
  if(new TextEncoder().encode(text).length>MAX_BACKUP_BYTES)throw Error('Backup exceeds 500 KB.')
  const value:unknown=JSON.parse(text)
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid draft backup.')
  const b=value as Record<string,unknown>
  if(b.version!==1||b.kind!=='dsh-mermaid-draft'||typeof b.filename!=='string'||typeof b.source!=='string'||typeof b.original!=='string'||Object.keys(b).some(k=>!['version','kind','filename','source','original'].includes(k)))throw Error('Unsupported draft backup.')
  ensureTextSize(b.source);ensureTextSize(b.original)
  return {version:1,kind:'dsh-mermaid-draft',filename:filename(b.filename),source:b.source,original:b.original}
}
