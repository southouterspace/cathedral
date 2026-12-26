import * as THREE from 'three'
import { expect, test } from 'vitest'
import { DEFAULT, PRESETS } from '../model/params'
import { unroll } from '../mosaic/skin'
import { indoors } from '../view/ground'
import { build } from './church'
import { surfaces } from './surfaces'

const standing = (d = DEFAULT, scope: 'bay' | 'church' = 'church') => { const b = build(d, scope, 5, true); return { b, list: surfaces(d, { scope, dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, g]) => [k, g.at])) }) } }

test('every place for mosaic has its own name, a real size and no broken point', () => {
  for (const scope of ['church', 'bay'] as const) for (const { design } of PRESETS) {
    const { list } = standing(design, scope), names = new Set(list.map(s => s.id))
    expect(names.size).toBe(list.length); expect(list.length).toBeGreaterThan(30)
    for (const s of list) { expect(s.pos.every(Number.isFinite), s.id).toBe(true); const k = unroll(s); expect(Math.min(k.w, k.h), s.id).toBeGreaterThan(0.3); for (const [u, v] of s.outline ?? []) expect(u >= 0 && u <= 1 && v >= 0 && v <= 1, s.id).toBe(true) }
  }
})

test('each one faces somebody standing in the church', () => {
  const { b, list } = standing(), at = (s: (typeof list)[number], i: number, j: number) => new THREE.Vector3().fromArray(s.pos, (j * (s.nu + 1) + i) * 3)
  for (const s of list) {
    const i = s.nu >> 1, j = s.nv >> 1, o = at(s, i, j), n = at(s, i + 1, j).sub(o).cross(at(s, i, j + 1).sub(o)).normalize(), c = at(s, i, j).add(at(s, i + 1, j + 1)).multiplyScalar(0.5)
    if (s.kind === 'floor') expect(n.y).toBeGreaterThan(0.99)
    else if (s.kind !== 'wall') expect(n.y, s.id).toBeLessThan(0)
    c.addScaledVector(n, 1.2); if (s.kind !== 'floor') expect(indoors(b as never, c.x, Math.max(0.2, c.y), c.z), s.id).toBe(true)
  }
})

test('high vaults end at their crown and stand within the height of the church', () => {
  const { b, list } = standing(), high = list.filter(s => s.group?.startsWith('vault nave'))
  expect(high.length).toBe(4 * (b.plan.nave + 1))
  for (const s of high) { const top = s.pos[s.pos.length - 2]; expect(Math.abs(top - b.dims.H)).toBeLessThan(0.05); for (let i = 1; i < s.pos.length; i += 3) expect(s.pos[i]).toBeLessThan(b.dims.H + 0.6) }
})
