import { describe, expect, it } from 'vitest'
import { build } from '../build/church'
import { packDouble, packShape } from '../build/pack'
import { baseOf } from '../build/names'
import { surfaces } from '../build/surfaces'
import { DEFAULT, PRESETS, type BayDesign } from '../model/params'
import { lay } from '../model/plan'
import { writeOwn } from '../model/own'
import { readSaints, standing, writeSaints } from '../model/saints'
import { CHAPELS_DEFAULT, fitOf, FIT_DEFAULT, numbered, readChapels, SPAN, type ChapelsDesign, type Fit } from './design'
import { headOf, riseOf } from './fit'
import { indoors, step } from '../view/ground'
import { picturesFor } from '../view/programme'
import { besides, missing } from './room'
import { burden, layCrypt, pits, type CryptKind } from './crypt'
import { HEIGHTS_DEFAULT } from '../heights/design'
import { tread, type Tread } from '../heights/tread'

const fitted = (d: BayDesign, c: Partial<ChapelsDesign> = {}): BayDesign => ({ ...d, chapels: { ...CHAPELS_DEFAULT, ...c } })
const deep = { ...DEFAULT, chapelDepth: 2.4 }

describe('the choices', () => {
  it('survive being saved, and mend what makes no sense', () => {
    const c: ChapelsDesign = { ...CHAPELS_DEFAULT, back: 'gold', width: 1.2, alone: { 1: { statues: 'cut', gable: 2 } } }
    expect(readChapels(JSON.parse(JSON.stringify(c)))).toEqual(c); expect(readChapels(null)).toEqual(CHAPELS_DEFAULT)
    expect(readChapels({ width: 99, head: 'square', shafts: 1.4, alone: { x: { tomb: 'no' }, 2: { gable: -4 }, 3: 'no' } })).toEqual({ ...CHAPELS_DEFAULT, width: SPAN.width[1], alone: { 2: { gable: 0 } } })
  })
  it('number the chapels from Our Lady outwards', () => { expect(numbered(7)).toEqual([6, 4, 2, 1, 3, 5, 7]); expect(fitOf({ ...CHAPELS_DEFAULT, alone: { 2: { tomb: 'no' } } }, 2)).toEqual({ ...FIT_DEFAULT, tomb: 'no' }) })
})

it('draws every arch from one springing to the other, without crossing itself', () => {
  for (const head of ['round', 'pointed', 'cusped'] as const) {
    const p = headOf(head, 0.5, 2, 1), top = Math.max(...p.map(q => q[1]))
    expect(p[0][0]).toBeCloseTo(0.5); expect(p.at(-1)![0]).toBeCloseTo(1.5); expect(p[0][1]).toBeCloseTo(2); expect(top).toBeCloseTo(2 + riseOf(head, 0.5), 1)
    for (const [z, y] of p) { expect(y).toBeGreaterThan(1.999); expect(Math.abs(z - 1)).toBeLessThan(0.501) }
  }
})

const variants: [string, BayDesign][] = [
  ...PRESETS.map(p => [p.id, fitted(p.design)] as [string, BayDesign]), ['deep, with tombs', fitted(deep)],
  ...([{ statues: 'cut', head: 'pointed', back: 'blue' }, { statues: 'none', arcade: 'no' }, { head: 'round', gable: 0, shafts: 0, back: 'gold' }, { width: 1.5, height: 5, depth: 0.7, foot: 3.2, gable: 2, shafts: 3 }, { width: 0.7, height: 2.2, foot: 1.2, arcade: 'no', piscina: 'no' }] as Partial<Fit>[]).map(f => [JSON.stringify(f), fitted(deep, f)] as [string, BayDesign]),
]
describe.each(variants)('chapels: %s', (_, d) => {
  const b = build(d, 'church', 0), p = b.groups.apse.pieces
  it('are made of sound stone', () => {
    for (const q of p) for (const k of ['position', 'normal']) { const a = q.geometry.attributes[k].array; expect(a.every(Number.isFinite), q.part + q.finish + k).toBe(true) }
    for (const q of p) { const n = q.geometry.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) expect.fail(q.part + q.finish) }
  })
  it('never cut through to the open air', () => {
    // Nothing of a niche reaches the outer face of its wall except the wall itself.
    const l = b.plan, wall = p.find(q => q.part === 'chapel' && q.finish === 'dressed')!; wall.geometry.computeBoundingBox()
    expect(wall.geometry.boundingBox!.max.x).toBeLessThan(l.ring + 0.55 + l.straight + l.chapelR + 1.8)
  })
})

describe('the saints on the walls', () => {
  const d = fitted(DEFAULT), b = build(d, 'church', 0), all = standing(b.niches, d), mine = all.filter(s => s.niche.role === 'saint')
  it('stand in pairs that face each other', () => {
    expect(mine).toHaveLength(14); expect(new Set(mine.map(s => s.id)).size).toBe(14)
    expect(mine.slice(0, 2).map(s => [s.where, s.who])).toEqual([['Lady chapel, south wall', 'isaiah'], ['Lady chapel, north wall', 'david']])
    const [s, n] = mine.map(x => x.niche); expect(s.x).toBeGreaterThan(0); expect(n.x).toBeCloseTo(-s.x); expect(n.z).toBeCloseTo(s.z)
    // Turned towards the middle of the chapel: x falls for the one in the south.
    expect(Math.cos(s.turn)).toBeCloseTo(-1); expect(Math.cos(n.turn)).toBeCloseTo(1)
  })
  it('can be chosen one by one, and so can the saint over an altar', () => {
    for (const s of [mine[3], all.find(x => x.niche.role === 'altar')!]) {
      const own = new Map([[s.id, { who: 'francis' }]]), now = standing(b.niches, { ...d, saints: writeSaints(readSaints(writeSaints(own))) })
      expect(now.find(x => x.id === s.id)!.who).toBe('francis')
    }
  })
})

it('one chapel can be shaped alone, and the vaults over the apse stay one', () => {
  const d = fitted(DEFAULT, { alone: { 1: { statues: 'none' }, 4: { back: 'gold' } } }), b = build(d, 'church', 0), sets = Object.keys(b.groups).filter(k => /^apse( \d+)?$/.test(k))
  expect(sets).toHaveLength(3); expect(sets.map(k => b.groups[k].at.length)).toEqual([5, 1, 1]); expect(b.niches.filter(n => n.role === 'saint')).toHaveLength(12)
  const list = (x: BayDesign) => { const c = build(x, 'church', 0); return surfaces(x, { scope: 'church', dims: c.dims, places: Object.fromEntries(Object.entries(c.groups).map(([k, g]) => [k, g.at])) }).map(s => s.id) }
  expect(list(d)).toEqual(list(DEFAULT))
})

it('leaves the church as it was until it is asked for', () => {
  const s = packShape(DEFAULT, 'church', 3); expect(s.niches.some(n => n.role === 'saint')).toBe(false); expect(Object.keys(s.stone).some(k => /^apse \d/.test(k))).toBe(false)
})

it('says what has no room', () => {
  expect(missing(lay(DEFAULT), CHAPELS_DEFAULT).join()).toMatch(/tomb/); expect(missing(lay(deep), CHAPELS_DEFAULT)).toEqual([])
  expect(missing(lay({ ...DEFAULT, chapelDepth: 0.4 }), CHAPELS_DEFAULT).join()).toMatch(/too short/); expect(missing(lay({ ...DEFAULT, chapelDepth: 0 }), CHAPELS_DEFAULT)).toEqual([])
})

describe('chapels between the buttresses', () => {
  const d = fitted(DEFAULT, { side: 'both' }), b = build(d, 'church', 0), l = b.plan, sets = Object.keys(b.groups).filter(k => baseOf(k) === 'aisle')
  const spots = (c: typeof b) => Object.entries(c.groups).filter(([k]) => baseOf(k) === 'aisle').flatMap(([, g]) => g.at.map(p => p.id)).sort()
  it('open from the aisles, clear of the transepts and the west towers', () => {
    expect(besides(l)).toHaveLength(14); expect(l.beside!.nave).toEqual([1, l.nave - 1]); expect(sets).toEqual(['aisle', 'aisle 2', 'aisle 3'])
    expect(spots(b)).toEqual(spots(build(DEFAULT, 'church', 0))); expect(new Set(besides(l).map(x => x.name.toLowerCase())).size).toBe(14)
    expect(besides(l).map(x => x.name.toLowerCase()).sort()).toEqual([...b.groups['aisle 2'].at, ...b.groups['aisle 3'].at].map(p => p.id).sort())
  })
  it('are made of sound stone, inside the line of the buttresses', () => {
    for (const k of ['aisle 2', 'aisle 3']) for (const q of b.groups[k].pieces) {
      const n = q.geometry.attributes.normal.array; expect(q.geometry.attributes.position.array.every(Number.isFinite), q.part).toBe(true)
      for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) expect.fail(q.part + q.finish)
      q.geometry.computeBoundingBox(); expect(q.geometry.boundingBox!.max.x).toBeLessThan(l.g.outer + l.g.bd + 0.3)
      if (q.finish === 'glass') for (let i = 0; i < n.length; i += 3) expect(n[i]).toBeCloseTo(-1)
    }
  })
  it('keep every window of the story, each with its own scenes', () => {
    const s = packShape(d, 'church', 0), plain = packShape(DEFAULT, 'church', 0), of = (x: typeof s) => x.story.map(w => w.pairs)
    expect(of(s)).toEqual(of(plain)); const turns = s.alone.beside.turn as number[]; expect(turns).toHaveLength(14); expect(s.sheets.beside.count).toBe(14)
    for (const [i, t] of turns.entries()) { expect(picturesFor(s, 'beside', i)).toEqual(picturesFor(plain, 'aisle', t)); expect(Math.abs(s.story[t].x)).toBeGreaterThan(l.g.outer + 2) }
  })
  it('have the altar to the east, and the basin to the south of it', () => {
    const altars = b.niches.filter(n => n.role === 'altar' && /^(nave|choir)/.test(n.at!)); expect(altars).toHaveLength(14)
    // A saint over the altar looks west, which is +z.
    for (const n of altars) expect(-Math.sin(n.turn)).toBeCloseTo(1)
    for (const [k, k2] of [['aisle 2', 1], ['aisle 3', -1]] as const) {
      const iron = b.groups[k].pieces.find(q => q.part === 'chapel' && q.finish === 'iron')!, oak = b.groups[k].pieces.find(q => q.part === 'fitting' && q.finish === 'timber')!
      for (const g of [iron, oak]) g.geometry.computeBoundingBox(); const mid = (g: typeof iron) => ((g.geometry.boundingBox!.min.x + g.geometry.boundingBox!.max.x) / 2) * k2
      expect(mid(iron)).toBeGreaterThan(mid(oak))
    }
  })
  it('name their saints by the bay, and never give one chapel the same saint twice', () => {
    const all = standing(b.niches, d).filter(s => /^(nave|choir)/.test(s.niche.at!)); expect(all).toHaveLength(42); expect(new Set(all.map(s => s.id)).size).toBe(42)
    for (const x of besides(l)) { const mine = all.filter(s => s.niche.at === x.name.toLowerCase()); expect(new Set(mine.map(s => s.who)).size, x.name).toBe(3) }
    expect(standing(b.niches, d).filter(s => s.niche.role === 'altar' && !/^(nave|choir)/.test(s.niche.at!)).map(s => s.id)).toEqual(standing(build(fitted(DEFAULT), 'church', 0).niches, d).filter(s => s.niche.role === 'altar').map(s => s.id))
  })
  it('can be fitted out alone, and a bay with one can be shaped alone', () => {
    const c = build({ ...fitted(DEFAULT, { side: 'nave', alone: { ns2: { statues: 'none' } } }), own: writeOwn({ 'aisle|nave, bay 3, south side': { foils: 4 } }) }, 'church', 0), own = c.groups['own aisle|nave, bay 3, south side']
    expect(own.pieces.some(p => p.part === 'chapel')).toBe(true); expect(Object.keys(c.groups).filter(k => /^aisle \d/.test(k))).toHaveLength(3); expect(spots(c)).toHaveLength(spots(b).length)
  })
  it('can be walked into, and count as indoors', () => {
    const s = packShape(d, 'church', 0), ground = packDouble(d, 'church', 0).ground, z = l.corner + 1.5 * l.g.L
    for (const k of [1, -1]) { expect(indoors(s, k * (l.beside!.x1 - 0.5), 3, z)).toBe(true); expect(indoors(s, k * (l.beside!.x1 - 0.5), 3, l.corner + 0.5 * l.g.L)).toBe(false); let p = { x: k * (l.g.outer - 2), z }; for (let i = 0; i < 60; i++) p = step(ground, p, k * 0.1, 0); expect(Math.abs(p.x)).toBeGreaterThan(l.beside!.x0 + 1.5); expect(Math.abs(p.x)).toBeLessThan(l.beside!.x1) }
  })
  it('offer their vaults for mosaic, but not the wall they replace', () => {
    const list = (c: typeof b, x: BayDesign) => surfaces(x, { scope: 'church', dims: c.dims, places: Object.fromEntries(Object.entries(c.groups).map(([k, g]) => [k, g.at])) }).map(s => s.id), now = list(b, d), was = list(build(DEFAULT, 'church', 0), DEFAULT)
    expect(now.filter(x => x.startsWith('chapel vault')).length).toBeGreaterThan(13); expect(was.filter(x => x.startsWith('dado')).length - now.filter(x => x.startsWith('dado')).length).toBe(14)
    expect(now.filter(x => x.startsWith('aisle vault')).sort()).toEqual(was.filter(x => x.startsWith('aisle vault')).sort())
  })
  it('say when there is no room', () => { expect(missing(lay(fitted({ ...DEFAULT, buttressDepth: 6 }, { side: 'nave' })), { ...CHAPELS_DEFAULT, side: 'nave' }).join()).toMatch(/between the buttresses/) })
})

describe('a longer Lady chapel', () => {
  for (const [name, x] of [['default', DEFAULT], ...PRESETS.map(p => [p.id, p.design] as const), ['bare', { ...DEFAULT, chapelDepth: 0 }]] as [string, BayDesign][]) it(`stands in its own set: ${name}`, () => {
    const d = fitted(x, { lady: 2, side: 'both' }), b = build(d, 'church', 0), l = b.plan
    if (!l.chapels) { expect(l.lady.n * 0 + l.far).toBe(l.round); return }
    expect(l.far - l.round).toBeCloseTo(l.lady.long); const set = Object.entries(b.groups).filter(([k]) => baseOf(k) === 'apse').find(([, g]) => g.pieces.some(p => (p.geometry.computeBoundingBox(), p.geometry.boundingBox!.max.x) > l.round - l.east + 1))!
    expect(set[1].at).toHaveLength(1); expect(Math.abs(Math.cos(set[1].at[0].turn))).toBeLessThan(0.3)
    for (const q of set[1].pieces) { const n = q.geometry.attributes.normal.array; for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) expect.fail(q.part + q.finish) }
  })
  it('can be walked to its altar', () => {
    const d = fitted(DEFAULT, { lady: 2 }), s = packShape(d, 'church', 0), l = s.plan, ground = packDouble(d, 'church', 0).ground
    let p = { x: 0, z: -l.east - l.ring + 0.5 }; for (let i = 0; i < 200; i++) p = step(ground, p, 0, -0.1); expect(p.z).toBeLessThan(-l.far + 4.5); expect(p.z).toBeGreaterThan(-l.far); expect(indoors(s, 0, 2, p.z)).toBe(true); expect(indoors(s, 0, 2, -l.far - 0.5)).toBe(false)
  })
})

describe('a crypt', () => {
  const all: [string, BayDesign][] = [['default', DEFAULT], ...PRESETS.map(p => [p.id, p.design] as [string, BayDesign])]
  const under = (x: BayDesign, crypt: CryptKind, more: Partial<BayDesign> = {}) => ({ ...fitted(x, { crypt }), ...more })
  const kinds = ['shrine', 'hall', 'ring'] as const, has = all.flatMap(([n, x]) => kinds.map(k => [`${k}, ${n}`, x, k] as const)).filter(([, x, k]) => lay(under(x, k)).crypt)
  /** Walks from place to place as a hand on the keys would, and tells of any leap or halt. */
  const walk = (d: BayDesign, stops: [number, number][], from = 0) => {
    const s = packShape(d, 'church', 1), floor = packDouble(d, 'church', 1).ground; let at: Tread = { x: stops[0][0], y: from, z: stops[0][1], turn: 0, dark: false }, leap = 0, stuck = ''; const levels = [at.y]
    for (const [i, [x, z]] of stops.entries()) {
      for (let n = 0; n < 3500; n++) { const dx = x - at.x, dz = z - at.z, l = Math.hypot(dx, dz); if (l < 0.12) break; const go = Math.min(0.06, l), q = tread(s, floor, at, (dx / l) * go, (dz / l) * go); leap = Math.max(leap, Math.abs(q.y - at.y)); at = q }
      if (!stuck && Math.hypot(x - at.x, z - at.z) > 0.3) stuck = `stop ${i} at ${[x, z].map(v => v.toFixed(2))}, stuck at ${[at.x, at.y, at.z].map(v => v.toFixed(2))}`
      levels.push(at.y)
    }
    return { stuck, leap, levels, at }
  }
  it('fits every starting church, or says why not', () => {
    for (const [n, x] of all) for (const k of kinds) { const l = lay(under(x, k)), c = layCrypt(under(x, k), l); if (typeof c === 'string') expect(missing(l, CHAPELS_DEFAULT, c)[0]).toBe(c); else expect(c?.kind, n).toBe(k) }
    expect(has.length).toBeGreaterThan(all.length * 3 - 2); expect(lay(fitted(DEFAULT)).crypt).toBeNull()
  })
  it.each(has)('is sound stone, and its columns bear their load: %s', (_, x, k) => {
    const d = under(x, k), b = build(d, 'church', 0), c = b.plan.crypt!; expect(b.groups.crypt.at).toHaveLength(1)
    for (const q of b.groups.crypt.pieces) { const n = q.geometry.attributes.normal.array; expect(q.geometry.attributes.position.array.every(Number.isFinite), q.part).toBe(true); for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) expect.fail(q.part + q.finish) }
    expect(c.crown - c.floor).toBeGreaterThan(2.2); if (k === 'hall') expect(burden(c, 10)!.margin).toBeGreaterThan(3)
  }, 60000)
  it.each(has.filter(h => h[2] !== 'ring'))('can be entered by either stair, and left by the other: %s', (_, x, k) => {
    const d = under(x, k), c = lay(d).crypt!, [a, b] = c.wells.map(w => (w.x0 + w.x1) / 2), top = c.wells[0].z1 + 0.6, foot = k === 'hall' ? c.west - 0.5 * c.long : (c.west + c.east) / 2
    const inner = k === 'hall' ? [[a, foot], [0, foot], [0, c.altar + 1.2], [0, foot], [b, foot]] : [[a, foot], [0, foot], [b, foot]]
    const r = walk(d, [[a, top], [a, c.wells[0].z0 - 0.1], ...inner, [b, c.wells[0].z0 - 0.1], [b, top]] as [number, number][])
    expect(r.stuck).toBe(''); expect(Math.min(...r.levels)).toBeCloseTo(c.floor, 1); expect(r.at.y).toBeCloseTo(0, 1); expect(r.leap).toBeLessThan(0.4)
  }, 60000)
  it.each(all.flatMap(([n, x]) => (['choir', 'whole'] as const).map(g => [`${n}, ${g}`, x, g] as const)))('of galleries can be walked from end to end, into every chapel: %s', (_, x, gallery) => {
    const d = fitted(x, { crypt: 'ring', gallery }), l = lay(d), c = l.crypt!, r = c.ring!, mid = (r.ri + r.ro) / 2, [a, b] = c.wells.map(w => (w.x0 + w.x1) / 2), [z0, z1] = [c.wells[0].z0, c.wells[0].z1]
    const at = (t: number, q: number): [number, number] => [Math.cos(t) * q, -l.east - Math.sin(t) * q], bend: [number, number][] = []; let t = 0
    for (const q of [...r.chapels].sort((p, q) => p.a - q.a)) { for (; t < q.a; t += 0.15) bend.push(at(t, mid)); bend.push(at(q.a, mid), at(q.a, q.mouth + 2), at(q.a, mid)) }
    for (; t < Math.PI; t += 0.15) bend.push(at(t, mid))
    const res = walk(d, [[a, z1 + 0.6], [a, z0 - 0.1], [a, c.west - 0.9], [mid, c.west - 3], [mid, -l.east], ...bend, [-mid, -l.east], [-mid, c.west - 3], [b, c.west - 0.9], [b, z0 - 0.1], [b, z1 + 0.6]])
    expect(res.stuck).toBe(''); expect(Math.min(...res.levels)).toBeCloseTo(c.floor, 1); expect(res.at.y).toBeCloseTo(0, 1); expect(res.leap).toBeLessThan(0.4)
    expect(r.chapels.map(q => q.a).some(q => Math.abs(q - Math.PI / 2) < 1e-6)).toBe(true); expect(r.ri).toBeGreaterThan(l.g.a + l.g.D * 0.75)
    // Whoever keeps to the ways stays inside the walls.
    for (const w of c.ways) if (w.k === 'strip' && w.a[1] < c.floor + 0.05 && w.b[1] < c.floor + 0.05 && w.a[2] < -l.east - 0.1) for (const [px, , pz] of [w.a, w.b]) expect(Math.hypot(px, pz + l.east) + 0.2).toBeLessThan(r.ro + 1)
  }, 60000)
  it('faces every stone of its arches into the room', () => {
    // Under the crown of the arches nothing looks up but the floor, the altars and the ledges below the springing.
    const b = build(under(DEFAULT, 'ring'), 'church', 1), c = b.plan.crypt!, q = b.groups.crypt.pieces.filter(p => p.part === 'chapel' && p.finish === 'dressed'); let down = 0
    for (const { geometry } of q) { const p = geometry.attributes.position.array, n = geometry.attributes.normal.array; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < c.crown && p[i + 1] > c.ring!.spring + 0.8 && Math.abs(p[i + 2] - c.wells[0].z0) > 8) { expect(n[i + 1]).toBeLessThan(0.5); if (n[i + 1] < -0.8) down++ } }
    expect(down).toBeGreaterThan(50)
  })
  it('lays no mosaic over a stair in the aisle', () => {
    const d = fitted(DEFAULT, { crypt: 'ring', gallery: 'whole' }), b = build(d, 'church', 0), f = surfaces(d, { scope: 'church', dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, g]) => [k, g.at])) }).filter(s => s.id.startsWith('floor aisle')); expect(f).toHaveLength(2); for (const s of f) { expect(s.holes).toHaveLength(1); for (const [u, v] of s.holes![0]) for (const t of [u, v]) { expect(t).toBeGreaterThan(0); expect(t).toBeLessThan(1) } }
  })
  it('has a choir above it that can be walked up to, as far as the altar', () => {
    const d = under(DEFAULT, 'hall'), l = lay(d), c = l.crypt!, r = walk(d, [[0, 0], [0, c.front - 0.6], [1.2, c.front - 3]]); expect(r.stuck).toBe(''); expect(r.at.y).toBeCloseTo(c.raise, 1); expect(r.leap).toBeLessThan(0.4)
  }, 60000)
  it('lets nobody fall from the raised choir or into a stair', () => {
    for (const k of kinds) {
      const d = under(DEFAULT, k), s = packShape(d, 'church', 1), floor = packDouble(d, 'church', 1).ground, c = s.plan.crypt!, starts: [number, number, number][] = [[0, c.raise, c.front - 1], [0, c.raise, c.front - 8], [3, 0, 0], [-3, 0, 0], [0, c.floor, k === 'hall' ? c.west - 0.5 * c.long : (c.west + c.east) / 2]]
      if (k === 'ring') starts.splice(4, 1, [(c.ring!.ri + c.ring!.ro) / 2, c.floor, c.west - 3], [c.ring!.ro - 1.2, 0, -5])
      for (const [x, y, z] of starts) for (let a = 0; a < 6.28; a += 0.21) {
        let at: Tread = { x, y, z, turn: 0, dark: false }
        for (let i = 0; i < 220; i++) { const q = tread(s, floor, at, Math.cos(a) * 0.08, Math.sin(a) * 0.08); if (Math.abs(q.y - at.y) > 0.4) expect.fail(`${k}: from ${[x, y, z]} towards ${a.toFixed(2)}, leapt ${at.y.toFixed(2)} to ${q.y.toFixed(2)} at ${q.x.toFixed(2)}, ${q.z.toFixed(2)}`); at = q }
      }
    }
  }, 90000)
  it('stands beside the ways to the heights without disturbing them', () => {
    const high = packShape({ ...DEFAULT, heights: HEIGHTS_DEFAULT }, 'church', 1).upper!, both = packShape(under(DEFAULT, 'hall', { heights: HEIGHTS_DEFAULT }), 'church', 1).upper!, low = packShape(under(DEFAULT, 'hall'), 'church', 1).upper!
    expect(both.ways.length).toBe(high.ways.length + low.ways.length); expect(both.climb).toEqual(high.climb); expect(low.high).toBe(false); expect(packShape(fitted(DEFAULT), 'church', 1).upper).toBeUndefined()
  })
  it('opens the ground over itself, and nowhere outside the choir', () => { for (const [, x, k] of has) { const l = lay(under(x, k)); for (const [px, pz] of pits(l.crypt!, l).flat()) { expect(Math.abs(px)).toBeLessThan(k === 'ring' ? l.corner - 2 : l.g.a + 0.5); expect(pz).toBeLessThan(0); expect(pz).toBeGreaterThan(-l.east - l.ring) } } })
  it('raises the mosaic floor of the choir with the choir', () => {
    const b = build(under(DEFAULT, 'hall'), 'church', 0), f = surfaces(under(DEFAULT, 'hall'), { scope: 'church', dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, g]) => [k, g.at])) }).find(s => s.id === 'floor choir')!; expect(f.pos[1]).toBeCloseTo(b.plan.crypt!.raise, 1)
  })
})
