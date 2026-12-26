import { expect, test } from 'vitest'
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
