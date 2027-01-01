import { expect, test } from 'vitest'
import { LAND_DEFAULT, pack, SIDE } from '../land/design'
import { DEFAULT, PRESETS } from './params'
import { fromFile, readDesign, toFile } from './store'
test('a saved file opens as the same design', async () => {
  const d = PRESETS[3].design, back = fromFile(await toFile('Beauvais', d).text())
  expect(back).toEqual({ name: 'Beauvais', design: d })
})
test('bad files are refused, and bad values are repaired', () => {
  expect(fromFile('not json')).toBeNull(); expect(readDesign({ a: 1 })).toBeNull()
  const d = readDesign({ ...DEFAULT, soil: 'custard', naveSpan: Infinity, lights: 1e9 })!
  expect(d.soil).toBe('gravel'); expect(d.naveSpan).toBe(DEFAULT.naveSpan); expect(d.lights).toBe(12)
})
test('a file saved with one of the old modern churches opens as its traditional design', () => {
  const back = fromFile(JSON.stringify({ name: 'Old', design: DEFAULT, modern: { structure: 'hall' } }))
  expect(back).toEqual({ name: 'Old', design: DEFAULT })
})
test('the shape of the land is kept with the design', async () => {
  const moved = new Float32Array(SIDE * SIDE); moved[20000] = 3.5; const land = { ...LAND_DEFAULT, form: 'spur' as const, floor: 1.5, moved: pack(moved) }
  expect(fromFile(await toFile('On a spur', DEFAULT, { land }).text())?.land).toEqual(land); expect(fromFile(await toFile('Plain', DEFAULT).text())).not.toHaveProperty('land')
})
