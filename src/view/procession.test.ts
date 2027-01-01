import { describe, expect, it } from 'vitest'
import { packDouble, packShape } from '../build/pack'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { STORY } from '../model/story'
import { CLIMAX } from '../model/windows'
import { indoors } from './ground'
import { follow, tale, way } from './procession'

const designs: [string, BayDesign][] = [...PRESETS.map(p => [p.id, p.design] as [string, BayDesign]), ['small', { ...DEFAULT, naveBays: 3, choirBays: 1, transeptBays: 0 }], ['stone screen', { ...DEFAULT, choirScreen: 'screen' }]]

describe.each(designs)('the way in: %s', (_, d) => {
  const s = packShape(d, 'church', 5), g = packDouble(d, 'church', 5).ground, list = way(s)
  it.each([['in', way], ['through the story', tale]] as const)('never passes through stone on the way %s', (_, make) => {
    const list = make(s), hits: string[] = []
    for (let t = 0; t < 4000; t += 0.25) {
      const p = follow(list, t); if (p.done) break
      const i = Math.floor((p.x - g.x) / g.cell), j = Math.floor((p.z - g.z) / g.cell)
      if (g.solid[j * g.w + i]) hits.push(`${p.station}: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
    }
    expect([...new Set(hits)]).toEqual([])
  })
  it('begins under the sky and ends before the altar', () => {
    expect(indoors(s, list[0].x, 1.7, list[0].z)).toBe(false); expect(indoors(s, list.at(-1)!.x, 1.7, list.at(-1)!.z)).toBe(true)
  })
  it('tells the story in order, each promise before its answer', () => {
    const told = s.story.filter(w => w.side === 'type').flatMap(w => w.pairs), order = STORY.map(p => p.id).filter(id => told.includes(id))
    expect(told).toEqual(order); expect(new Set(told).size).toBe(told.length)
    const heard = tale(s).flatMap(x => (x.read?.scene ? [x.read.scene] : [])); expect(new Set(heard).size).toBe(heard.length); for (const id of [...told, ...Object.values(CLIMAX)]) { const p = STORY.find(p => p.id === id)!; expect(heard).toContain(p.type.scene); expect(heard.indexOf(p.fulfilment.scene)).toBe(heard.indexOf(p.type.scene) + 1) }
  })
})
