import {useEffect,useRef,useState} from 'react'
import {FAMILIES,FAMILY_GROUPS,filterFamilies,familyByKind} from '../core/diagram-families'
import type {Family} from '../core/diagram-families'
import {render} from './renderer'
import type {Locale} from './studio-preferences'
type Group='All'|typeof FAMILY_GROUPS[number]
const groupLabels:Record<Group,string>={All:'Tất cả',Process:'Quy trình',Software:'Kỹ thuật',Planning:'Kế hoạch',Data:'Dữ liệu',Strategy:'Chiến lược'}
export function DiagramFamilies({kind,locale,onClose,onNew,onUse,onDownload}:{kind:string;locale:Locale;onClose:()=>void;onNew?:(kind:Family['kind'])=>void;onUse?:(family:Family)=>void;onDownload:(family:Family)=>void}){
 const vi=locale==='vi', [query,setQuery]=useState(''),[group,setGroup]=useState<Group>('All'),[selected,setSelected]=useState(familyByKind(kind)??FAMILIES[0]),[preview,setPreview]=useState<{kind:string;url:string;error:boolean}>()
 const search=useRef<HTMLInputElement>(null),[detail,setDetail]=useState(false)
 const results=filterFamilies(query,group,locale)
 useEffect(()=>{search.current?.focus()},[])
 useEffect(()=>{
   const controller=new AbortController();let url=''
   void render(selected.template.source,controller.signal).then(svg=>{
     if(controller.signal.aborted)return
     url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));setPreview({kind:selected.kind,url,error:false})
   }).catch(()=>{if(!controller.signal.aborted)setPreview({kind:selected.kind,url:'',error:true})})
   return()=>{controller.abort();if(url)URL.revokeObjectURL(url)}
 },[selected])
 return <section className="mg-families" aria-label="Diagram families" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
  <header className="mg-families-header"><div><strong>Diagram families ({FAMILIES.length})</strong><small>{vi?'Chọn loại biểu đồ, xem ví dụ và tạo bản mới.':'Explore diagram types, preview examples and create a new draft.'}</small></div><button type="button" aria-label="Close diagram families" onClick={onClose}>×</button></header>
  <div className="mg-families-filter"><label>{vi?'Tìm biểu đồ':'Search diagram families'}<input ref={search} value={query} onChange={e=>{setQuery(e.target.value);setDetail(false)}} placeholder={vi?'Tên hoặc công dụng':'Name or purpose'}/></label><label>{vi?'Nhóm':'Family group'}<select value={group} onChange={e=>{setGroup(e.target.value as Group);setDetail(false)}}>{(['All',...FAMILY_GROUPS] as Group[]).map(g=><option key={g} value={g}>{vi?groupLabels[g]:g}</option>)}</select></label></div>
  <div className="mg-families-body" data-detail={detail}>
   <div className="mg-families-list" aria-label="Diagram types"><small>{results.length} / {FAMILIES.length}</small>{results.map(f=><button type="button" key={f.kind} aria-pressed={selected.kind===f.kind} onClick={()=>{setSelected(f);setDetail(true)}}><strong>{f.label}</strong><small>{f[locale]}</small></button>)}{!results.length&&<p role="status">{vi?'Không tìm thấy biểu đồ.':'No matching diagram families.'}</p>}</div>
   <div className="mg-family-detail"><button type="button" className="mg-family-back" onClick={()=>setDetail(false)}>{vi?'← Danh mục':'← All families'}</button><strong>{selected.label}</strong><p>{selected[locale]}</p><small>{selected.template.label} · {selected.visual?'Visual subset + Source + Preview':'Source + Preview'}</small>
    <div className="mg-family-image">{preview?.kind!==selected.kind?<p role="status">{vi?'Đang dựng ví dụ…':'Rendering example…'}</p>:preview.error?<p role="status">{vi?'Không dựng được ví dụ.':'Example preview unavailable.'}</p>:<img src={preview.url} alt={selected.label+' example'}/>}</div>
    <details><summary>{vi?'Mã Mermaid mẫu':'Example source'}</summary><pre>{selected.template.source}</pre></details>
    <div className="mg-actions">{onNew&&<button type="button" onClick={()=>onNew(selected.kind)}>{vi?'Tạo trong tab mới':'Create in new tab'}</button>}{onUse&&<button type="button" onClick={()=>onUse(selected)}>{vi?'Dùng trong bản nháp này':'Use in this draft'}</button>}<button type="button" onClick={()=>onDownload(selected)}>{vi?'Tải mẫu MMD':'Download example MMD'}</button></div>
    <small>{vi?'Ví dụ không chỉnh sửa file đang mở.':'Examples never change the open document.'}</small>
   </div>
  </div>
 </section>
}
