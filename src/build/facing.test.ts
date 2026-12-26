import { expect, test } from 'vitest'
import { DEFAULT } from '../model/params'
import { MODERN_PRESETS } from '../modern'
import { modernShape } from './modern'
import { packShape, type Shape } from './pack'

/** A corner that faces no way turns black everything that touches it. */
const lost = (s: Shape) => [s.stone, s.glass, s.flame].flatMap(set => Object.entries(set).flatMap(([name, p]) => { for (let i = 0; i < p.nor.length; i += 3) if (!(Math.hypot(p.nor[i], p.nor[i + 1], p.nor[i + 2]) > 0.5)) return [name]; return [] }))
test('every corner of the Gothic church faces some way', () => { expect(lost(packShape(DEFAULT, 'church', 3))).toEqual([]) }, 30000)
test.each(MODERN_PRESETS)('every corner of $name faces some way', p => { expect(lost(modernShape(p.design, DEFAULT))).toEqual([]) }, 30000)
