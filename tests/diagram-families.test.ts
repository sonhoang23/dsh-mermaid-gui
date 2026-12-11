import {describe,it,expect} from 'vitest'
import {FAMILIES,familyByKind,filterFamilies,FAMILY_GROUPS} from '../src/core/diagram-families'
import {DIAGRAMS} from '../src/core/diagram-registry'
describe('diagram family catalog',()=>{
 it('uses the exact registry templates and covers all families once',()=>{expect(FAMILIES).toHaveLength(28);expect(new Set(FAMILIES.map(f=>f.kind)).size).toBe(DIAGRAMS.length);for(const f of FAMILIES){expect(f.template).toBe(DIAGRAMS.find(d=>d.kind===f.kind)?.template);expect(f.en).toBeTruthy();expect(f.vi).toBeTruthy();expect(FAMILY_GROUPS).toContain(f.group)}})
 it('filters by purpose and group, including Vietnamese without accents',()=>{expect(filterFamilies('quy trinh','Process','vi').map(f=>f.kind)).toContain('flowchart');expect(filterFamilies('gantt','Data','en')).toEqual([]);expect(filterFamilies('database','Software','en').map(f=>f.kind)).toContain('er');expect(familyByKind('unknown')).toBeUndefined()})
})
