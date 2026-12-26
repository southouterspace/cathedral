import { describe, expect, it } from 'vitest'
import { packDouble, packShape } from '../build/pack'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { symbolsOf } from '../model/symbols'
import { indoors } from './ground'
import { follow, way } from './procession'

const designs: [string, BayDesign][] = [...PRESETS.map(p => [p.id, p.design] as [string, BayDesign]), ['small', { ...DEFAULT, naveBays: 3, choirBays: 1, transeptBays: 0 }], ['stone screen', { ...DEFAULT, choirScreen: 'screen' }]]

describe.each(designs)('the way in: %s', (_, d) => {
  const s = packShape(d, 'church', 5), g = packDouble(d, 'church', 5).ground, list = way(s)
  it('never passes through stone', () => {
    const hits: string[] = []
    for (let t = 0; t < 400; t += 0.25) {
      const p = follow(list, t); if (p.done) break
      const i = Math.floor((p.x - g.x) / g.cell), j = Math.floor((p.z - g.z) / g.cell)
      if (g.solid[j * g.w + i]) hits.push(`${p.station}: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
    }
    expect([...new Set(hits)]).toEqual([])
  })
  it('begins under the sky and ends before the altar', () => {
    expect(indoors(s, list[0].x, 1.7, list[0].z)).toBe(false); expect(indoors(s, list.at(-1)!.x, 1.7, list.at(-1)!.z)).toBe(true)
  })
  it('has something to say at every stop', () => { for (const x of list) expect(symbolsOf(x.part).some(y => !x.title || y.title === x.title), x.part + x.title).toBe(true) })
})
