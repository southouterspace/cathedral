import { describe, expect, it } from 'vitest'
import { DEFAULT } from '../model/params'
import { lay } from '../model/plan'
import { readDesign } from '../model/store'
import { coreLeast, readMaze, WIDEST_CORE, writeMaze, type Maze } from './design'
import { CHARTRES, MODELS } from './library'
import { labyrinthAt } from './place'
import { band, draw, gauge, lengthOf, type P } from './shape'
import { chance, fresh, invent } from './vary'
import { paceAt, walkOf } from './walk'
import { join, selfSame, spotsOf, trace, turnHere, unbroken } from './way'

/** Walks over the stones as they are laid, on a fine grid, and says how far it is to the middle. 0 if it cannot be reached. */
function flood(z: Maze, R: number) {
  const t = draw(z, R), N = 620, s = (2 * R + 2) / N, wall = new Uint8Array(N * N), id = ([x, y]: P) => Math.floor((y + R + 1) / s) * N + Math.floor((x + R + 1) / s)
  for (const p of t.walls) for (const [a, b, c, d] of band(p, t.m.line, t.m.line / 2)) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (s * 0.5)), m = Math.ceil(t.m.line / (s * 0.5)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m, e = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], f = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u]; wall[id([e[0] + (f[0] - e[0]) * v, e[1] + (f[1] - e[1]) * v])] = 1 } }
  const far = new Int32Array(N * N).fill(-1), q = [id([t.way[1][0], R + 0.6])]; far[q[0]] = 0
  for (let h = 0; h < q.length; h++) for (const o of [1, -1, N, -N]) { const k = q[h] + o; if (k < 0 || k >= N * N || wall[k] || far[k] >= 0) continue; far[k] = far[q[h]] + 1; q.push(k) }
  // No stone may lie on the way itself.
  return { far: Math.max(0, far[id([0, 0])]) * s, long: lengthOf(t.walked), blocked: t.walked.filter(p => gauge(z.outline, ...p) < R).slice(0, -3).some(p => wall[id(p)]) }
}

describe('the real labyrinths', () => {
  it('lead by one way through every ring, with no short cut in the stones', () => {
    for (const m of MODELS) { expect(unbroken(m.maze), m.id).toBe(true); const f = flood(m.maze, 6.45); expect(f.far, m.id).toBeGreaterThan(f.long * 0.75); expect(f.blocked, m.id).toBe(false) }
  })
  it('walk Chartres as it is walked: these rings in this order, 263 metres, with 34 cm to walk on', () => {
    expect(trace(CHARTRES).way.map(l => l.ring)).toEqual([5, 6, 11, 10, 9, 8, 7, 8, 9, 10, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3, 2, 1, 6, 7])
    // E. Reißmann measured 263.05 m and 34.35 cm on a plan drawn stone by stone, 12.895 m across.
    const t = draw(CHARTRES, 12.895 / 2); expect(Math.abs(lengthOf(t.walked) - 263.05)).toBeLessThan(2.7); expect(t.m.path).toBeCloseTo(0.3435, 2); expect(selfSame(CHARTRES)).toBe(true)
    // One comes in facing the altar and turns first to the left.
    expect(t.walked.find(p => Math.abs(p[0]) > 1)![0]).toBeLessThan(0)
  })
  it('walk the ancient one as it is known', () => expect(trace(MODELS.find(m => m.id === 'cretan')!.maze).way.map(l => l.ring)).toEqual([3, 2, 1, 4, 7, 6, 5]))
})

describe('drawing one', () => {
  it('can take any turn that is offered, and still lead to the middle', () => {
    for (const z of [CHARTRES, MODELS[3].maze, MODELS[5].maze]) for (const s of spotsOf(z)) { const m = turnHere(z, s), j = m && join(m, s); if (j) { expect(unbroken(j), JSON.stringify(s)).toBe(true); expect(readMaze(writeMaze(j)), JSON.stringify(s)).toEqual(j) } }
  })
  it('lays every shape so that the stones and the way agree', () => {
    const rnd = chance(3); let n = 0
    for (const [rings, arms, outline] of [[7, 4, 'square'], [9, 3, 'square'], [11, 5, 'octagon'], [8, 4, 'round'], [13, 6, 'round'], [5, 8, 'octagon'], [3, 2, 'round']] as const) for (let i = 0; i < 300; i++) {
      const m = invent(CHARTRES, rings, arms, rnd, i % 2 === 0) ?? (i > 250 ? fresh(CHARTRES, rings, arms) : null); if (!m) continue
      const f = flood({ ...m, outline, teeth: false }, 6.45); expect(f.far, `${rings} ${arms} ${outline}`).toBeGreaterThan(f.long * 0.7); expect(f.blocked, `${rings} ${arms} ${outline} ${writeMaze(m)}`).toBe(false); n++; break
    }
    expect(n).toBe(7)
  })
  it('finds a way for every count of rings and axes that the sliders offer, but the few that have none', () => {
    for (let rings = 4; rings <= 15; rings += 3) for (const arms of [1, 4, 8]) { const m = fresh(CHARTRES, rings, arms); expect(m && unbroken(m) && coreLeast(m) <= WIDEST_CORE, `${rings} ${arms}`).toBe(true) }
  })
  it('keeps nothing that is broken from a damaged file', () => {
    const z = JSON.parse(writeMaze(CHARTRES)); for (const bad of [{ first: [1, 0] }, { turns: 4 }, { rings: 'x' }, { first: [...z.first].reverse() }, { arms: 99 }]) expect(readMaze(JSON.stringify({ ...z, ...bad }))).toBeNull()
    expect(readDesign({ ...DEFAULT, maze: '{"rings":' })!.maze).toBe(''); expect(readDesign({ ...DEFAULT, maze: writeMaze(MODELS[1].maze) })!.maze).toBe(writeMaze(MODELS[1].maze))
  })
})

describe('in the church', () => {
  const l = lay(DEFAULT), put = (p: Partial<Maze>) => ({ ...DEFAULT, labyrinth: 'yes' as const, maze: writeMaze({ ...CHARTRES, ...p }) })
  it('lies clear of the piers and the font, wherever it is moved and however large it is asked to be', () => {
    const font: P = [l.g.a * 0.52, l.west - l.g.L * 0.62]
    for (const outline of ['round', 'octagon', 'square'] as const) for (const along of [0, 0.5, 1]) for (const size of [4, 12, 20]) { const q = labyrinthAt(put({ outline, along, size }), l); expect(q.r).toBeLessThan(l.g.a - l.g.D * 0.5); expect(q.z - q.r).toBeGreaterThan(l.g.a); expect(gauge(outline, font[0], font[1] - q.z)).toBeGreaterThan(q.r + 1) }
    const c = labyrinthAt(put({ place: 'crossing', size: 20 }), l); expect(c.r).toBeGreaterThan(3); expect(Math.abs(c.z) + c.r).toBeLessThanOrEqual(l.g.a)
  })
  it('is walked from its door to its middle, never far from the next step, and ends before the altar', () => {
    const d = put({}), q = labyrinthAt(d, l), w = walkOf(d, l)!, start = paceAt(w, 0), end = paceAt(w, w.long + 9); expect(start.z).toBeGreaterThan(q.z + q.r); expect(Math.hypot(end.x, end.z - q.z)).toBeLessThan(0.01); expect(end.yaw).toBe(0)
    let was = start; for (let s = 0.1; s < w.long; s += 0.1) { const p = paceAt(w, s); expect(Math.hypot(p.x - was.x, p.z - was.z)).toBeLessThan(0.11); was = p }
    expect(walkOf({ ...DEFAULT, labyrinth: 'no' }, l)).toBeNull()
  })
})
