import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { kindOf, LAYERS, surfaceOf, toneOf } from '../build/stone'
import { DEFAULT, type BayDesign } from '../model/params'
import { analyse } from '../structure/analyse'
import { MATERIALS } from '../structure/materials'
import { paintSurface } from '../view/surfaces'
import { billOf } from './cut'
import { NO_DRESS, type Dress } from './dress'
import { grained } from './grained'
import { headsOf, secondMask, STRIPE } from './laid'
import { copyOf } from './mix'
import { MASONRY_DEFAULT, readMasonry, shaping, type MasonryDesign } from './design'
import { grainOf, linear, meanOf, rowsOf, ROWS } from './grain'
import { HUES, LIGHT_TO_DARK, lightness, NO_STONES, PLACE_IDS, QUARRIES, quarry, rockAt } from './quarries'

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
    const s = paintSurface('ashlar', MASONRY_DEFAULT), c = grained(s, 3.6, { first: { q: quarry('prato')!, polished: false } }, 'ashlar'); let stone = 0, lime = 0, n = 0, m = 0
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
    expect([toneOf(d, 'arcade', 'wall'), toneOf(d, 'pier', 'dressed'), toneOf(d, 'pier', 'shaft'), toneOf(d, 'vault', 'dressed'), toneOf(d, 'vault', 'web'), toneOf(d, 'flyer', 'dressed')]).toEqual(['place wall', 'place pier', 'place shaft', 'place arch', 'place web', 'place buttress'])
    expect(toneOf(d, 'floor', 'paving')).toBe('paving'); expect(toneOf(d, 'vault', 'gold')).toBe('gold')
    expect(toneOf(withStones({ stoneFloor: 'verona' }), 'floor', 'paving')).toBe('place floor'); expect(toneOf(d, 'window', 'dressed')).toBe('place wall'); expect(toneOf(withStones({ stoneTracery: 'beer' }), 'window', 'dressed')).toBe('place tracery')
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

describe('two stones in one place', () => {
  const striped = (place: 'wall' | 'pier' | 'arch' | 'floor', x: Partial<Dress>, more: Partial<MasonryDesign> = {}): MasonryDesign => ({ ...MASONRY_DEFAULT, stoneWall: 'carrara', stonePier: 'carrara', stoneArch: 'carrara', stoneFloor: 'carrara', ...more, dress: { ...NO_DRESS, [place]: { ...NO_DRESS[place], with: 'siena-dark', ...x } } })
  it('changes stone only at a bed joint, and comes round without a seam', () => {
    for (const [every, band, course] of [[1, 1, 0.36], [2, 1, 0.36], [3, 2, 0.5], [12, 6, 0.2]]) {
      const m = striped('wall', { every, band }, { course }), k = secondMask(m, 'wall'), { tile, heads } = headsOf(m, 'wall'), long = k.tiles * tile, joints = Array.from({ length: k.tiles }, (_, t) => heads.map(h => h + t * tile)).flat()
      expect((k.tiles * heads.length) % (every + band)).toBe(0)
      let turns = 0; for (let i = 1; i < STRIPE; i++) if (k.strip[i] !== k.strip[i - 1]) { turns++; const y = (i / STRIPE) * long; expect(Math.min(...joints.map(j => Math.abs(j - y)))).toBeLessThan((1.01 * long) / STRIPE) }
      expect(turns).toBe((2 * k.tiles * heads.length) / (every + band) - 1)
    }
  })
  it('weighs both stones, and bears what the weaker bears', () => {
    const d = { ...DEFAULT, masonry: striped('wall', { with: 'tuffeau', every: 3, band: 1 }) }, r = rockAt(d, 'wall'), w = MATERIALS.marble.density
    expect(r.density).toBeCloseTo(w * 0.75 + 1300 * 0.25, 6); expect(r.strength).toBe(3); expect(rockAt(d, 'pier').density).toBe(w)
  })
  it('lays both stones into a still, each in its own courses', () => {
    const m = striped('wall', {}), s = paintSurface('ashlar', m), { tile, heads } = headsOf(m, 'wall'), q = (id: string) => ({ q: quarry(id)!, polished: false }), c = grained(s, tile, { first: q('carrara'), second: q('siena-dark'), mask: secondMask(m, 'wall') }, 'ashlar')
    const mean = (r: number) => { const y = Math.floor((((heads[r - 1] ?? 0) + heads[r]) / 2 / tile) * 1024); let sum = 0; for (let x = 0; x < 1024; x += 8) sum += c[(y * 1024 + x) * 4 + 1]; return sum / 128 }
    for (let r = 0; r + 1 < heads.length; r += 2) expect(mean(r)).toBeGreaterThan(1.4 * mean(r + 1))
  }, 30000)
  it('makes no second stone where there is no first', () => { const d = { ...DEFAULT, masonry: { ...striped('wall', {}), stoneWall: '' } }; expect(rockAt(d, 'wall')).toBe(MATERIALS[DEFAULT.pierStone]); expect(secondMask(d.masonry, 'wall').mode).toBe(0) })
})
describe('stones of one\u2019s own', () => {
  const mine = { ...copyOf(quarry('caen')!, []), tone: '#204060', density: 2900, strength: 20, vein: ['#ffffff', 0.4, 3, 0.05] as [string, number, number, number] }
  it('are kept with the design, weighed and laid', () => {
    const m = readMasonry(JSON.parse(JSON.stringify({ ...MASONRY_DEFAULT, own: [mine], stonePier: mine.id, dress: { pier: { with: mine.id, every: 2 } } })))
    expect(m.own[0]).toMatchObject({ name: 'My Caen stone', tone: '#204060', vein: ['#ffffff', 0.4, 3, 0.05] }); expect(m.stonePier).toBe(mine.id); expect(m.dress.pier).toMatchObject({ with: mine.id, every: 2, band: 1 })
    expect(rockAt({ ...DEFAULT, masonry: shaping(m) }, 'pier')).toMatchObject({ density: 2900, strength: 20 })
  })
  it('never send the masons back to work for a colour, but do for a weight', () => {
    const at = (q: typeof mine) => JSON.stringify(shaping({ ...MASONRY_DEFAULT, own: [q], stoneWall: q.id }))
    expect(at({ ...mine, vein: ['#000000', 1, 5, 0.1], shine: '#111111' })).toBe(at(mine)); expect(at({ ...mine, density: 2000 })).not.toBe(at(mine))
  })
  it('are read safely from a broken file', () => {
    const m = readMasonry({ own: [{ id: 'own-1', tone: 'red', density: 9e9, cloud: ['x', 5, -3, NaN] }, { id: 'caen' }, 7, { id: 'own-1' }], stoneWall: 'own-2', dress: { wall: { with: 'own-9', every: 400 }, arch: 3 } })
    expect(m.own).toHaveLength(1); expect(m.own[0].density).toBe(3000); expect(m.own[0].cloud).toEqual(['#808080', 1, 0.5, 1]); expect(m.stoneWall).toBe(''); expect(m.dress.wall).toMatchObject({ with: '', every: 12 }); expect(Object.keys(m.dress)).toEqual([...PLACE_IDS])
  })
})
