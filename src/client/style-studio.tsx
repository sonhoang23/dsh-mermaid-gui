import {useEffect,useState} from 'react'
import {THEMES,LOOKS,FONTS,CURVES,DEFAULT_STYLE,PRESETS,checkedStyle,splitStyle,withStyle} from '../core/diagram-style'
import type {DiagramStyle} from '../core/diagram-style'
import {render} from './renderer'
const key='dsh-mermaid-gui:personal-style:v1'
function personal():DiagramStyle|undefined{try{const raw=localStorage.getItem(key);return raw?checkedStyle(JSON.parse(raw)):undefined}catch{return undefined}}
export function StyleStudio({source,locale,onClose,onApply}:{source:string;locale:'en'|'vi';onClose:()=>void;onApply:(next:string,base:string)=>boolean}){
  const [style,setStyle]=useState<DiagramStyle>(()=>{try{return splitStyle(source).style??DEFAULT_STYLE}catch{return DEFAULT_STYLE}})
  const [saved,setSaved]=useState(personal),[result,setResult]=useState<{source:string;url:string;error:string}>({source:'',url:'',error:''})
  const [notice,setNotice]=useState('')
  const vi=locale==='vi',t=(en:string,v:string)=>vi?v:en
  let next='',error='';try{next=withStyle(source,style)}catch(e){error=String(e instanceof Error?e.message:e)}
  useEffect(()=>{
    if(!next)return
    const abort=new AbortController();let url=''
    const timer=setTimeout(()=>{void render(next,abort.signal).then(svg=>{if(abort.signal.aborted)return;url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));setResult({source:next,url,error:''})},e=>{if(!abort.signal.aborted)setResult({source:next,url:'',error:String(e?.message??e)})})},180)
    return ()=>{abort.abort();clearTimeout(timer);if(url)URL.revokeObjectURL(url)}
  },[next])
  const ready=!!next&&result.source===next&&!!result.url&&!result.error
  return <section className="mg-style-studio" role="region" aria-label="Style Studio" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
    <header><strong>Style Studio</strong><button type="button" aria-label="Close Style Studio" onClick={onClose}>{t('Close','Đóng')}</button></header>
    <div className="mg-style-body">
      <div className="mg-style-fields">
        <label>{t('Mermaid theme','Theme biểu đồ')}<select aria-label="Mermaid theme" value={style.theme} onChange={e=>setStyle(s=>({...s,theme:e.target.value as DiagramStyle['theme'],colors:undefined}))}>{THEMES.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Look<select aria-label="Diagram look" value={style.look} onChange={e=>setStyle(s=>({...s,look:e.target.value as DiagramStyle['look']}))}>{LOOKS.map(x=><option key={x}>{x}</option>)}</select></label>
        <div className="mg-style-presets">{Object.entries(PRESETS).map(([name,p])=><button type="button" key={name} onClick={()=>setStyle(s=>({...p,look:s.look,font:s.font,curve:s.curve,size:s.size}))}><span className="mg-style-swatches">{[p.colors!.primaryColor,p.colors!.primaryBorderColor,p.colors!.secondaryColor,p.colors!.tertiaryColor].map((c,i)=><i key={i} style={{background:c}}/>)}</span>{name}</button>)}</div>
        <label>Font<select value={style.font} onChange={e=>setStyle(s=>({...s,font:e.target.value as DiagramStyle['font']}))}>{FONTS.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>{t('Font size','Cỡ chữ')}<input type="range" min={10} max={28} value={style.size} onChange={e=>setStyle(s=>({...s,size:Number(e.target.value)}))}/><span>{style.size}px</span></label>
        <label>{t('Flowchart curve','Đường nối Flowchart')}<select value={style.curve} onChange={e=>setStyle(s=>({...s,curve:e.target.value as DiagramStyle['curve']}))}>{CURVES.map(x=><option key={x}>{x}</option>)}</select></label>
        {style.theme==='base'&&<><button type="button" onClick={()=>setStyle(s=>({...s,colors:{...PRESETS.Ocean.colors!,...s.colors}}))}>{t('Customize colors','Tùy chỉnh màu')}</button>{style.colors&&Object.entries(style.colors).map(([k,v])=><label key={k}>{k}<input type="color" aria-label={k} value={v} onChange={e=>setStyle(s=>({...s,colors:{...s.colors!,[k]:e.target.value}}))}/></label>)}</>}
        <button type="button" onClick={()=>{try{localStorage.setItem(key,JSON.stringify(checkedStyle(style)));setSaved(style);setNotice(t('Personal preset saved','Đã lưu preset cá nhân'))}catch{setNotice(t('Storage unavailable','Không thể lưu preset'))}}}>{t('Save personal preset','Lưu preset cá nhân')}</button>
        {saved&&<button type="button" onClick={()=>setStyle(saved)}>{t('Use personal preset','Dùng preset cá nhân')}</button>}
      </div>
      <div className="mg-style-live"><strong>Live preview</strong>{ready?<img src={result.url} alt="Styled Mermaid preview"/>:<small role="status">{error||(result.source===next&&result.error)||t('Rendering…','Đang kết xuất…')}</small>}<small>{t('Official renderer only; some diagram families ignore individual options.','Áp dụng cho kết xuất Mermaid; một số loại biểu đồ có thể không hỗ trợ từng tùy chọn.')}</small></div>
    </div>
    <footer><small role="status">{notice||t('Apply changes the draft. Save writes the file.','Apply đổi bản nháp. Save lưu vào tệp.')}</small><button type="button" onClick={()=>{try{if(onApply(withStyle(source),source))onClose()}catch(e){setNotice(String(e))}}}>{t('Reset style','Bỏ style')}</button><button type="button" disabled={!ready} onClick={()=>{if(onApply(next,source))onClose()}}>Apply style</button></footer>
  </section>
}
