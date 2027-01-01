import { expect, test } from 'vitest'
import { analyse } from '../structure/analyse'
import { figure, guides, moveKnot } from './figure'
import { DEFAULT, derive, PRESETS, type BayDesign } from './params'

const levels = (d: BayDesign) => { const g = derive(d), f = figure(d, g); return [f.low, g.arcadeTop, f.mid, g.triTop, g.spring, f.high].map(v => v / g.H) }

test('the middle line carries the storeys, and brings them back', () => {
  const up = { ...DEFAULT, ...moveKnot(DEFAULT, 'figureMid', 0.55) }, was = levels(DEFAULT), now = levels(up)
  expect(up.figureMid).toBe(0.55); expect(up.figureLow).toBeCloseTo(0.275, 3); expect(up.figureHigh).toBeCloseTo(0.775, 3)
  expect(now[1]).toBeCloseTo(was[1] * 1.1, 3)
  expect(now.every((v, i) => v > was[i])).toBe(true)
  levels({ ...up, ...moveKnot(up, 'figureMid', 0.5) }).forEach((v, i) => expect(v).toBeCloseTo(was[i], 2))
})

test.each(PRESETS.map(p => [p.id, p.design] as const))('every line of %s can be moved anywhere without breaking the design', (_, design) => {
  // Several views draw the same line, so a design already judged is not judged again.
  const judged = new Set<string>()
  for (const view of ['section', 'elevation', 'plan', 'other'] as const) {
    for (const l of guides(design, derive(design), view, 0)) for (const at of [-5, l.at * 1.2, 400, ...l.snaps.slice(0, 2).map(s => s.at)]) {
      const g = derive({ ...design, ...l.move(at, true) } as BayDesign), next = { ...design, ...l.move(at, true) } as BayDesign
      expect(g.arcadeTop).toBeLessThan(g.triTop); expect(g.triTop).toBeLessThan(g.H)
      expect(Object.values(next).every(v => typeof v !== 'number' || Number.isFinite(v))).toBe(true)
      const key = JSON.stringify(next); if (judged.has(key)) continue
      judged.add(key); expect(Number.isFinite(analyse(next).safety)).toBe(true)
    }
  }
})

test('the crown caught on the square or the triangle is ruled by it again', () => {
  const free = PRESETS[2].design, g = derive(free), crown = guides(free, g, 'section', 0).find(l => l.id === 'crown')!
  expect(crown.move(crown.snaps[0].at)).toEqual({ scheme: 'quadratum' }); expect(crown.move(crown.snaps[1].at)).toEqual({ scheme: 'triangulum' })
  expect(crown.move(30)).toMatchObject({ scheme: 'free' })
})
