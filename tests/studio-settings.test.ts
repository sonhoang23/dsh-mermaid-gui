import {describe,it,expect} from 'vitest'
import {defaultPreferences,normalizePreferences,parsePreferences} from '../src/core/studio-settings'
describe('Studio preference storage schema',()=>{
 it('round trips known presentation preferences',()=>{const v={...defaultPreferences(),locale:'vi',theme:'dark',focusCanvas:true,paletteWidth:150,inspectorWidth:250,horizontalInspector:true,minimap:true,snap:true,favorites:['mindmap','flowchart']};expect(parsePreferences(JSON.stringify(v))).toEqual(v)})
 it('uses defaults for corrupt, oversized, missing or future-version data',()=>{for(const raw of [null,'{','[]','{"version":2}','x'.repeat(8193)])expect(parsePreferences(raw)).toEqual(defaultPreferences())})
 it('validates each field, clamps widths and ignores document data',()=>{const v=normalizePreferences({version:1,locale:'xx',theme:'pink',focusCanvas:'true',paletteWidth:-50,inspectorWidth:999,horizontalInspector:true,minimap:1,snap:true,favorites:['mindmap','mindmap','bad',7],source:'secret',path:'/private'});expect(v).toEqual({...defaultPreferences(),paletteWidth:120,inspectorWidth:300,horizontalInspector:true,snap:true,favorites:['mindmap']});expect(normalizePreferences({version:1,paletteWidth:NaN,inspectorWidth:Infinity})).toEqual(defaultPreferences())})
})
