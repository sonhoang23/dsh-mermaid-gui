import {describe,it,expect} from 'vitest'
import {freshId} from '../src/core/fresh-id'
describe('explicit auto IDs',()=>{it('skips existing IDs and fills first gap',()=>{expect(freshId('Card',['Card1','Card3','Task2'])).toBe('Card2');expect(freshId('State',[])).toBe('State1')})})
