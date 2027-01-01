import { expect, test } from 'vitest'
import { shatterPacked } from '../build/shatter'
import { CHAPELS_DEFAULT, type ChapelsDesign } from '../chapels/design'
import { sunk, within } from '../chapels/crypt'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { analyseChurch } from './church'
import { vaultStrip } from './crypt'
import { repair } from './repair'

const under = (c: Partial<ChapelsDesign>, p: Partial<BayDesign> = {}): BayDesign => ({ ...DEFAULT, ...p, chapels: { ...CHAPELS_DEFAULT, ...c } })
const at = (d: BayDesign, part: string) => analyseChurch(d).checks.find(c => c.part === part)

test('a church with no crypt and no hollows is weighed as before', () => {
  const plain = analyseChurch(DEFAULT), fitted = analyseChurch(under({ tomb: 'no' }))
  expect(fitted.checks).toEqual(plain.checks)
})
test('every crypt stands under every church as it is first built, and weakens nothing much', () => {
  for (const { id, design } of PRESETS) for (const crypt of ['shrine', 'hall', 'ring'] as const) {
    const d = { ...design, chapels: { ...CHAPELS_DEFAULT, crypt } }; if (!lay(d).crypt) continue
    const a = analyseChurch(d), was = analyseChurch(design), c = a.checks.find(x => x.part === 'crypt')!
    expect(c.safety, `${id} ${crypt}`).toBeGreaterThan(1.5); expect(a.checks.some(x => x.part === 'footing')).toBe(false)
    const g = (x: typeof a) => x.checks.find(k => k.part === 'ground')!.safety; expect(g(a)).toBeLessThan(g(was)); expect(g(a)).toBeGreaterThan(g(was) * 0.9)
  }
})
test('columns crush when they are thin or the stone is soft', () => {
  const s = (column: number, p: Partial<BayDesign> = {}) => at(under({ crypt: 'hall', column }, p), 'crypt')!.safety
  expect(s(0.24)).toBeLessThan(s(0.36)); expect(s(0.36)).toBeLessThan(s(0.6)); expect(s(0.24, { pierStone: 'brick' })).toBeLessThan(1); expect(s(0.5, { pierStone: 'brick' })).toBeGreaterThan(1.5)
})
test('footings left high beside a deep gallery are undermined in soft ground, and not in rock, on piles or beside a shallow room', () => {
  const s = (p: Partial<BayDesign>, crypt: 'ring' | 'hall' = 'ring') => at(under({ crypt, footings: 'shallow' }, p), 'footing')?.safety
  expect(s({ soil: 'clay' })).toBeLessThan(1); expect(s({ soil: 'clay' })).toBeLessThan(s({ soil: 'sand' })!); expect(s({ soil: 'rock' })).toBeGreaterThan(5); expect(s({ soil: 'clay' }, 'hall')).toBeGreaterThan(1.5); expect(s({ soil: 'clay', foundation: 'piles' })).toBeUndefined()
})
test('deeper niches leave less wall, and frames take nothing from it', () => {
  const s = (depth: number) => at(under({ statues: 'cut', depth, tomb: 'no' }), 'niche')!.safety
  expect(s(0.5)).toBeLessThan(s(0.25)); expect(s(0.5)).toBeGreaterThan(1.5); expect(at(under({ tomb: 'no' }), 'niche')).toBeUndefined()
})
test('a vault is safe when it is thick and falls when it is a skin', () => {
  const v = (t: number) => vaultStrip({ half: 1.3, rise: 0.5, t, cover: 0.5, density: 2300, on: x => (Math.abs(x) < 0.2 ? 200000 : 0) }).safety
  expect(v(0.3)).toBeGreaterThan(v(0.05)); expect(v(0.05)).toBeLessThan(1)
})
test('"Fix it" thickens the columns and takes the footings down, and keeps the rest of the chapels', () => {
  const a = repair(under({ crypt: 'hall', column: 0.24, lady: 2 }, { pierStone: 'brick' }), analyseChurch); expect(a.sound).toBe(true); expect(a.changed).toContain('chapels'); expect(a.design.chapels!.column).toBeGreaterThan(0.24); expect(a.design.chapels!.lady).toBe(2)
  const b = repair(under({ crypt: 'ring', footings: 'shallow' }, { soil: 'sand' }), analyseChurch); expect(b.sound).toBe(true); expect(b.design.chapels!.footings).toBe('deep'); expect(b.changed).toEqual(['chapels'])
})
test('a crypt that fails takes its floor and its choir with it, and leaves the church standing', () => {
  for (const crypt of ['shrine', 'hall', 'ring'] as const) {
    const d = under({ crypt }), l = lay(d), hole = sunk(l.crypt!, l), w = shatterPacked(d, 'crypt', {}, 'church')
    expect(Object.keys(w.stone).sort()).toEqual(['crypt', 'fittings'])
    for (const k of ['crypt', 'fittings']) {
      const { chunk, tag, pos, kind } = w.stone[k]!; let fell = 0, wrong = 0
      for (let i = 0; i < tag.length; i += 97) if (chunk[i * 4 + 3] < 1e5) { fell++; if (tag[i] < 4 || !within(hole, chunk[i * 4], chunk[i * 4 + 2])) wrong++ }
      expect(fell, `${crypt} ${k}`).toBeGreaterThan(10); expect(wrong).toBe(0); expect(fell).toBeLessThan(tag.length / 97); expect(pos.some(Number.isNaN)).toBe(false); expect(kind.length).toBe(tag.length)
    }
  }
  // When the footings slide, the choir comes down as well, and the west front does not.
  const w = shatterPacked(under({ crypt: 'ring' }), 'footing', {}, 'church'); expect(w.stone.frame).toBeDefined(); expect(w.stone.crypt).toBeDefined(); expect(w.stone['west front']).toBeUndefined()
  expect(shatterPacked(under({ crypt: 'hall' }), 'vault', {}, 'church').stone.crypt).toBeUndefined()
}, 30000)
