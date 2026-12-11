import {useSyncExternalStore} from 'react'
import {PREFS_KEY,defaultPreferences,normalizePreferences,parsePreferences} from '../core/studio-settings'
import type {StudioPreferences} from '../core/studio-settings'
const listeners=new Set<()=>void>()
let current:StudioPreferences|undefined
let storageFailed=false
const serverSnapshot=defaultPreferences()
function getSnapshot(){
 if(!current){try{current=parsePreferences(window.localStorage.getItem(PREFS_KEY))}catch{current=defaultPreferences();storageFailed=true}}
 return current
}
function publish(next:StudioPreferences){current=next;listeners.forEach(fn=>fn())}
function onStorage(event:StorageEvent){
 if(event.key!==PREFS_KEY&&event.key!==null)return
 try{if(event.storageArea!==window.localStorage)return}catch{return}
 storageFailed=false;publish(parsePreferences(event.key===null?null:event.newValue))
}
function subscribe(fn:()=>void){
 if(listeners.size===0&&typeof window!=='undefined')window.addEventListener('storage',onStorage)
 listeners.add(fn)
 return ()=>{listeners.delete(fn);if(!listeners.size&&typeof window!=='undefined')window.removeEventListener('storage',onStorage)}
}
function save(next:StudioPreferences){
 try{window.localStorage.setItem(PREFS_KEY,JSON.stringify(next));storageFailed=false}catch{storageFailed=true}
 publish(next)
}
type Key=Exclude<keyof StudioPreferences,'version'>
export function setStudioPreference<K extends Key>(key:K,value:StudioPreferences[K]|((old:StudioPreferences[K])=>StudioPreferences[K])){
 const base=getSnapshot(),next=normalizePreferences({...base,[key]:typeof value==='function'?(value as (old:StudioPreferences[K])=>StudioPreferences[K])(base[key]):value})
 if(JSON.stringify(base)!==JSON.stringify(next)||storageFailed)save(next)
}
export function resetStudioPreferences(){save(defaultPreferences())}
export function useStudioPreferences(){return useSyncExternalStore(subscribe,getSnapshot,()=>serverSnapshot)}
export function useStudioPreference<K extends Key>(key:K):[StudioPreferences[K],(value:StudioPreferences[K]|((old:StudioPreferences[K])=>StudioPreferences[K]))=>void]{
 const prefs=useStudioPreferences()
 return [prefs[key],value=>setStudioPreference(key,value)]
}
export function preferencesStorageFailed(){return storageFailed}
