import { before, coreOf, passing, type Maze } from './design'
import { trace, turnsAt, type Leg, type Spot } from './way'

/** Across and along the church, from the middle of the labyrinth. The way in lies towards +y, which is west, and +x is to the right of whoever comes in. */
export type P = [number, number]
const TAU = Math.PI * 2, FACES = { round: 0, octagon: 8, square: 4 } as const
/** How far out a place lies, counted so that every ring is one number, whatever its outline. */
export const gauge = (o: Maze['outline'], x: number, y: number) => { const n = FACES[o]; if (!n) return Math.hypot(x, y); let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, x * Math.sin((i / n) * TAU) + y * Math.cos((i / n) * TAU)); return far }
/** A ring at a distance: the place on it in direction `a`, counted from the way in. */
const on = (o: Maze['outline'], r: number, a: number): P => { const n = FACES[o], k = n ? r / Math.cos(a - Math.round((a / TAU) * n) * (TAU / n)) : r; return [Math.sin(a) * k, Math.cos(a) * k] }
export const ring = (o: Maze['outline'], r: number, n = 48): P[] => (FACES[o] ? Array.from({ length: FACES[o] }, (_, i) => on(o, r, ((i + 0.5) / FACES[o]) * TAU)) : Array.from({ length: n }, (_, i) => on(o, r, (i / n) * TAU)))

/** The cusps round the outside at Chartres: 112, with the gap of the way in where one more would stand. */
export const CUSPS = 113
/** Every measure of a labyrinth laid `R` metres from its middle to its edge. */
export function measures(z: Maze, R: number) {
  // The cusps lie outside the last line, and the whole keeps its width.
  const out = z.teeth ? R / 1.0393 : R, core = out * coreOf(z), w = (out - core) / z.rings
  return { /** To the middle of the outermost line. */ out, core, /** From line to line. */ w, line: w * z.line, /** What is left to walk on. */ path: w * (1 - z.line), teeth: R - out }
}
export type Measures = ReturnType<typeof measures>

/** Everything that is laid, as lines through the middle of their stones. */
export interface Drawn { walls: P[][]; way: P[]; /** The stones of the way, where it is the way that is inlaid. They end where the middle begins. */ trod: P[]; /** The way as feet take it, with its turns rounded. */ walked: P[]; loops: P[][]; heart: P[][]; /** How wide the stones of the heart are. */ bold: number; cusps: P[][]; m: Measures }
const FINE = 0.05
export function draw(z: Maze, R: number): Drawn {
  const m = measures(z, R), { out, core, w } = m, o = z.outline, N = z.rings, Q = z.arms, bound = (i: number) => out - i * w, mid = (r: number) => out - (r - 0.5) * w, axis = (a: number) => (a / Q) * TAU
  const side = z.hand === 'left' ? -1 : 1, turned = (p: P[]): P[] => (side < 0 ? p.map(([x, y]): P => [-x, y]) : p)
  /** The direction in which a ring lies `off` metres beside an axis. */
  const beside = (r: number, a: number, off: number) => {
    if (!off) return a; const s = Math.sign(off), far = Math.abs(off); let lo = 0, hi = Math.PI * 0.45
    for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2, [x, y] = on(o, r, a + s * t); if (Math.abs(x * Math.cos(a) - y * Math.sin(a)) < far) lo = t; else hi = t }
    return a + s * hi
  }
  const arc = (r: number, a: number, b: number): P[] => {
    const n = Math.max(1, Math.ceil(Math.abs(b - a) / FINE)), at = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
    if (!FACES[o]) return at.map(t => on(o, r, t))
    // Straight sides need their corners and nothing else.
    const f = FACES[o], lo = Math.min(a, b), hi = Math.max(a, b), corners = Array.from({ length: f + 2 }, (_, i) => ((i - 0.5) / f) * TAU).filter(t => t > lo + 1e-6 && t < hi - 1e-6); if (b < a) corners.reverse()
    return [a, ...corners, b].map(t => on(o, r, t))
  }
  const walls: P[][] = []
  for (let i = 0; i <= N; i++) {
    const r = bound(i); let from = beside(r, 0, before(z.first, i) * w)
    const end = beside(r, TAU, -before(z.last, i) * w)
    if (i > 0 && i < N) for (let a = 1; a < Q; a++) if (z.turns[a - 1].includes(i)) { const to = beside(r, axis(a), -w); if (to > from) walls.push(arc(r, from, to)); from = beside(r, axis(a), w) }
    if (end > from) walls.push(arc(r, from, end))
  }
  const spoke = (a: number, off: number, r0: number, r1: number): P[] => [on(o, r0, beside(r0, a, off)), on(o, r1, beside(r1, a, off))]
  z.turns.forEach((t, i) => t.forEach(r => walls.push(spoke(axis(i + 1), 0, bound(r - 1), bound(r + 1)))))
  walls.push([[0, out], [0, core]])
  // Beside the way in, every ring stops short of the walks that pass it.
  for (const [mate, s] of [[z.first, 1], [z.last, -1]] as const) for (let c = 1; c <= N; c++) { let from = 0; for (let r = 1; r <= N + 1; r++) { const here = r <= N && passing(mate, r) >= c; if (here && !from) from = r; if (!here && from) { walls.push(spoke(0, s * c * w, bound(from - 1), bound(r - 1))); from = 0 } } }

  const lane = (r: number, near: boolean) => (passing(near ? z.first : z.last, r) + 0.5) * w
  const walk = (legs: Leg[], shut: boolean): P[] => {
    const path = legs.flatMap(l => { const at = (q: number, up: boolean) => (q === 0 ? beside(mid(l.ring), 0, lane(l.ring, true)) : q === Q ? beside(mid(l.ring), TAU, -lane(l.ring, false)) : beside(mid(l.ring), axis(q), (up ? 0.5 : -0.5) * w)); return arc(mid(l.ring), at(l.from, l.to > l.from), at(l.to, l.to < l.from)) })
    return shut && path.length ? [...path, path[0]] : path
  }
  const t = trace(z), last = t.way.at(-1)!, x = (last.to === 0 ? 1 : -1) * lane(last.ring, last.to === 0), way: P[] = [[w / 2, R + w], [w / 2, out], ...walk(t.way, false), [x, core * 0.8], [0, 0]]
  return { walls: walls.map(turned), way: turned(way), trod: turned([...way.slice(1, -2), [x, core]]), walked: turned(eased(way, w / 2)), loops: t.loops.map(l => turned(walk(l, true))), heart: heartOf(z, core).map(turned), bold: z.heart === 'cross' ? core * 0.15 : Math.min(m.line, core * 0.06), cusps: cuspsOf(z, m, before(z.first, 0) * w).map(turned), m }
}

/** Rounds the sharp corners of a path, taking `by` metres off the walk on either side of each. */
function eased(p: P[], by: number): P[] {
  const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  const place = (d: number): P => { let i = 1; while (i < p.length - 1 && at[i] < d) i++; const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t] }
  const sharp = p.flatMap((q, i) => { if (!i || i === p.length - 1) return []; const a = [q[0] - p[i - 1][0], q[1] - p[i - 1][1]], b = [p[i + 1][0] - q[0], p[i + 1][1] - q[1]]; return Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) > 0.5 ? [i] : [] })
  const out: P[] = []; let from = 0
  sharp.forEach((c, n) => {
    const t = Math.min(by, (at[c] - (n ? at[sharp[n - 1]] : 0)) / 2, ((n + 1 < sharp.length ? at[sharp[n + 1]] : at[at.length - 1]) - at[c]) / 2), a = place(at[c] - t), b = place(at[c] + t), q = p[c]
    for (let i = from; i < p.length && at[i] < at[c] - t - 1e-6; i++) out.push(p[i])
    for (let i = 0; i <= 5; i++) { const u = i / 5, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * q[0] + u * u * b[0], v * v * a[1] + 2 * u * v * q[1] + u * u * b[1]]) }
    from = at.findIndex(d => d > at[c] + t + 1e-6); if (from < 0) from = p.length
  })
  return [...out, ...p.slice(from)]
}

/** What lies in the middle: leaves that open towards it, as at Chartres, or a cross with its head to the east. */
function heartOf(z: Maze, core: number): P[][] {
  if (z.heart === 'petals') {
    const n = z.petals, c = (core * 0.97) / (1 + Math.sin(Math.PI / n)), r = core * 0.97 - c, gap = 0.62
    return Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * TAU; return Array.from({ length: 29 }, (_, i): P => { const t = a + Math.PI + gap + ((TAU - gap * 2) * i) / 28; return [Math.sin(a) * c + Math.sin(t) * r, Math.cos(a) * c + Math.cos(t) * r] }) })
  }
  return z.heart === 'cross' ? [[[0, core * 0.62], [0, -core * 0.72]], [[-core * 0.42, -core * 0.25], [core * 0.42, -core * 0.25]]] : []
}
/** Each cusp is a filled piece, pointed outwards between two round hollows. */
function cuspsOf(z: Maze, m: Measures, door: number): P[][] {
  if (!z.teeth) return []
  const edge = m.out + m.line / 2, high = m.teeth - m.line / 2, f = FACES[z.outline], out: P[][] = [], n = f ? Math.round(CUSPS / f) : CUSPS, step = f ? (2 * edge * Math.tan(Math.PI / f)) / n : TAU / CUSPS
  // Along a straight side they stand in a row, and round a circle each on its own ray.
  for (let i = 0; i < (f || 1); i++) for (let k = 0; k < n; k++) {
    const t = (i / f) * TAU, at = (u: number, h: number): P => { if (!f) return on('round', edge + h, (k + 0.5 + u / 2) * step); const s = (k + 0.5 + u / 2 - n / 2) * step; return [Math.sin(t) * (edge + h) + Math.cos(t) * s, Math.cos(t) * (edge + h) - Math.sin(t) * s] }
    const [x, y] = at(0, 0); if (y > 0 && y > edge * 0.7 && x > -door * 0.25 && x < door * 1.1) continue
    out.push([...Array.from({ length: 7 }, (_, j): P => { const u = (j - 3) / 3; return at(u, high * (1 - Math.sqrt(1 - (1 - Math.abs(u)) ** 2))) }), at(1, 0), at(-1, 0)])
  }
  return out
}

/** Where the hand may change the way: on the line between two rings, at an axis. */
export function spotAt(z: Maze, m: Measures, s: Spot): P {
  const r = m.out - s.k * m.w, side = z.hand === 'left' ? -1 : 1
  if (typeof s.at === 'number') { const [x, y] = on(z.outline, r, (s.at / z.arms) * TAU); return [x * side, y] }
  const mate = z[s.at], x = (before(mate, s.k) + (turnsAt(z, s) ? 0 : 0.5)) * m.w * (s.at === 'first' ? 1 : -1); return [x * side, Math.sqrt(Math.max(0, z.outline === 'round' ? r * r - x * x : r * r))]
}
export const lengthOf = (p: readonly P[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0)
/** A band of even width along a path, as four corners for every piece. Pieces share their corners, so that no gap is left where the path bends. */
export function band(path: readonly P[], wide: number, ends = 0): [P, P, P, P][] {
  const p = path.filter((q, i) => !i || Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) > 1e-5).map((q): P => [...q]); if (p.length < 2) return []
  const shut = p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-5, dir = p.slice(1).map((q, i): P => { const x = q[0] - p[i][0], y = q[1] - p[i][1], l = Math.hypot(x, y); return [x / l, y / l] })
  if (!shut && ends) { const a = dir[0], b = dir[dir.length - 1], z = p[p.length - 1]; p[0] = [p[0][0] - a[0] * ends, p[0][1] - a[1] * ends]; p[p.length - 1] = [z[0] + b[0] * ends, z[1] + b[1] * ends] }
  const edge = p.map(([x, y], i): [P, P] => { const a = dir[i - 1] ?? (shut ? dir[dir.length - 1] : dir[0]), b = dir[i] ?? (shut ? dir[0] : dir[dir.length - 1]), nx = -(a[1] + b[1]), ny = a[0] + b[0], l = Math.hypot(nx, ny) || 1, k = (wide / 2) / Math.max(0.5, (-nx * a[1] + ny * a[0]) / l), ox = (nx / l) * k, oy = (ny / l) * k; return [[x + ox, y + oy], [x - ox, y - oy]] })
  return p.slice(1).map((_, i) => [edge[i][0], edge[i + 1][0], edge[i + 1][1], edge[i][1]])
}
