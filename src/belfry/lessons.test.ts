import { describe, expect, test } from 'vitest'
import { belfryTowers } from '../build/front'
import { DEFAULT, PIED, type BayDesign } from '../model/params'
import { bellsIn, churchChecks } from '../structure/church'
import { analyseBelfry } from './analyse'
import { aim, carry, swallowed } from './carry'
import { BELFRY_DEFAULT, clampBelfry } from './design'
import { recommend } from './guide'
import { ANSWERS, answer, better, LESSONS, type Answers, type Know } from './lessons'
import { stagesOf } from './stage'
import type { Whole } from './whole'

const clad = (w: Whole): BayDesign => ({ ...DEFAULT, towerHeight: w.height / PIED, towerWall: w.wall / PIED, spireHeight: w.spire / PIED, belfryLights: w.openings, stage: stagesOf(w) }), kept = new Map<string, ReturnType<Know>>()
const know: Know = w => { const key = JSON.stringify(w), had = kept.get(key); if (had) return had; const d = clad(w), towers = belfryTowers(d), k = { towers, carry: carry(w, towers), checks: [...analyseBelfry(w, towers).checks, ...churchChecks(d, bellsIn(d, w)).checks.filter(c => c.part === 'tower' || c.part === 'spire').map(c => ({ ...c, part: `church ${c.part}` }))] }; kept.set(key, k); return k }
const bare: Whole = { ...BELFRY_DEFAULT, height: DEFAULT.towerHeight * PIED, wall: DEFAULT.towerWall * PIED, spire: DEFAULT.spireHeight * PIED, openings: DEFAULT.belfryLights }, start: Whole = { ...bare, ...recommend(bare, know(bare).towers) }

describe('how far bells carry', () => {
  const c = know(start).carry
  test('agrees with bells that were measured', () => {
    // Valencia: 72 to 83 dB(A) in the streets below eleven bells of 10 t. Sydney: 64 to 76 within 50 m of 2 to 4 t.
    expect(c.near).toBeGreaterThan(70); expect(c.near).toBeLessThan(86); expect(c.calls).toBeGreaterThan(600); expect(c.reaches).toBeLessThan(20000)
    expect(swallowed(1000)).toBeCloseTo(3.7, 1); expect(swallowed(250)).toBeCloseTo(1, 1)
  })
  test('each lesson is true of the reckoning', () => {
    const of = (p: Partial<Whole>) => know({ ...start, ...p }).carry
    expect(of({ largest: start.largest * 1.26 }).made - c.made).toBeCloseTo(3, 0)
    expect(of({ hanging: 'still' }).reaches).toBeLessThan(c.reaches); expect(of({ height: start.height * 1.3 }).calls).toBeGreaterThan(c.calls)
    expect(of({ openWide: 0.25, openTall: 0.4 }).escapes).toBeLessThan(c.escapes - 0.2)
    expect(aim({ gap: 0.5, slope: 30 }, 0)).toBeGreaterThan(aim({ gap: 0.5, slope: 60 }, 0)); expect(aim({ gap: 0.5, slope: 30 }, 1)).toBeLessThan(aim({ gap: 0.5, slope: 60 }, 1))
    // More small bells add little reach, as the lesson on harmony says.
    expect(of({ count: 8 }).reaches / c.reaches).toBeLessThan(1.15)
    expect(c.at(2000, true)).toBeGreaterThan(c.at(2000, false)); expect(c.at(500, true)).toBeGreaterThan(c.at(1000, true))
  })
})

describe('the guide', () => {
  test('every change it offers keeps the checks and does what it says', () => {
    for (const l of LESSONS) { const b = better(l.id, start, know); if (!b) continue; const k = know(b.whole); expect(k.checks.filter(x => x.status !== 'stands').map(x => x.part), l.id).toEqual([]); if (l.id !== 'harmony') expect(k.carry.calls * k.carry.reaches, l.id).toBeGreaterThan(know(start).carry.calls * know(start).carry.reaches) }
    const weak = { ...start, largest: 2.7, swing: 80 }; expect(know(weak).checks.some(c => c.status !== 'stands')).toBe(true); expect(better('strength', weak, know)).not.toBeNull()
  })
  test('the questions always end in a sound belfry, and a wider hearing carries farther', () => {
    const got = (p: Partial<Answers>) => { const w = answer({ ...ANSWERS, ...p }, start, know), k = know(w); expect(k.checks.filter(c => c.status !== 'stands').map(c => c.part), JSON.stringify(p)).toEqual([]); expect(clampBelfry('largest', w.largest)).toBe(w.largest); return k.carry }
    const parish = got({ hear: 'parish' }), town = got({ hear: 'town' }), country = got({ hear: 'country' }), free = got({ hear: 'country', stone: 'change' })
    expect(town.reaches).toBeGreaterThan(parish.reaches); expect(country.reaches).toBeGreaterThan(town.reaches); expect(free.calls * free.reaches).toBeGreaterThanOrEqual(country.calls * country.reaches)
    got({ ring: '1', hear: 'country' }); got({ ring: '8', voice: 'scale' }); got({ move: 'still', hear: 'country' }); got({ ring: '2', voice: 'chord', stone: 'change', hear: 'parish' })
  })
})
