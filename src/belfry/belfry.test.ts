import { expect, test, vi } from 'vitest'
import { belfryTowers } from '../build/front'
import { DEFAULT } from '../model/params'
import { withStage } from '../structure/church'
import { fromFile, toFile } from '../model/store'
import { symbolsOf } from '../model/symbols'
import { analyseBelfry } from './analyse'
import { atRest, boardsAt, buildBelfry, halfAt, piecesAtRest } from './build'
import { BELFRY_DEFAULT, readBelfry, typicalTowers, type BelfryDesign, type Tower } from './design'
import { CHOICES, difference, mend, recommend, ROLES } from './guide'
import { layout } from './layout'
import { castOf, castRing, noteOf, ringOf } from './ring'
import { beats, hang } from './swing'
import { USES } from './uses'
import passages from './uses.passages.json'

// The worker listens on `self`, which a test does not have.
vi.stubGlobal('self', { postMessage() {} })
const { jobs } = await import('../work/worker')

const towers = typicalTowers(), RAD = Math.PI / 180
const small: Tower[] = towers.map(t => ({ ...t, x: t.x / 2, inside: 3.4, wall: 0.8, floor: 24, height: 9, base: 22, top: 34, spire: 0, crown: { kind: 'flat', drum: 0, spire: 0, wide: 0, weight: 0, middle: 0, sail: 0, shell: 0 }, openings: [{ at: [0], width: 1.4, sill: 25, spring: 31, rise: 1.3 }] }))
const with_ = (p: Partial<BelfryDesign>): BelfryDesign => ({ ...BELFRY_DEFAULT, ...p })

test('bells weigh and sound as the published bells of Notre-Dame do', () => {
  for (const [d, kg, note] of [[2.065, 6023, 'G#3'], [1.828, 4162, 'A#3'], [1.725, 3477, 'B3'], [1.536, 2502, 'C#4'], [1.267, 1494, 'F4'], [0.997, 782, 'A#4']] as const) {
    const b = castOf(d); expect(Math.abs(b.mass / kg - 1), note).toBeLessThan(0.06); expect(b.note).toBe(note)
  }
  expect(noteOf(440)).toBe('A4')
})

test('the pull of a swinging bell follows the published chart', () => {
  for (const [deg, b1] of [[20, 0.34], [40, 0.62], [60, 0.79], [80, 0.84]]) expect(beats(deg * RAD).by[0]).toBeCloseTo(b1, 1)
  const still = hang({ hanging: 'still', swing: 60 }, 1.5, 2500, 1.5); expect([still.most, still.period, still.stroke]).toEqual([0, 0, 0])
  const swing = hang({ hanging: 'swing', swing: 58 }, 1.5, 2500, 1.5), eased = hang({ hanging: 'balanced', swing: 58 }, 1.5, 2500, 1.5)
  expect(eased.most).toBeLessThan(swing.most / 4); expect(swing.stroke).toBeGreaterThan(0.8); expect(swing.stroke).toBeLessThan(1.6)
})

test('the ring keeps every bell, greatest first, inside its tower', () => {
  for (const place of ['both', 'north', 'south'] as const) for (const axis of ['east-west', 'north-south', 'crossed'] as const) for (const count of [1, 2, 4, 8, 12]) {
    const d = with_({ place, axis, count, largest: 1.2 }), ring = ringOf(d, towers), name = `${place} ${axis} ${count}`
    expect(ring, name).toHaveLength(count)
    ring.forEach((b, i) => { if (i) expect(b.diameter).toBeLessThanOrEqual(ring[i - 1].diameter); const t = towers.find(t => t.id === b.tower)!; expect(Math.max(Math.abs(b.x - t.x), Math.abs(b.z - t.z)) + b.diameter / 2, name).toBeLessThan(t.inside / 2); if (place !== 'both') expect(b.tower).toBe(place) })
    // No two bells may touch, however they swing.
    for (const f of layout(d, towers)) f.seats.forEach((a, i) => f.seats.slice(i + 1).forEach(b => { if (a.tier === b.tier) expect(Math.abs(a.x - b.x) >= (a.room[0] + b.room[0]) / 2 - 1e-6 || Math.abs(a.z - b.z) >= (a.room[1] + b.room[1]) / 2 - 1e-6, name).toBe(true) }))
  }
})

test('every bell rests on two trusses, and a shared truss carries both', () => {
  for (const f of layout(with_({ count: 8, largest: 1.1 }), towers)) {
    for (const s of f.seats) expect(f.trusses.filter(t => t.seats.includes(s))).toHaveLength(2)
    for (const t of f.trusses) { expect(t.from).toBeLessThan(t.mid); expect(t.to).toBeGreaterThan(t.mid) }
  }
})

test('the starting point is sound in towers great and small, for any number of bells', () => {
  for (const t of [towers, small, [towers[0]]]) for (const count of [1, 2, 4, 8, 12]) {
    const d = recommend(with_({ count }), t), a = analyseBelfry(d, t); expect(a.status, `${t[0].inside} ${count} ${a.worst.why}`).toBe('stands')
  }
})

test('poor choices are named, and the remedies offered do cure them', () => {
  const poor: [Partial<BelfryDesign>, string][] = [[{ largest: 2.7, place: 'south', swing: 80 }, 'fit'], [{ frame: 'walls', largest: 2 }, 'wall'], [{ gap: 0 }, 'rain'], [{ timber: 0.12, largest: 2 }, 'frame'], [{ seat: 0.6, count: 12, largest: 2, place: 'south' }, 'fit']]
  for (const [p, part] of poor) {
    const d = with_(p), a = analyseBelfry(d, towers), c = a.checks.find(c => c.part === part)!
    expect(c.status, `${part} ${c.safety}`).not.toBe('stands')
    const cures = mend(d, towers, c, a); expect(cures.length, part).toBeGreaterThan(0)
    for (const r of cures) { const then = analyseBelfry({ ...d, ...r.patch }, towers); expect(then.checks.find(c => c.part === part)?.status ?? 'stands', r.say).toBe('stands'); expect(difference(a, then).some(x => x.good), r.say).toBe(true) }
  }
})

test('a gentler way of hanging pulls less', () => {
  const pull = (p: Partial<BelfryDesign>) => { const a = analyseBelfry(with_({ largest: 2, ...p }), towers); return Math.max(...a.loads.map(l => Math.max(l.pull.x, l.pull.z))) }
  expect(pull({ hanging: 'balanced' })).toBeLessThan(pull({}) / 3); expect(pull({ hanging: 'still' })).toBe(0)
  const once = (hanging: BelfryDesign['hanging']) => hang({ hanging, swing: 54 }, 2, 5500, 2).most; expect(once('full')).toBeGreaterThan(once('swing'))
})

test('a belfry read from a file is always whole', () => {
  expect(readBelfry(null)).toEqual(BELFRY_DEFAULT)
  expect(readBelfry({ count: 99, largest: 'x', hanging: 'upside down', own: [1, 'a', 99, NaN] })).toEqual({ ...BELFRY_DEFAULT, count: 12, own: [1, 4] })
  expect(castRing(with_({ tuning: 'own', own: [1, 2], count: 3 })).map(b => b.diameter)).toEqual([2, 1.8, 1])
  for (const c of Object.values(CHOICES)) for (const o of c.options) expect(readBelfry({ [c.key]: o.value })[c.key]).toBe(o.value)
})

test('louvres fill the openings and nothing else, and the metal is whole', () => {
  const o = towers[0].openings[0]; expect(halfAt(o, o.sill)).toBe(o.width / 2); expect(halfAt(o, o.spring + o.rise)).toBe(0)
  expect(boardsAt({ gap: 0 }, o)).toEqual([]); const at = boardsAt({ gap: 0.5 }, o); expect(at.length).toBeGreaterThan(20); expect(at.at(-1)!).toBeLessThan(o.spring + o.rise)
  for (const p of [{}, { hanging: 'balanced' }, { bracing: 'crosses', frame: 'walls', count: 8, largest: 1.2, axis: 'crossed' }, { gap: 0 }] as Partial<BelfryDesign>[]) {
    const b = buildBelfry(with_(p), towers), all = atRest(b)
    expect(b.bells).toHaveLength(p.count ?? 4); expect(all.pos.every(Number.isFinite)).toBe(true); expect(all.idx.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(all.kind.length)
    for (let i = 0; i < all.pos.length; i += 3) { const t = towers.find(t => Math.abs(all.pos[i] - t.x) < 7)!, half = t.inside / 2 + t.wall + 0.01; expect(Math.max(Math.abs(all.pos[i] - t.x), Math.abs(all.pos[i + 2] - t.z))).toBeLessThan(half); expect(all.pos[i + 1]).toBeGreaterThan(t.floor - 0.01) }
  }
})

test('what bells are for is quoted word for word, and not told twice', () => {
  const kept: Record<string, string> = passages
  for (const u of USES) { expect(kept[u.quote], u.title).toContain(u.quote); expect(u.source).toMatch(/^Durandus, Rationale I\.4\.\d+$/); expect(u.text + u.title).not.toMatch(/['"]/) }
  expect(symbolsOf('bells').length).toBeGreaterThan(0)
  expect(ROLES.map(r => r.count)).toEqual([1, 2, 4, 8])
})

test('the church hangs the chosen belfry in its own towers, in place of the plain one', () => {
  const t = belfryTowers(DEFAULT), d = recommend(BELFRY_DEFAULT, t), a = analyseBelfry(d, t); expect(a.status, a.worst.why).toBe('stands')
  const [s] = jobs.shape(DEFAULT, 'church', 5, d), [plain] = jobs.shape(withStage(DEFAULT, d), 'church', 5), b = s.stone.belfry, front = s.stone['west front']
  expect(plain.stone.belfry).toBeUndefined(); expect(s.places.belfry).toHaveLength(1)
  expect(front.idx.length).toBeLessThan(plain.stone['west front'].idx.length)
  // Everything hangs inside the stone of the towers.
  for (let i = 0; i < b.pos.length; i += 3) { const q = b.pos[i] < 0 ? t[0] : t[1], half = q.inside / 2 + q.wall + 0.01; expect(Math.abs(b.pos[i] - q.x) < half && Math.abs(b.pos[i + 2] - q.z) < half && b.pos[i + 1] > q.floor - 0.01 && b.pos[i + 1] < q.top).toBe(true) }
  expect(jobs.shape(DEFAULT, 'bay', 5, d)[0].stone.belfry).toBeUndefined()
  const pieces = piecesAtRest(buildBelfry(d, t)); expect(pieces.map(p => p.finish).sort()).toEqual(['bronze', 'iron', 'lead', 'timber'])
})

test('a saved file keeps its belfry, and an old one has none', async () => {
  const d = with_({ count: 7 }); expect(fromFile(await toFile('x', DEFAULT, { belfry: d }).text())).toEqual({ name: 'x', design: DEFAULT, belfry: d })
  expect(fromFile(await toFile('x', DEFAULT).text())!.belfry).toBeUndefined()
})
