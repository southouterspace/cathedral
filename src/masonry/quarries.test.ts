import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { kindOf, LAYERS, placeOf, surfaceOf, TONES, toneOf } from '../build/stone'
import { DEFAULT, type BayDesign } from '../model/params'
import { analyse } from '../structure/analyse'
import { MATERIALS } from '../structure/materials'
import { paintSurface } from '../view/surfaces'
import { billOf } from './cut'
import { grained } from './grained'
import { MASONRY_DEFAULT, readMasonry, shaping, type MasonryDesign } from './design'
import { grainOf, linear, meanOf, rowsOf, ROWS } from './grain'
import { HUES, LIGHT_TO_DARK, lightness, NO_STONES, QUARRIES, rockAt } from './quarries'

const withStones = (p: Partial<MasonryDesign>): BayDesign => ({ ...DEFAULT, masonry: shaping({ ...MASONRY_DEFAULT, ...p }) })
const all = (id: string) => Object.fromEntries(Object.keys(NO_STONES).map(k => [k, id]))

describe('the library', () => {
  it('runs from light to dark with every colour, and names a source for each stone', () => {
    expect(new Set(QUARRIES.map(q => q.id)).size).toBe(QUARRIES.length)
    for (const q of QUARRIES) { expect(q.source, q.id).toMatch(/^https:\/\//); expect(q.id).not.toContain(' '); for (const c of [q.tone, q.shine, q.cloud?.[0], q.vein?.[0], q.speck?.[0]]) if (c) expect(c).toMatch(/^#[0-9a-f]{6}$/) }
    for (const h of Object.keys(HUES)) expect(QUARRIES.filter(q => q.hue === h).length, h).toBeGreaterThan(2)
    expect(lightness(LIGHT_TO_DARK[0].tone)).toBeGreaterThan(0.9); expect(lightness(LIGHT_TO_DARK.at(-1)!.tone)).toBeLessThan(0.3)
  })
  it('gives each stone a grain of its own, near the colour it is named for', () => {
    for (const q of QUARRIES) {
      expect(rowsOf(q, false)).toHaveLength(ROWS * 4); expect(rowsOf(q, true).every(Number.isFinite)).toBe(true)
      const at = grainOf(q), seen = Array.from({ length: 300 }, (_, i) => [...at(i * 0.013, i * 0.007, 0.4)]), spread = Math.max(...seen.map(c => c[1])) - Math.min(...seen.map(c => c[1]))
      expect(spread, q.id).toBeGreaterThan(0.008); expect(seen.flat().every(c => c >= 0 && c <= 1), q.id).toBe(true)
      meanOf(q).forEach((c, k) => expect(Math.abs(Math.sqrt(c) - Math.sqrt(linear(q.tone)[k])), q.id).toBeLessThan(0.22))
    }
  })
})
describe('stones in the church', () => {
  it('lays the stone into a still and leaves the mortar its own colour', () => {
    const s = paintSurface('ashlar', MASONRY_DEFAULT), c = grained(s, 3.6, QUARRIES.find(q => q.id === 'prato')!, false); let stone = 0, lime = 0, n = 0, m = 0
    for (let i = 0; i < c.length; i += 404) { if (s.normal[i + 3] < 5) { lime += c[i]; m++ } else if (s.normal[i + 3] > 51) { stone += c[i]; n++ } }
    expect(m).toBeGreaterThan(20); expect(lime / m).toBeGreaterThan(1.5 * (stone / n))
  }, 30000)
  it('changes nothing until one is chosen', () => {
    const d = withStones({})
    for (const [part, finish] of [['pier', 'dressed'], ['arcade', 'wall'], ['vault', 'web'], ['buttress', 'wall'], ['floor', 'paving']] as const) expect(kindOf(d, part, finish)).toBe(kindOf({ ...d, masonry: { ...d.masonry!, ...NO_STONES } }, part, finish))
    expect(rockAt(d, 'pier')).toBe(MATERIALS[DEFAULT.pierStone]); expect(rockAt(d, 'web')).toBe(MATERIALS[DEFAULT.vaultStone])
  })
  it('puts each stone in its own place, and leaves floors, gilding and figures alone', () => {
    const d = withStones({ stoneWall: 'caen', stonePier: 'vosges', stoneShaft: 'purbeck', stoneArch: 'prato', stoneWeb: 'kent-tufa', stoneButtress: 'volvic' })
    expect([toneOf(d, 'arcade', 'wall'), toneOf(d, 'pier', 'dressed'), toneOf(d, 'pier', 'shaft'), toneOf(d, 'vault', 'dressed'), toneOf(d, 'vault', 'web'), toneOf(d, 'flyer', 'dressed')]).toEqual(['quarry caen', 'quarry vosges', 'quarry purbeck polished', 'quarry prato', 'quarry kent-tufa', 'quarry volvic'])
    expect(placeOf('floor', 'paving')).toBe(null); expect(toneOf(d, 'vault', 'gold')).toBe('gold')
    for (const t of QUARRIES) expect(TONES).toContain(`quarry ${t.id} polished`)
  })
  it('lays stone courses where brick was', () => { const d = { ...withStones({ stoneWall: 'ham' }), pierStone: 'brick' as const }; expect(LAYERS).toContain(surfaceOf(d, 'arcade', 'wall')); expect(surfaceOf(d, 'arcade', 'wall')).toBe('ashlar') })
  it('cuts shafts apart from the pier only when they have their own stone, and keeps the building whole', () => {
    const count = (d: BayDesign) => { const fin = new Set<string>(); let n = 0; for (const g of Object.values(build(d, 'church', 1).groups)) for (const p of g.pieces) { fin.add(p.finish); n += (p.geometry.index?.count ?? p.geometry.attributes.position.count) } return { fin, n } }
    const plain = count(withStones({})), own = count(withStones({ stoneShaft: 'purbeck' })), tall = count(withStones({ stoneShaft: 'purbeck', shafts: 'monolith' }))
    expect(plain.fin.has('shaft')).toBe(false); expect(own.fin.has('shaft')).toBe(true); expect(tall.fin.has('stem')).toBe(true); expect(own.n).toBe(plain.n)
  }, 60000)
  it('weighs and bears as the stone does', () => {
    const plain = analyse(withStones({})), heavy = analyse(withStones(all('galicia'))), soft = analyse(withStones({ stonePier: 'tuffeau' }))
    const pier = (a: typeof plain) => a.checks.find(c => c.part === 'pier' && /crush/i.test(c.label))?.safety ?? a.checks.find(c => c.part === 'pier')!.safety
    expect(pier(soft)).toBeLessThan(pier(plain)); expect(JSON.stringify(heavy)).not.toBe(JSON.stringify(plain))
    const d = withStones({}); expect(billOf(d, { ...MASONRY_DEFAULT, ...all('galicia') }).tonnes / billOf(d, MASONRY_DEFAULT).tonnes).toBeGreaterThan(1.05)
    expect(rockAt(withStones({ stoneWeb: 'caen', stoneArch: 'kent-tufa' }), 'web').strength).toBe(MATERIALS.tufa.strength)
  })
  it('reads back what was saved, and drops a stone it does not know', () => {
    const m = readMasonry(JSON.parse(JSON.stringify({ ...MASONRY_DEFAULT, stoneWall: 'caen', stonePier: 'cheese' })))!
    expect(m.stoneWall).toBe('caen'); expect(m.stonePier).toBe('')
  })
})
