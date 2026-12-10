import {describe,it,expect} from 'vitest'
import {readChart,writeChart} from '../src/core/safe-chart'
import type {ChartKind} from '../src/core/safe-chart'
const fixtures:Record<ChartKind,string>={
  "pie": "pie showData title Work\n  \"Focus\" : 40\n  \"Meetings\" : 20\n",
  "xy": "xychart-beta\n  title \"Revenue\"\n  x-axis [Q1, Q2, Q3]\n  y-axis \"Sales\" 0 --> 100\n  bar [30, 50, 70]\n",
  "radar": "radar-beta\n  axis Speed, Cost, Quality\n  curve TeamA{3, 4, 5}\n  max 5\n",
  "sankey": "sankey-beta\n\nInput,Process,10\nProcess,Output,8\n",
  "quadrant": "quadrantChart\n  title Priorities\n  x-axis Low effort --> High effort\n  y-axis Low impact --> High impact\n  quadrant-1 Strategic\n  TaskA: [0.2, 0.8]\n"
}
describe('strict chart adapters',()=>{
  for(const [kind,source] of Object.entries(fixtures) as [ChartKind,string][]){
    it('round trips '+kind,()=>{
      const r=readChart(source,kind);if(!r.ok)throw Error(r.reason)
      expect(readChart(writeChart(r.ir),kind)).toEqual(r)
      expect(readChart(source+' %% unsupported\n',kind).ok).toBe(false)
    })
  }
  it('rejects zero or duplicate pie slices',()=>{
    expect(readChart(fixtures.pie+' "Focus": 20\n','pie').ok).toBe(false)
    expect(readChart(fixtures.pie.replace('40','0'),'pie').ok).toBe(false)
  })
  it('rejects mismatched XY and radar series dimensions',()=>{
    expect(readChart(fixtures.xy.replace('30, 50, 70','30, 50'),'xy').ok).toBe(false)
    expect(readChart(fixtures.radar.replace('3, 4, 5','3, 4'),'radar').ok).toBe(false)
    expect(readChart(fixtures.radar.replace('max 5','max 4'),'radar').ok).toBe(false)
  })
  it('rejects circular and quoted Sankey flows',()=>{
    expect(readChart(fixtures.sankey+'Output,Input,3\n','sankey').ok).toBe(false)
    expect(readChart(fixtures.sankey+' "A,B",C,3\n','sankey').ok).toBe(false)
  })
  it('rejects invalid quadrant coordinates and duplicate directives',()=>{
    expect(readChart(fixtures.quadrant.replace('0.2','1.2'),'quadrant').ok).toBe(false)
    expect(readChart(fixtures.quadrant+' quadrant-1 Duplicate\n','quadrant').ok).toBe(false)
  })
  it('refuses injected row data at writer boundary',()=>{
    const r=readChart(fixtures.pie,'pie');if(!r.ok)throw Error(r.reason)
    r.ir.chartRows.push({type:'slice',cells:['Extra','10\n "Hidden": 5']})
    expect(()=>writeChart(r.ir)).toThrow()
  })
})
