import { expect, test } from 'vitest'
import { build } from '../build/church'
import { analyseChurch } from '../structure/church'
import { repair } from '../structure/repair'
import { alike, facing, patchOf, readOwn, withPatch, type Own } from './own'
import { DEFAULT } from './params'
import { readDesign } from './store'

const pier: Own = { set: 'frame', place: 'nave, pier 3, south side' }, bay: Own = { set: 'aisle', place: 'nave, bay 3, south side' }
test('one part leaves the others and can come back', () => {
  const one = { ...DEFAULT, own: withPatch(DEFAULT, pier, { pierShafts: 12, leafRows: DEFAULT.leafRows }) }
  expect(patchOf(one, pier)).toEqual({ pierShafts: 12 }); expect(alike(one, pier)).toBe('')
  expect(facing(pier).place).toBe('nave, pier 3, north side'); expect(readDesign(JSON.parse(JSON.stringify(one)))!.own).toBe(one.own)
  expect(readOwn('{"frame|x":{"naveSpan":4},"rubbish|x":{"lights":2},"aisle|y":{"lights":"many"}}')).toEqual({})
  expect(readOwn('not json')).toEqual({})
})
test('it is built once, in its own shape, and every other window keeps its picture', () => {
  const plain = build(DEFAULT, 'church', 1, true), own = withPatch({ ...DEFAULT, own: withPatch(DEFAULT, pier, { pierDiameter: 9 }) }, bay, { lights: 1 }), b = build({ ...DEFAULT, own }, 'church', 1, true)
  expect(b.groups.frame.at.length).toBe(plain.groups.frame.at.length - 1); expect(b.groups[`own frame|${pier.place}`].at).toHaveLength(1)
  const pane = Object.keys(b.alone)[0], was = plain.groups.aisle.at.find(p => p.id === bay.place)!
  expect(b.alone[pane]).toEqual({ pane: 'aisle', turn: was.pane }); expect(b.windows[pane].lancets).toHaveLength(1)
  for (const p of b.groups.aisle.at) expect(p.pane).toBe(plain.groups.aisle.at.find(q => q.id === p.id)!.pane)
})
test('one weak pier is found, and mended first', () => {
  const thin = { ...DEFAULT, own: withPatch(DEFAULT, pier, { pierDiameter: 0.8 }) }, a = analyseChurch(thin)
  expect(a.status).not.toBe('stands'); expect(a.worst.label).toContain(pier.place)
  const r = repair(thin, analyseChurch); expect(r.sound).toBe(true); expect(r.design).toEqual(DEFAULT)
})
