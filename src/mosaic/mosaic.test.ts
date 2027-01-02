import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { CELL, lay, sketch, type Cartoon } from './lay'
import { designById, DESIGNS, place, SHELVES } from './library'
import passages from './library.passages.json'
import { targets } from './MosaicPanel'
import { addSkin, unroll, type Flesh, type Surface } from './skin'

const wall = (id: string, group?: string): Surface => ({ id, name: id, kind: 'wall', group, nu: 1, nv: 1, pos: new Float32Array([0, 0, 0, 4, 0, 0, 0, 3, 0, 4, 3, 0]) })

test('every design can be shown, with its meaning, its model and its place in time', () => {
  expect(new Set(DESIGNS.map(d => d.id)).size).toBe(DESIGNS.length)
  for (const d of DESIGNS) {
    for (const t of [d.name, d.text, d.source, d.after, d.note]) { expect(t.trim(), d.id).toBe(t); expect(t.length, d.id).toBeGreaterThan(3); expect(t, d.id).not.toMatch(/['"—]/) }
    expect(SHELVES.some(s => s.id === d.shelf), d.id).toBe(true)
    expect(d.suits.length, d.id).toBeGreaterThan(0)
    expect(existsSync(`public/mosaics/${d.id.replace(':', '-')}.webp`), d.id).toBe(true)
    if (d.art.file) expect(existsSync(`public/${d.art.file}`), d.id).toBe(true)
  }
})

test('every quotation is word for word in its source', () => {
  const kept: Record<string, { source: string; passage: string }> = passages, own = DESIGNS.filter(d => d.quote && !d.art.scene)
  for (const d of own) { expect(kept[d.quote!], d.quote).toBeTruthy(); expect(kept[d.quote!].passage).toContain(d.quote); expect(d.source).toContain(kept[d.quote!].source) }
  expect(Object.keys(kept).sort()).toEqual([...new Set(own.map(d => d.quote!))].sort())
})

test('changing the picture keeps the way the stones were set by hand', () => {
  const a = { ...place('w', designById('gold')!), tilt: 14, tessera: 7, scale: 1.4 }, b = place('w', designById('stars')!, a)
  expect(b).toMatchObject({ surface: 'w', design: 'stars', tilt: 14, tessera: 7, scale: 1, border: 'lines' })
})

test('stones fill the ground, keep the colours of the cartoon and come out the same every time', () => {
  const w = 160, h = 120, rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgba.set(Math.hypot(x - 80, y - 60) < 34 ? [180, 30, 30, 255] : [30, 60, 160, 255], (y * w + x) * 4)
  const cartoon: Cartoon = { w, h, rgba }, a = lay(cartoon, { width: 0.6, size: 0.01, variety: 0, seed: 3 }), b = lay(cartoon, { width: 0.6, size: 0.01, variety: 0, seed: 3 })
  expect(a.cell).toBeCloseTo(0.01 * CELL, 3)
  expect(a.count).toBeGreaterThan(0.75 * 60 * 45); expect(a.count).toBeLessThan(1.35 * 60 * 45)
  expect(b.place).toEqual(a.place)
  const at = (x: number, y: number) => { const i = (Math.floor(y * a.rows) * a.cols + Math.floor(x * a.cols)) * 4; return a.colour.slice(i, i + 3) }
  expect(at(0.5, 0.5)[0]).toBeGreaterThan(at(0.5, 0.5)[2]); expect(at(0.05, 0.05)[2]).toBeGreaterThan(at(0.05, 0.05)[0])
})

test('the quick state shows the same picture on a grid of the same size', () => {
  const w = 160, h = 120, rgba = new Uint8ClampedArray(w * h * 4), inside = new Uint8Array(w * h).fill(1)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { rgba.set(Math.hypot(x - 80, y - 60) < 34 ? [180, 30, 30, 255] : [30, 60, 160, 0], (y * w + x) * 4); if (x < 20) inside[y * w + x] = 0 }
  const o = { width: 0.6, size: 0.01, variety: 0, seed: 3 }, q = sketch({ w, h, rgba, inside }, o), a = lay({ w, h, rgba, inside }, o)
  expect([q.cols, q.rows, q.cell]).toEqual([a.cols, a.rows, a.cell]); expect(q.count / a.count).toBeGreaterThan(0.75); expect(q.count / a.count).toBeLessThan(1.3)
  const at = (x: number, y: number) => { const i = (Math.floor(y * q.rows) * q.cols + Math.floor(x * q.cols)) * 4; return [...q.colour.slice(i, i + 4)] }
  expect(at(0.5, 0.5)).toEqual([180, 30, 30, 255]); expect(at(0.3, 0.1)).toEqual([30, 60, 160, 128])
  for (let y = 0; y < q.rows; y++) for (let x = 0; x < Math.floor(q.cols * 0.1); x++) expect(q.place[(y * q.cols + x) * 4 + 3]).toBe(0)
})

test('a surface keeps its true size when unrolled, faces the viewer and leaves its openings open', () => {
  const s: Surface = { ...wall('w'), holes: [[[0.25, 0.25], [0.5, 0.25], [0.5, 0.75], [0.25, 0.75]]] }, k = unroll(s); expect(k.w).toBeCloseTo(4); expect(k.h).toBeCloseTo(3)
  const f: Flesh = { pos: [], nor: [], uv: [], idx: [] }; addSkin(f, s, k); let area = 0
  for (let i = 0; i < f.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => f.idx[i + j] * 3); const t = ((f.pos[b] - f.pos[a]) * (f.pos[c + 1] - f.pos[a + 1]) - (f.pos[c] - f.pos[a]) * (f.pos[b + 1] - f.pos[a + 1])) / 2; expect(t).toBeGreaterThan(0); area += t }
  expect(area).toBeCloseTo(12 - 1.5, 3); expect(f.nor.slice(0, 3)).toEqual([0, 0, 1])
  const n = 24, dome: Surface = { ...wall('d'), kind: 'dome', nu: n, nv: 1, pos: new Float32Array([0, 2].flatMap(y => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * 3, y, Math.sin(a) * 3] }).flat())) }
  expect(unroll(dome).w).toBeCloseTo(Math.PI * 3, 1)
})

test('surfaces that share a mosaic are offered together, and the holiest place first', () => {
  const t = targets([wall('a', 'aisle'), wall('b', 'aisle'), wall('c'), { ...wall('e'), kind: 'apse' }])
  expect(t.map(x => x.id)).toEqual(['e', 'aisle', 'a', 'b', 'c'])
})
