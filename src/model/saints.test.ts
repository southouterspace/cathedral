import { expect, test } from 'vitest'
import { build } from '../build/church'
import { DEFAULT } from './params'
import { readSaints, standing, writeSaints } from './saints'
import { readDesign } from './store'

const niches = build(DEFAULT, 'church', 0).niches

test('every niche for a statue has a saint, and the west doors begin with the Lord', () => {
  const all = standing(niches, DEFAULT)
  expect(all.length).toBeGreaterThan(40); expect(new Set(all.map(s => s.id)).size).toBe(all.length)
  expect(all[0].who).toBe('christ'); expect(all.every(s => s.who)).toBe(true)
  expect(all.find(s => s.where === 'Lady chapel')?.who).toBe('our-lady')
})
test('a choice changes one place alone, and survives saving', () => {
  const id = standing(niches, DEFAULT)[4].id, saints = `${id}=francis.marble`, d = readDesign({ ...DEFAULT, saints })!
  expect(d.saints).toBe(saints)
  const was = standing(niches, DEFAULT), now = standing(niches, d)
  expect(now.filter((s, i) => s.who !== was[i].who || s.finish !== was[i].finish).map(s => [s.id, s.who, s.finish])).toEqual([[id, 'francis', 'marble']])
  expect(writeSaints(readSaints('x=nobody.gold;<script>=peter;a/b/1=none'))).toBe('a/b/1=none')
})
