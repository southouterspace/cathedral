import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'
import { STATUES, statuesFor } from './statues'
import { REGIONS } from '../view/statueMaterials'

const file = (id: string) => `public/statues/${id}.glb`

test('every saint has a carved file, and every file a saint', () => {
  expect(readdirSync('public/statues').filter(f => f.endsWith('.glb')).sort()).toEqual(STATUES.map(s => `${s.id}.glb`).sort())
})
test.each(STATUES.map(s => s.id))('%s is light enough to walk past and holds three levels of detail', id => {
  expect(existsSync(file(id))).toBe(true)
  const b = readFileSync(file(id)), json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
  expect(b.length).toBeLessThan(500 * 1024)
  const triangles = json.meshes.map((m: { primitives: { indices: number }[] }) => json.accessors[m.primitives[0].indices].count / 3)
  expect(triangles).toHaveLength(3)
  expect(triangles[0]).toBeLessThanOrEqual(44000); expect(triangles[1]).toBeLessThan(triangles[0] / 4); expect(triangles[2]).toBeLessThan(triangles[1] / 4)
})
test('every attribute gives its source, and custom without a text says so', () => {
  for (const s of STATUES) for (const a of s.attributes) {
    expect(a.source, `${s.id}: ${a.what}`).not.toBe('')
    if (/custom(?! house)/.test(a.meaning)) expect(a.source).toBe('Tradition')
  }
})
test('paint names only parts the material knows', () => { for (const s of STATUES) for (const r of Object.keys(s.paint)) expect(REGIONS).toContain(r) })
test('each place in the church has its figures', () => {
  expect(statuesFor('jamb')).toHaveLength(16)
  expect(statuesFor('trumeau').map(s => s.id)).toEqual(['christ', 'our-lady'])
  expect(statuesFor('rood').map(s => s.id)).toEqual(['mary-sorrows', 'john-sorrows'])
  expect(statuesFor('altar')).toHaveLength(4)
})
