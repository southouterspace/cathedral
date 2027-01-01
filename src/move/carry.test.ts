// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { DEFAULT } from '../model/params'
import { load } from '../model/store'
import { pack, unpack } from './carry'
const KEY = 'cathedral.bay.v1', v = (id: string, naveSpan: number) => ({ id, name: id, at: 1, design: { ...DEFAULT, naveSpan } })
const old = { [KEY]: JSON.stringify({ design: { ...DEFAULT, naveSpan: 50 }, versions: [v('a', 40)] }), 'cathedral.flags': 'church' }
beforeEach(() => localStorage.clear())
test('an empty address receives everything, and only ours is packed', () => {
  localStorage.setItem(KEY, old[KEY]!); localStorage.setItem('cathedral.flags', 'church'); localStorage.setItem('other', 'x')
  const sent = pack(localStorage); expect(sent).toEqual(old); localStorage.clear()
  expect(unpack(sent, localStorage, 9)).toBe(2); expect(load().design.naveSpan).toBe(50); expect(load().versions.map(x => x.id)).toEqual(['a']); expect(localStorage.getItem('cathedral.flags')).toBe('church')
})
test('a design already here is never written over, and carrying twice adds nothing', () => {
  localStorage.setItem(KEY, JSON.stringify({ design: { ...DEFAULT, naveSpan: 30 }, versions: [v('b', 20)] })); localStorage.setItem('cathedral.flags', 'organ')
  expect(unpack(old, localStorage, 9)).toBe(2); expect(unpack(old, localStorage, 10)).toBe(0)
  expect(load().design.naveSpan).toBe(30); expect(load().versions.map(x => [x.id, x.design.naveSpan])).toEqual([['b', 20], ['a', 40], ['carried-9', 50]]); expect(localStorage.getItem('cathedral.flags')).toBe('organ')
})
test('nonsense is refused', () => { for (const x of [null, 3, 'ready', { [KEY]: '{' }, { [KEY]: 7 }]) expect(unpack(x, localStorage, 1)).toBe(0); expect(localStorage.length).toBe(0) })
