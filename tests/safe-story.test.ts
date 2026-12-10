import {describe,it,expect} from 'vitest'
import {readStory,writeStory} from '../src/core/safe-story'
const journey="journey\n  title Onboarding\n  section Start\n    Register : 4 : User\n    Confirm : 3 : User, Team\n",timeline="timeline\n  title Project history\n  section Planning\n    2026 : Research : Design\n    2027 : Release\n"
describe('strict story adapters',()=>{
  it('round trips ordered journey sections, scores and actors',()=>{
    const r=readStory(journey,'journey');if(!r.ok)throw Error(r.reason)
    expect(readStory(writeStory(r.ir),'journey')).toEqual(r)
    expect(r.ir.sections[0].entries[1].details).toEqual(['User','Team'])
  })
  it('rejects invalid scores, duplicates, missing sections and unsupported metadata',()=>{
    for(const s of [journey.replace(': 4 :',': 6 :'),journey.replace('User, Team','User, User'),journey.replace('  section Start\n',''),journey+' %% comment\n'])expect(readStory(s,'journey').ok).toBe(false)
  })
  it('round trips multiple timeline events and continuation',()=>{
    const r=readStory(timeline.replace(': Research : Design',': Research\n      : Design'),'timeline');if(!r.ok)throw Error(r.reason)
    expect(r.ir.sections[0].entries[0].details).toEqual(['Research','Design'])
    expect(readStory(writeStory(r.ir),'timeline')).toEqual(r)
  })
  it('preserves ungrouped timelines and refuses mixed sections',()=>{
    const s=timeline.replace('  section Planning\n',''),r=readStory(s,'timeline');if(!r.ok)throw Error(r.reason)
    expect(r.ir.sections[0].label).toBe('')
    expect(readStory(writeStory(r.ir),'timeline')).toEqual(r)
    expect(readStory(s+' section New\n  2028 : Update\n','timeline').ok).toBe(false)
  })
  it('rejects duplicate periods and invalid empty event',()=>{
    expect(readStory(timeline+' 2026 : Repeat\n','timeline').ok).toBe(false)
    expect(readStory(timeline+' 2028 :\n','timeline').ok).toBe(false)
  })
  it('guards writer against loss and injected statements',()=>{
    const r=readStory(journey,'journey');if(!r.ok)throw Error(r.reason)
    r.ir.sections[0].entries[0].details=['User\n section Extra']
    expect(()=>writeStory(r.ir)).toThrow()
  })
})
