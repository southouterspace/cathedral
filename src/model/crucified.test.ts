import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { build } from '../build/church'
import { sizeOf } from '../build/crucifix'
import { CRUCIFIED, CROSSES, CROSS_PRE } from './crucified'
import { DEFAULT } from './params'
import { standing } from './saints'
import { readDesign } from './store'

const dir = 'public/statues/crucified/', on = (d = DEFAULT) => standing(build(d, 'church', 0).niches, d).filter(s => s.niche.role === 'corpus')

test('every figure of the Crucified is carved, as tall as it is said to be, and its hands reach the beam', () => {
  expect(readdirSync(dir).sort()).toEqual(CRUCIFIED.map(c => `${c.id}.glb`).sort())
  for (const c of CRUCIFIED) {
    const f = readFileSync(`${dir}${c.id}.glb`), g = JSON.parse(f.subarray(20, 20 + f.readUInt32LE(12)).toString()) as { meshes: { primitives: { attributes: { POSITION: number } }[] }[]; accessors: { min: number[]; max: number[] }[]; nodes: { scale?: number[]; translation?: number[] }[] }
    const a = g.accessors[g.meshes[0].primitives[0].attributes.POSITION], k = g.nodes[0].scale ?? [1, 1, 1], t = g.nodes[0].translation ?? [0, 0, 0], at = (v: number[], i: number) => v[i] * k[i] + t[i]
    expect(Math.abs(at(a.max, 1) - at(a.min, 1) - c.high), c.id).toBeLessThan(0.02)
    // At the size he is hung, his fingertips stay on the wood.
    const s = sizeOf(1); expect(Math.max(at(a.max, 0), -at(a.min, 0)) * s.k, c.id).toBeLessThan(s.half)
  }
})
test('he hangs over the choir and on the altar, and another figure or cross survives saving', () => {
  expect(on().map(s => s.id)).toEqual(expect.arrayContaining(['rood/corpus/0', 'altar/corpus/0'])); expect(on().every(s => s.who === CROSS_PRE + DEFAULT.corpus)).toBe(true)
  const d = readDesign({ ...DEFAULT, corpus: 'reigning', cross: 'tree' })!; expect([d.corpus, d.cross]).toEqual(['reigning', 'tree']); expect(on(d).every(s => s.who === CROSS_PRE + 'reigning')).toBe(true)
  const one = readDesign({ ...DEFAULT, saints: `rood/corpus/0=${CROSS_PRE}atrest.stone` })!; expect(on(one).map(s => s.who).sort()).toEqual([CROSS_PRE + 'atrest', CROSS_PRE + DEFAULT.corpus])
})
test('no one else is set on a cross, and he is not set in the niche of a saint', () => {
  const other = { ...DEFAULT, saints: 'rood/corpus/0=francis.marble' }; expect(on(other).every(s => s.who.startsWith(CROSS_PRE))).toBe(true)
  const id = standing(build(DEFAULT, 'church', 0).niches, DEFAULT).find(s => s.niche.role === 'jamb')!.id, d = { ...DEFAULT, saints: `${id}=${CROSS_PRE}reigning.stone` }
  expect(standing(build(d, 'church', 0).niches, d).find(s => s.id === id)!.who.startsWith(CROSS_PRE)).toBe(false)
})
test('each form of cross is built, and the plain figure is kept for a church that has not turned these on', () => {
  for (const c of CROSSES) expect(on({ ...DEFAULT, cross: c.id }).length, c.id).toBe(2)
  expect(on({ ...DEFAULT, corpus: 'simple' })).toEqual([])
})
