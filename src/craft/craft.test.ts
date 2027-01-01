import { describe, expect, test } from 'vitest'
import { PRESETS } from '../model/params'
import { fromFile } from '../model/store'
import { judgeChurch } from '../structure/church'
import { repair } from '../structure/repair'
import { begin, church, openChurch } from './church'
import { createHistory } from './history'
import { createMeasures, dialsOf } from './measures'
import type { Dial } from '../ui/kit/Dials'
import { see } from './sight'
import { mend } from './solve'

const beauvais = PRESETS.find(p => p.id === 'beauvais')!.design
const m = createMeasures<{ a: number; n: number; c: string }>({ a: { kind: 'number', label: 'Span', period: [5, 10], hard: [1, 20], unit: 'pieds', metres: 0.5 }, n: { kind: 'number', label: 'Arches', period: [1, 4], whole: true }, c: { kind: 'choice', label: 'Head', options: [{ value: 'round', label: 'Round arch' }] } }, { a: 7, n: 2, c: 'round' })

describe('measures', () => {
  test('takes, holds back, and refuses, and says which', () => {
    const r = m.set({ a: 7, n: 2, c: 'round' }, { Span: '8 m', n: 2.6, c: 'flat', wdith: 3 })
    expect(r.next).toEqual({ a: 16, n: 3, c: 'round' })
    expect(r.notes.map(n => n.key)).toEqual(['a']); expect(r.notes[0].text).toContain('Beyond the period')
    expect(r.refused.map(x => x.key)).toEqual(['c', 'wdith'])
    expect(m.set(r.next, { a: 99 }).notes[0].text).toContain('Held at 20')
  })
  test('reads anything without breaking', () => { for (const x of [null, 4, 'x', [], { a: NaN, n: 'two', c: 9 }, { a: '9' }]) expect(m.read(x)).toEqual({ a: 7, n: 2, c: 'round' }); expect(m.read({ a: 500 }).a).toBe(20) })
  test('every preset survives the church’s own measures', () => { for (const p of PRESETS) expect(church.measures.read(p.design)).toMatchObject(Object.fromEntries(Object.entries(p.design).filter(([k]) => k in church.measures.fields))) })
})
test('history groups one pull and takes it back', () => {
  let t = 0; const h = createHistory(0, { clock: () => t }); h.push(1, 'a'); t = 100; h.push(2, 'a'); t = 5000; h.push(3, 'a')
  h.undo(); expect(h.now()).toBe(2); h.undo(); expect(h.now()).toBe(0); expect(h.undo()).toBe(false); h.redo(); expect(h.now()).toBe(2)
})
describe('the church', () => {
  test('steps are all kept or none, and trying keeps nothing', () => {
    const s = openChurch(), was = s.now()
    expect(s.act([{ tool: 'church', action: 'set', values: { naveSpan: 50 } }, { tool: 'church', action: 'set', values: { navSpan: 1 } }])).toMatchObject({ ok: false, kept: false }); expect(s.now()).toBe(was)
    expect(s.try([{ tool: 'church', action: 'set', values: { pierDiameter: 2 } }]).findings.grade).not.toBe('stands'); expect(s.now()).toBe(was)
  })
  test('one pier is shaped by itself, and forgets what it shares', () => {
    const s = openChurch(), only = 'frame: nave, pier 3, north side'
    expect(s.act([{ tool: 'church', action: 'set', only, values: { pierShafts: 8 } }]).ok).toBe(true); expect(s.now().design.own).toContain('pier 3, north side')
    expect(s.act([{ tool: 'church', action: 'set', only, values: { naveSpan: 40 } }]).error).toContain('same for every frame')
    s.act([{ tool: 'church', action: 'set', only, values: { pierShafts: s.now().design.pierShafts } }]); expect(s.now().design.own).toBe('')
  })
  const judge = (d: typeof beauvais) => judgeChurch(d, null).checks.map(c => ({ id: 'church.' + c.part, label: c.label, margin: c.safety, grade: c.status, why: c.why })), put = (d: typeof beauvais, k: string, v: number) => church.measures.set(d, { [k]: v }).next
  test('the same mending as the button in the app', () => {
    const mine = mend(beauvais, judge, put, church.knobs!), theirs = repair(beauvais, d => judgeChurch(d, null)); expect(mine.sound).toBe(true); expect([...mine.changed].sort()).toEqual([...theirs.changed].sort())
  })
  test('the same mending, told what to keep', () => {
    const kept = mend(beauvais, judge, put, church.knobs!, ['pierDiameter', 'buttressDepth']); expect(kept.sound).toBe(true); expect(kept.next.buttressDepth).toBe(beauvais.buttressDepth)
  })
  test('a line rests where it is told to', () => {
    const s = openChurch(); expect(s.act([{ tool: 'church', action: 'draw', line: 'aisle', to: '1 : 2 to the nave' }]).ok).toBe(true); expect(s.now().design.aisleSpan / s.now().design.naveSpan).toBeCloseTo(0.5, 2)
    s.act([{ tool: 'church', action: 'draw', line: 'crown', to: 40 }]); expect(s.now().design.vaultHeight * 0.3248).toBeCloseTo(40, 1)
  })
  test('reach stops before anything gives way', () => {
    const s = openChurch(begin(PRESETS.find(p => p.id === 'chartres')!.design)), r = s.reach('church', 'vaultHeight') as { most: number }
    expect(s.try([{ tool: 'church', action: 'set', values: { vaultHeight: r.most } }]).findings.grade).toBe('stands'); expect(s.try([{ tool: 'church', action: 'set', values: { vaultHeight: r.most + 3 } }]).findings.grade).not.toBe('stands')
  })
  test('meanings come from the sources or not at all', () => { const s = openChurch(); expect(JSON.stringify(s.meaning('12'))).toContain('source'); expect(s.meaning('gargoyle')).toHaveProperty('error') })
  test('what it makes opens in the app', () => { const s = openChurch(), w = s.now(); expect(fromFile(JSON.stringify({ app: 'cathedral', kind: 'bay', version: 1, name: 'x', ...w }))?.design).toEqual(w.design) })
  test('trouble in the bells does not stop the mending of the stone, and is told', () => {
    const s = openChurch({ ...begin(beauvais), belfry: { ...begin(beauvais).belfry, timber: 0.15, largest: 2.7 } }); expect(s.judge().some(f => f.id.startsWith('belfry.') && f.grade !== 'stands')).toBe(true)
    const r = s.act([{ tool: 'church', action: 'mend' }]); expect(r.findings.trouble.some(f => f.id.startsWith('church.'))).toBe(false); expect(r.said.at(-1)).toContain('elsewhere'); expect(s.reach('church', 'naveBays')).toHaveProperty('most')
  })
  test('a new beginning forgets parts shaped alone', () => { const s = openChurch(); s.act([{ tool: 'church', action: 'set', only: 'frame: nave, pier 3, north side', values: { pierShafts: 8 } }, { tool: 'church', action: 'begin', model: 'chartres' }]); expect(s.now().design.own).toBe('') })
  test('aims one measure at a proportion', () => {
    const s = openChurch(), r = s.act([{ tool: 'church', action: 'aim', measure: 'chapelDepth', fact: 'lengthMetres', to: 4.3, times: 'insideWidthMetres' }]), f = church.facts!(s.now()); expect(r.error).toBeUndefined(); expect(Number(f.lengthMetres) / Number(f.insideWidthMetres)).toBeCloseTo(4.3, 2)
    expect(s.act([{ tool: 'church', action: 'aim', measure: 'chapelDepth', fact: 'lengthMetres', to: 900 }]).error).toContain('within the period')
  })
  test('the towers are judged and shown as they are built', () => {
    const s = openChurch(), was = s.now().belfry; s.act([{ tool: 'belfry', action: 'set', values: { top: 'openwork', rows: 2 } }, { tool: 'belfry', action: 'set', only: 'tower: north', values: { top: 'lead' } }]); expect(s.now().belfry).toMatchObject({ top: 'openwork', north: { top: 'lead' } })
    const a = see({ ...s.now(), belfry: was }, 'towers', 90, 90).rgb, b = see(s.now(), 'towers', 90, 90).rgb; expect(a.reduce((n, v, i) => n + Number(v !== b[i]), 0)).toBeGreaterThan(300)
  }, 60_000)
  test('a panel can take the same measures', () => { const d: Dial[] = dialsOf(church.measures, 'pier'); expect(d.find(x => x.key === 'pierDiameter')?.range?.slice(0, 2)).toEqual([3, 8]) })
})
