import { expect, test } from 'vitest'
import { DEFAULT } from '../model/params'
import { SECTIONS } from './controls'
import { chosen, MODELS } from './begin'

test('every shape on offer stays within its own part and the range of its controls', () => {
  for (const [id, list] of Object.entries(MODELS)) {
    const section = SECTIONS.find(s => s.id === id)!
    for (const m of list) for (const [key, v] of Object.entries(m.patch)) {
      const c = section.controls.find(c => c.key === key)
      expect(c, `${id} ${key}`).toBeDefined()
      if (c && 'range' in c) { expect(Number(v)).toBeGreaterThanOrEqual(c.range[0]); expect(Number(v)).toBeLessThanOrEqual(c.range[1]) }
      expect(chosen(m, { ...DEFAULT, ...m.patch })).toBe(true)
    }
    for (const a of list) expect(list.filter(b => chosen(b, { ...DEFAULT, ...a.patch }))).toEqual([a])
  }
})
