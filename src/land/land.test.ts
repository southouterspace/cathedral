import { describe, expect, it } from 'vitest'
import { DEFAULT, PRESETS } from '../model/params'
import { lay } from '../model/plan'
import { CHAPELS_DEFAULT } from '../chapels/design'
import { build } from '../build/church'
import { isLevel, LAND_DEFAULT, pack, readLand, SIDE, unpack, type LandDesign } from './design'
import { evenFloor, reckon } from './ledger'
import { podium } from './podium'
import { Site, steepest, strike } from './site'
import { step } from '../view/ground'
import { press, ramp, settle, type Tool } from './tools'

const plan = lay(DEFAULT), site = (p: Partial<LandDesign> = {}, soil = DEFAULT.soil) => new Site({ ...LAND_DEFAULT, ...p }, plan, soil)
const east: Partial<LandDesign> = { form: 'bank', height: 8, toward: 90, from: 20, run: 40 }

describe('the land as it is kept', () => {
  it('packs hand work and reads it back', () => {
    const m = new Float32Array(SIDE * SIDE); for (let i = 0; i < 900; i++) m[9000 + i * 7] = Math.sin(i) * 39
    const back = unpack(pack(m))!; expect(Math.max(...m.map((v, i) => Math.abs(v - back[i])))).toBeLessThan(0.026)
    expect(pack(new Float32Array(SIDE * SIDE))).toBe(''); expect(pack(back)).toBe(pack(m))
  })
  it('reads damaged files without harm', () => {
    for (const bad of ['%%%', 'AAAA', btoa('\x01'), btoa('\x00\xff\xff\xff\xff\xff')]) { expect(unpack(bad)).toBeNull(); expect(readLand({ moved: bad }).moved).toBe('') }
    expect(readLand({ form: 'moon', height: 1e9, toward: -90 })).toMatchObject({ form: 'level', height: 30, toward: 270 }); expect(readLand(null)).toEqual(LAND_DEFAULT); expect(isLevel(readLand({}))).toBe(true)
  })
})

describe('the site', () => {
  it('falls the way it is told', () => {
    const s = site(east); expect(s.natural(0, 0)).toBeCloseTo(0); expect(s.natural(0, 60)).toBeCloseTo(0); expect(s.natural(0, -90)).toBeCloseTo(-8)
    const n = site({ ...east, toward: 0 }); expect(n.natural(-90, 0)).toBeCloseTo(-8); expect(n.natural(90, 0)).toBeCloseTo(0)
  })
  it('keeps every part of every church on its platform', () => {
    for (const d of [...PRESETS.map(p => p.design), { ...DEFAULT, chapels: { ...CHAPELS_DEFAULT, side: 'both' as const, lady: 3 } }, { ...DEFAULT, choirBays: 0, transeptBays: 0 }, { ...DEFAULT, apseSides: 3 }]) {
      const l = lay(d), s = new Site(LAND_DEFAULT, l, 'gravel'), b = build({ ...d, land: true }, 'church', 5, true); let worst = -Infinity
      for (const { pieces, at } of Object.values(b.groups)) for (const p of at) { const c = Math.cos(p.turn), n = Math.sin(p.turn); for (const q of pieces) { const P = q.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < 1 && P[i + 1] > -0.2) worst = Math.max(worst, s.off(P[i] * c + P[i + 2] * n + p.x, P[i + 2] * c - P[i] * n + p.z)) } }
      expect(worst).toBeLessThan(-0.3)
    }
  }, 120000)
  it('cuts high ground back and never lets it into the church', () => {
    const s = site({ form: 'bank', height: 10, toward: 270, from: 20, run: 40 }), t = site({ floor: -6 })
    for (const q of [s, t]) for (let x = -60; x < 60; x += 3) for (let z = -90; z < 90; z += 3) if (q.off(x, z) < q.land.apron) expect(q.earth(x, z)).toBeLessThanOrEqual(-0.11)
    expect(t.natural(120, 0)).toBeCloseTo(6); expect(t.height(120, 0)).toBeCloseTo(6)
  })
  it('heaps earth to the floor when asked', () => { const s = site({ ...east, edge: 'earth' }), [x, z] = s.outline[Math.floor(s.outline.length / 2)]; expect(s.earth(x, z - 2)).toBeCloseTo(-0.12); expect(s.drop().most).toBeCloseTo(0.12) })
  it('leads down from a door by steps that can be walked', () => {
    const s = site({ ...east, toward: 180, from: 15, run: 30, height: 6 }), f = s.flights.find(f => f.id === 'south')!; expect(f).toBeTruthy()
    let x = f.x - 2, n = 0; for (; x < f.x + f.end + 3; x += 0.05, n++) expect(s.passable(x, 0, x + 0.05, 0), `${x}`).toBe(true)
    expect(s.height(x, 0)).toBeLessThan(-4)
    // Beside the steps there is only the edge.
    expect(s.passable(f.x - 0.2, f.half + 3, f.x + 0.1, f.half + 3)).toBe(false); expect(s.passable(f.x + 2, f.half + 3, f.x + 0.6, f.half + 3)).toBe(false)
  })
  it('says where no steps can reach', () => { const s = site({ form: 'bank', height: 30, toward: 180, from: 10, run: 20 }); expect([...s.flights.map(f => f.id), ...s.stranded]).toContain('south') })
  it('finds the ground under a pointer', () => { const s = site(east), q = strike(s, { x: 0, y: 60, z: -150 }, { x: 0, y: -0.8, z: 0.6 })!; expect(s.height(...q)).toBeCloseTo(60 - ((q[1] + 150) / 0.6) * 0.8, 1); expect(strike(s, { x: 0, y: 60, z: 0 }, { x: 0, y: 1, z: 0 })).toBeNull() })
})

describe('the tools', () => {
  const at = 120, work = (s: Site, tool: Tool, level = 0, n = 60) => { for (let i = 0; i < n; i++) press(s, { tool, size: 30, force: 1 }, at, 0, level, 1 / 60) }
  it('raises, lowers and levels', () => {
    const s = site(); work(s, 'raise'); const up = s.natural(at, 0); expect(up).toBeGreaterThan(1.5); expect(s.natural(at + 20, 0)).toBe(0)
    work(s, 'lower'); expect(s.natural(at, 0)).toBeCloseTo(0, 3); work(s, 'raise'); work(s, 'level', 1, 200); expect(s.natural(at, 0)).toBeCloseTo(1, 1); expect(s.natural(at + 6, 0)).toBeCloseTo(1, 1)
  })
  it('smooths without moving the whole', () => { const s = site({ rolling: 4 }), rough = () => { let r = 0; for (let x = 110; x < 130; x += 2) r += Math.abs(s.natural(x + 2, 0) + s.natural(x - 2, 0) - 2 * s.natural(x, 0)); return r }, was = rough(); work(s, 'smooth', 0, 200); expect(rough()).toBeLessThan(was * 0.7) })
  it('grades an even ramp', () => { const s = site({ form: 'slope', height: 20, toward: 180 }), a: [number, number] = [80, 20], b: [number, number] = [150, 20], h0 = s.natural(...a), h1 = s.natural(...b); ramp(s, a, b, 8); for (let t = 0.1; t < 1; t += 0.2) expect(s.natural(80 + 70 * t, 20)).toBeCloseTo(h0 + (h1 - h0) * t, 1) })
  it('steps the land in terraces', () => { const s = site({ form: 'slope', height: 30, toward: 180 }); work(s, 'terrace', s.natural(at, 0), 300); expect(Math.abs(s.natural(at + 1, 0) - s.natural(at - 1, 0))).toBeLessThan(0.15) })
  it('lets steep earth slide until it rests, and loses none', () => {
    const s = site({}, 'sand'); for (let i = 0; i < 240; i++) press(s, { tool: 'raise', size: 16, force: 3 }, at, 0, 0, 1 / 60)
    const sum = () => s.moved.reduce((a, b) => a + b, 0), was = sum(), steep = () => { let m = 0; for (let x = 90; x < 150; x += 2) m = Math.max(m, Math.abs(s.natural(x + 2, 0) - s.natural(x, 0)) / 2); return m }
    expect(steep()).toBeGreaterThan(steepest('sand')); settle(s); expect(steep()).toBeLessThan(steepest('sand') * 1.05); expect(sum()).toBeCloseTo(was, 0)
  })
})

describe('the reckoning', () => {
  it('is nothing much on level land, and grows with the fall', () => { const a = reckon(site()), b = reckon(site(east)); expect(a.most).toBeLessThan(0.2); expect(a.slips).toBe(0); expect(b.most).toBeGreaterThan(6); expect(b.fill).toBeGreaterThan(1000); expect(b.thick / b.most).toBeCloseTo(0.38, 1) })
  it('finds the floor where digging and filling are even', () => { const land = { ...LAND_DEFAULT, ...east }, floor = evenFloor(land, DEFAULT), r = reckon(new Site({ ...land, floor }, plan, 'gravel')); expect(floor).toBeLessThan(0); expect(Math.abs(r.cut - r.fill)).toBeLessThan((r.cut + r.fill) * 0.1) })
})

describe('the platform', () => {
  it('faces outwards all round, reaches the ground and has no lost corners', () => {
    const s = site({ ...east, rolling: 2 }); let out = 0, all = 0
    for (const q of podium(s).build()) {
      const P = q.geometry.attributes.position, N = q.geometry.attributes.normal
      for (let i = 0; i < P.count; i++) expect(Math.hypot(N.getX(i), N.getY(i), N.getZ(i))).toBeCloseTo(1, 3)
      if (q.finish === 'wall') for (let i = 0; i < P.count; i += 4) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > -2 || s.flights.some(f => Math.hypot(x - f.x, z - f.z) < 30)) continue; all++; const e = 0.05; if (s.off(x + N.getX(i) * e, z + N.getZ(i) * e) >= s.off(x, z) - 0.02) out++; expect(y).toBeLessThan(s.earth(x, z)) }
    }
    expect(all).toBeGreaterThan(20); expect(out).toBe(all)
  })
})

describe('walking on it', () => {
  const s = site({ form: 'slope', height: 14, toward: 270 }), ground = { x: -300, z: -300, cell: 1, w: 600, h: 600, solid: new Uint8Array(360000), open: true }
  const go = (x: number, z: number, dx: number, dz: number, n: number) => { let p = { x, z }; for (let i = 0; i < n; i++) p = step(ground, p, dx, dz, 0.3, false, s); return p }
  it('goes up the steps to the doors, and stops at a wall', () => {
    const f = s.flights.find(q => q.id === 'west')!, edge = s.outline[0][1], foot = edge + f.end + 5; expect(f.treads.length).toBeGreaterThan(5)
    expect(go(0, foot, 0, -0.1, (f.end + 8) * 10).z).toBeLessThan(edge)
    const aside = s.outline[0][0] - Math.sign(s.outline[0][0]) * 2; expect(go(aside, foot, 0, -0.1, (f.end + 8) * 10).z).toBeGreaterThan(edge)
  })
})
