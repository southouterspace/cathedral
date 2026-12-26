import { expect, test } from 'vitest'
import { crossings, readDrawn, settle, withDrawn, writeDrawn } from './compass'
import { guides } from './figure'
import { DEFAULT, derive } from './params'

test('a circle settles on the lines around it, and is read back', () => {
  const c = settle('circle', 'section', [0.1, 0.05], [9.8, 0.4], [0, 10], [0, 30], [], 0.4)
  expect(c).toEqual({ k: 'circle', s: 'section', x: 0, y: 0, r: 10 }); expect(readDrawn(writeDrawn([c]))).toEqual([c])
  expect(readDrawn('[{"k":"circle","s":"section","x":0,"y":0,"r":-4},{"k":"star"},7]')).toEqual([]); expect(readDrawn('}')).toEqual([])
})
test('two equal circles through each other cross in a vesica', () => {
  const [p, q] = crossings({ k: 'circle', s: 'plan', x: 0, y: 0, r: 2 }, { k: 'circle', s: 'plan', x: 2, y: 0, r: 2 })
  expect(p[0]).toBeCloseTo(1); expect(Math.abs(p[1] - q[1])).toBeCloseTo(2 * Math.sqrt(3))
})
test('the lines of the building can be set on what was drawn', () => {
  const g = derive(DEFAULT), list = guides(DEFAULT, g, 'section', 0), mine = withDrawn(list, writeDrawn([{ k: 'circle', s: 'section', x: 0, y: 10, r: 7.7 }]), 'section')
  expect(mine.find(l => l.id === 'figureMid')!.snaps[0].at).toBeCloseTo(10); expect(mine.find(l => l.id === 'arcadeTop')!.snaps.some(s => Math.abs(s.at - 17.7) < 1e-6)).toBe(true)
  expect(withDrawn(list, '', 'section')).toBe(list)
})
