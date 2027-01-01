import { describe, expect, it } from 'vitest'
import { commission, WISH } from './guide/commission'
import { isOutside, LIGHTING_DEFAULT, readLighting } from './design'

describe('the plain guide', () => {
  it('gives a whole scheme that is kept when saved, whatever is chosen', () => {
    for (const first of ['both', 'hidden', 'lanterns'] as const) for (const outside of ['dark', 'doors', 'whole'] as const) for (const vault of ['shadow', 'soft', 'bright'] as const) {
      const x = commission({ ...WISH, first, outside, vault, warm: '2400' }); expect(readLighting(JSON.parse(JSON.stringify(x)))).toEqual(x)
      expect(x.groups.some(q => q.on && isOutside(q.station))).toBe(outside !== 'dark'); expect(x.groups.find(q => q.station === 'altar')!.on).toBe(true)
    }
  })
  it('leaves nothing hanging where only the stone should be seen', () => { expect(commission({ ...WISH, first: 'hidden' }).groups.filter(q => q.station === 'lanterns' && q.on)).toHaveLength(0) })
  it('comes back to the first scheme with the suggested answers', () => { expect(commission(WISH).scenes).toEqual(LIGHTING_DEFAULT.scenes) })
})
