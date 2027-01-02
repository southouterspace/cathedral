import { expect, test } from 'vitest'
import { existsSync } from 'node:fs'
import { BARE, masterOf, MASTERS, PRE } from '../model/masters'
import { type BayDesign, DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { readSaints, scaleOf, standing } from '../model/saints'
import { build } from './church'
import { crossBays, greatSpots } from './great'

const church = build(DEFAULT, 'church', 0), all = standing(church.niches, DEFAULT), places = all.filter(s => s.niche.usual && s.niche.role !== 'corpus')

test('each of the masterworks has a place of its own, true to size, and a picture to choose it by', () => {
  expect(places.map(s => s.who).sort()).toEqual(MASTERS.map(m => PRE + m.id).sort())
  for (const s of places) { expect(scaleOf(s), s.who).toBe(1); expect(s.where).toBeTruthy() }
  for (const m of MASTERS) expect(existsSync(`public/masters/${m.id}.jpg`), m.id).toBe(true)
})
test('none of them stands in the wall, or under a consecration cross', () => {
  const { l, g } = { l: lay(DEFAULT), g: lay(DEFAULT).g }, face = g.outer - g.outerWall / 2
  for (const s of places) {
    const n = s.niche, half = masterOf(s.who)!.size[2] / 2, out = face - (Math.abs(Math.cos(n.turn)) > 0.5 ? Math.abs(n.x) : Math.abs(n.z))
    expect(out, s.who).toBeGreaterThanOrEqual(n.role === 'relief' ? 0 : half)
    if (n.y < 0.7) expect(crossBays(l).some(z => Math.abs(z - n.z) < 0.1), s.who).toBe(false)
  }
})
test('they can be left out, and a church of any size keeps only those it has room for', () => {
  expect(greatSpots({ ...DEFAULT, great: 'no' }, lay({ ...DEFAULT, great: 'no' }))).toEqual([])
  for (const p of [{ naveBays: 1, choirBays: 0, transeptBays: 0 }, { naveBays: 24, choirBays: 12 }, { bayLength: 6, aisleSpan: 6 }, { crosses: 'no' }, { chapels: { side: 'both' } }] as Partial<BayDesign>[]) {
    const d = { ...DEFAULT, ...p } as BayDesign, spots = greatSpots(d, lay(d))
    expect(new Set(spots.map(s => s.id)).size).toBe(spots.length); expect(new Set(spots.map(s => `${s.x} ${s.z}`)).size).toBe(spots.length)
  }
})
test('a scan fits any niche, in bare stone, and a relief only the wall', () => {
  const niche = all.find(s => s.niche.role === 'jamb')!, wall = places.find(s => s.niche.role === 'relief')!
  const d = { ...DEFAULT, saints: `${niche.id}=masters/pieta.gildedWood;${wall.id}=peter.marble;${all[0].id}=masters/taddei-tondo` }, now = standing(church.niches, d), who = (id: string) => now.find(s => s.id === id)!
  expect(readSaints(d.saints).size).toBe(3)
  const p = who(niche.id); expect(p.who).toBe('masters/pieta'); expect(BARE).toContain(p.finish); expect(p.finish).toBe('marble'); expect(scaleOf(p) * 1.72).toBeLessThanOrEqual(niche.niche.height * 0.5 + 1e-6)
  expect(who(wall.id).who).toBe('masters/taddei-tondo'); expect(who(all[0].id).who).toBe('christ')
})
