import {describe,expect,it} from 'vitest'
import {readGantt,writeGantt,readKanban,writeKanban,ganttReferenced,validDate} from '../src/core/safe-planning'
describe('strict Gantt adapter',()=>{
  it('round-trips date, duration, dependency, statuses and section order',()=>{
    const r=readGantt('gantt\n title Project\n dateFormat YYYY-MM-DD\n section First\n Plan :done, a, 2026-01-01, 2026-01-03\n section Second\n Build :crit, active, b, after a, 2d\n Release :milestone, c, after b, 0d')
    if(!r.ok)throw Error(r.reason)
    expect(ganttReferenced(r.ir,'a')).toBe(true);expect(readGantt(writeGantt(r.ir))).toEqual(r)
    r.ir.sections.reverse();expect(()=>writeGantt(r.ir)).toThrow()
  })
  it('rejects invalid calendar dates',()=>{expect(validDate('2026-02-29')).toBe(false);expect(validDate('2024-02-29')).toBe(true)})
  it.each(['gantt\n section A\n Task :a, 2026-01-01, 2d','gantt\n dateFormat YYYY-MM-DD\n excludes weekends\n section A\n Task :a, 2026-01-01, 2d','gantt\n dateFormat YYYY-MM-DD\n section A\n Task :a, after b, 2d','gantt\n dateFormat YYYY-MM-DD\n section A\n Task :a, 2026-01-01, 0d','gantt\n dateFormat YYYY-MM-DD\n section A\n Task :a, 2026-02-31, 2d'])('protects unsupported Gantt source %s',s=>expect(readGantt(s).ok).toBe(false))
})
describe('strict Kanban adapter',()=>{
  it('preserves columns, cards, order and moving cards',()=>{
    const r=readKanban('kanban\n  Todo[To do]\n    a[Plan]\n    b[Build]\n  Done[Completed]\n    c[Review]')
    if(!r.ok)throw Error(r.reason)
    r.ir.columns[1].cards.push(r.ir.columns[0].cards.shift()!)
    expect(readKanban(writeKanban(r.ir))).toEqual(r)
  })
  it.each(['kanban\n Todo[To do]\n   a[Plan]\n     b[Nested]','kanban\n Todo[To do]\n   a[Plan]\n   a[Build]','kanban\n Todo[To do]\n   a[Plan]@{ assigned: Ada }','kanban\n Todo[To do]\n   %% comment'])('protects unsupported Kanban source %s',s=>expect(readKanban(s).ok).toBe(false))
})
