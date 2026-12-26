import { expect, test } from 'vitest'
import { DEFAULT, type BayDesign } from '../model/params'
import { packShape, type Shape } from './pack'
import { forget, remember } from './remember'

test('work is done again only when something it read has changed', () => {
  let times = 0
  const make = (from: { a: number; deep: { b: number[]; c: number } }) => remember('test', from, f => { times++; return f.a + f.deep.b[1] })
  expect(make({ a: 1, deep: { b: [0, 2], c: 5 } })).toBe(3); expect(make({ a: 1, deep: { b: [9, 2], c: 6 } })).toBe(3); expect(times).toBe(1)
  expect(make({ a: 1, deep: { b: [0, 4], c: 5 } })).toBe(5); expect(times).toBe(2)
})

const sum = (s: Shape) => [s.stone, s.glass, s.flame].flatMap(set => Object.entries(set).map(([k, p]) => { let a = 0; for (const list of [p.pos, p.nor, p.uv, p.kind, p.idx]) for (let i = 0; i < list.length; i++) a = (a * 31 + Math.round(list[i] * 1e4)) | 0; return `${k} ${a}` }))
test.each<Partial<BayDesign>>([{ towerHeight: 230 }, { kings: 9 }, { naveSpan: 42 }, { pierStone: 'sandstone' }, { altarCandles: 2 }])('a remembered church is the same as one built afresh: %o', p => {
  packShape(DEFAULT, 'church', 3)
  const quick = packShape({ ...DEFAULT, ...p }, 'church', 3); forget()
  const fresh = packShape({ ...DEFAULT, ...p }, 'church', 3)
  expect(sum(quick)).toEqual(sum(fresh)); expect([quick.niches, quick.fitted, quick.places]).toEqual([fresh.niches, fresh.fitted, fresh.places])
}, 30000)
