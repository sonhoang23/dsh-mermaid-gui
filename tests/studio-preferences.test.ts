import {describe,it,expect} from 'vitest'
import {translate,VI} from '../src/client/studio-preferences'
describe('studio shell localization',()=>{it('has a nonempty Vietnamese translation for every shell key',()=>{for(const key of Object.keys(VI) as (keyof typeof VI)[]){expect(translate('en',key)).toBe(key);expect(translate('vi',key).trim()).not.toBe('')}})})
