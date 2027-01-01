import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { MASTERS } from './masters'

test('every scan is listed, and every listed scan is there', () => {
  expect(readdirSync('public/statues/masters').sort()).toEqual(MASTERS.map(m => `${m.id}.glb`).sort())
})

test.each(MASTERS)('$id is the size the list says, and stands on the floor', m => {
  const b = readFileSync(`public/statues/masters/${m.id}.glb`), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
  const near = g.nodes.find((n: { name: string }) => n.name === 'lod0'), box = g.accessors[g.meshes[near.mesh].primitives[0].attributes.POSITION]
  m.size.forEach((s, i) => expect(Math.abs((box.max[i] - box.min[i]) * near.scale[i] - s)).toBeLessThan(0.02))
  expect(Math.abs(box.min[1] * near.scale[1])).toBeLessThan(0.01)
  expect(g.nodes.map((n: { name: string }) => n.name)).toEqual(['lod0', 'lod1', 'lod2'])
})

test('every scan may be published, and says where it came from', () => {
  for (const m of MASTERS) {
    expect(['Public domain', 'CC0', 'CC BY 4.0']).toContain(m.scan.licence)
    expect(m.scan.url).toMatch(/^https:\/\//)
  }
})
