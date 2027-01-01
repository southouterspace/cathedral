import type { P2 } from '../build/mesh'
import { USUAL } from './relief'
import { linesOf, type Foils, type Stroke, type Tracery } from './design'

/** The line a compass or a rule can draw: a round, or a straight line through p along u. Places on it are angles, or lengths from p. */
type Carrier = { c: P2; r: number; p?: undefined } | { p: P2; u: P2; c?: undefined }
interface Run { from: number; to: number; light: boolean; rise: number }
/** A piece of a line from one crossing to the next. */
export interface Edge { on: number; from: number; to: number; a: number; b: number; light: boolean; rise: number; rim: boolean; length: number }
export interface Cell {
  /** Which openings are the same one, repeated. */
  kin: number
  /** The middle lines round it. */
  outline: P2[]
  /** What is pierced, cusped. Empty where the space is too small and is only sunk in the stone. */
  holes: P2[][]
  /** The largest round within it. */
  disc: { x: number; y: number; r: number }
  corners: number; cusps: number; /** Chosen for this opening itself. */ own: boolean
}
export interface Solved {
  cells: Cell[]
  /** Middle lines of the bars, each as long as one stroke runs unbroken. */
  bars: { path: P2[]; closed: boolean; light: boolean; /** How far it stands forward, from -1 to 1. */ rise: number }[]
  /** Lines that hold on to nothing, and are left out of the stone. */
  loose: P2[][]
  /** Places where lines meet. */
  nodes: P2[]
  /** Half the width of a full bar. */
  half: number
  edges: { path: P2[]; rim: boolean }[]
  /** Pieces that were rubbed out, and by which point. */
  rubbed: { path: P2[]; by: number }[]
}

const TAU = Math.PI * 2, NEAR = 0.0035, gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** Width of a bar on a rim of radius 1. */
export const barOn = (t: Pick<Tracery, 'bar' | 'n'>) => 0.042 * t.bar

/** Every place a point comes to as the wheel is turned, and mirrored if it is a mirror. */
export function turns(t: Pick<Tracery, 'n' | 'way'>): ((p: P2) => P2)[] {
  return Array.from({ length: t.n }, (_, k) => { const a = (k * TAU) / t.n, c = Math.cos(a), s = Math.sin(a); return [1, ...(t.way === 'mirror' ? [-1] : [])].map(m => ([x, y]: P2): P2 => [c * m * x + s * y, -s * m * x + c * y]) }).flat()
}
/** The arcs or the line of one stroke, as it was drawn. `across` are three points on each: two ends and one between. */
export function partsOf(s: Extract<Stroke, { kind: 'curve' }>): [P2, P2, P2][] {
  const at = (a: P2, b: P2, bend: number): [P2, P2, P2] => { const h = bend / 2; return [a, [(a[0] + b[0]) / 2 - (b[1] - a[1]) * h, (a[1] + b[1]) / 2 + (b[0] - a[0]) * h], b] }
  if (!s.flow) return [at(s.a, s.b, s.bend)]
  const m: P2 = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]; return [at(s.a, m, s.bend), at(m, s.b, -s.bend)]
}

const pointOn = (k: Carrier, t: number): P2 => (k.c ? [k.c[0] + k.r * Math.cos(t), k.c[1] + k.r * Math.sin(t)] : [k.p[0] + k.u[0] * t, k.p[1] + k.u[1] * t])
const placeOn = (k: Carrier, q: P2) => (k.c ? Math.atan2(q[1] - k.c[1], q[0] - k.c[0]) : (q[0] - k.p[0]) * k.u[0] + (q[1] - k.p[1]) * k.u[1])
const headOn = (k: Carrier, t: number): P2 => (k.c ? [-Math.sin(t), Math.cos(t)] : k.u)

/** Lays every stroke round the wheel, joining those that run over one another. */
function gather(t: Tracery) {
  const lines: { k: Carrier; runs: Run[]; rim: boolean }[] = [{ k: { c: [0, 0], r: 1 }, runs: [{ from: 0, to: TAU, light: false, rise: t.stand.rim ?? USUAL.rim }], rim: true }]
  const put = (k: Carrier, from: number, to: number, light: boolean, rise: number) => {
    const same = lines.find(l => (k.c ? l.k.c && gap(l.k.c, k.c) < NEAR && Math.abs(l.k.r - k.r) < NEAR : l.k.p && Math.abs(l.k.u[0] * k.u[1] - l.k.u[1] * k.u[0]) < NEAR && Math.abs((k.p[0] - l.k.p[0]) * l.k.u[1] - (k.p[1] - l.k.p[1]) * l.k.u[0]) < NEAR))
    if (!same) { lines.push({ k, runs: [{ from, to, light, rise }], rim: false }); return }
    if (!k.c) { const a = placeOn(same.k, pointOn(k, from)), b = placeOn(same.k, pointOn(k, to)); from = Math.min(a, b); to = Math.max(a, b) }
    same.runs.push({ from, to, light, rise })
  }
  const turned = turns(t)
  for (const s of linesOf(t)) for (const f of turned) {
    const rise = s.rise ?? (s.light ? USUAL.light : USUAL.line)
    if (s.kind === 'circle') { put({ c: f(s.c), r: s.r }, 0, TAU, !!s.light, rise); continue }
    for (const q of partsOf(s)) {
      const [a, m, b] = q.map(f) as [P2, P2, P2], l = gap(a, b), h = ((m[0] - a[0]) * (b[1] - a[1]) - (m[1] - a[1]) * (b[0] - a[0])) / l
      if (l < 1e-4) continue
      if (Math.abs(h) < l * 0.004) { put({ p: a, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }, 0, l, !!s.light, rise); continue }
      const r = (l * l) / 8 / Math.abs(h) + Math.abs(h) / 2, k = (Math.abs(h) - r) / Math.abs(h), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, c: P2 = [x + (m[0] - x) * k, y + (m[1] - y) * k]
      let from = Math.atan2(a[1] - c[1], a[0] - c[0]), to = Math.atan2(b[1] - c[1], b[0] - c[0]); if (h < 0) [from, to] = [to, from]
      from = ((from % TAU) + TAU) % TAU; to = ((to % TAU) + TAU) % TAU; if (to <= from) to += TAU
      put({ c, r }, from, to, !!s.light, rise)
    }
  }
  return lines
}

/** Where two lines meet, as a place on each. Lines that only just touch meet once. */
function meet(a: Carrier, b: Carrier): [number, number][] {
  const on = (p: P2, q = p): [number, number] => [placeOn(a, p), placeOn(b, q)]
  if (a.c && b.c) {
    const d = gap(a.c, b.c), sum = a.r + b.r, off = Math.abs(a.r - b.r); if (d < 1e-6 || d > sum + NEAR || d < off - NEAR) return []
    const u: P2 = [(b.c[0] - a.c[0]) / d, (b.c[1] - a.c[1]) / d], out = (k: P2, r: number): P2 => [k[0] + u[0] * r, k[1] + u[1] * r]
    if (d > sum - NEAR) return [on(out(a.c, a.r), out(b.c, -b.r))]
    if (d < off + NEAR) return [a.r > b.r ? on(out(a.c, a.r), out(b.c, b.r)) : on(out(a.c, -a.r), out(b.c, -b.r))]
    const x = (d * d + a.r * a.r - b.r * b.r) / (2 * d), h = Math.sqrt(Math.max(0, a.r * a.r - x * x)), p = out(a.c, x); return [on([p[0] - u[1] * h, p[1] + u[0] * h]), on([p[0] + u[1] * h, p[1] - u[0] * h])]
  }
  if (a.p && b.p) { const z = a.u[0] * b.u[1] - a.u[1] * b.u[0]; if (Math.abs(z) < 1e-6) return []; const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / z; return [on(pointOn(a, t))] }
  if (a.p) return meet(b, a).map(([x, y]) => [y, x])
  const l = b as Extract<Carrier, { p: P2 }>, k = a as Extract<Carrier, { r: number }>, t = placeOn(l, k.c), p = pointOn(l, t), d = gap(p, k.c); if (d > k.r + NEAR) return []
  if (d > k.r - NEAR) return [[placeOn(k, p), t]]
  const h = Math.sqrt(k.r * k.r - d * d); return [t - h, t + h].map(x => [placeOn(k, pointOn(l, x)), x])
}

/** Cuts every line where it meets another. */
function cut(t: Tracery) {
  const lines = gather(t), cuts: number[][] = lines.map(() => []), nodes: P2[] = [], edges: Edge[] = [], grid = new Map<string, number[]>(), mids = new Map<string, P2[]>()
  // Only where both are really drawn: a cut made by a line's unseen remainder can fall where two others all but touch, and confuse them.
  const drawnAt = ({ k, runs }: (typeof lines)[number], v: number) => { const slack = (NEAR * 2) / (k.c ? k.r : 1); return runs.some(r => (k.c ? [v, v + TAU, v - TAU, v + 2 * TAU] : [v]).some(w => w > r.from - slack && w < r.to + slack)) }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) for (const [a, b] of meet(lines[i].k, lines[j].k)) if (drawnAt(lines[i], a) && drawnAt(lines[j], b)) { cuts[i].push(a); cuts[j].push(b) }
  // A line that ends on another is joined to it there.
  for (const [i, l] of lines.entries()) for (const r of l.runs) if (!l.k.c || r.to - r.from < TAU - 1e-9) for (const e of [r.from, r.to]) {
    const p = pointOn(l.k, e)
    for (const [j, o] of lines.entries()) { if (i === j) continue; const at = placeOn(o.k, p); if (gap(pointOn(o.k, at), p) < NEAR * 2) cuts[j].push(at) }
  }
  const node = (p: P2) => {
    const X = Math.floor(p[0] / 0.02), Y = Math.floor(p[1] / 0.02)
    for (let x = X - 1; x <= X + 1; x++) for (let y = Y - 1; y <= Y + 1; y++) for (const i of grid.get(`${x},${y}`) ?? []) if (gap(nodes[i], p) < NEAR * 2) return i
    nodes.push(p); const key = `${X},${Y}`; grid.set(key, [...(grid.get(key) ?? []), nodes.length - 1]); return nodes.length - 1
  }
  for (const [i, { k, runs, rim }] of lines.entries()) {
    const size = k.c ? k.r : 1, close = (NEAR * 1.5) / size, spots: number[] = []
    for (const r of runs) if (!k.c || r.to - r.from < TAU - 1e-9) spots.push(r.from, r.to); spots.push(...cuts[i])
    // A whole round is cut in three at least, so that no piece begins where it ends.
    if (k.c) { for (let j = 0; j < spots.length; j++) spots[j] = ((spots[j] % TAU) + TAU) % TAU }
    spots.sort((a, b) => a - b); const at = spots.filter((s, j) => j === 0 || s - spots[j - 1] > close); if (k.c && at.length > 1 && at[0] + TAU - at.at(-1)! < close) at.pop()
    while (k.c && at.length < 3) { let far = 0, w = 0; at.forEach((s, j) => { const d = (j + 1 < at.length ? at[j + 1] : at[0] + TAU) - s; if (d > w) { w = d; far = s + d / 2 } }); at.push(at.length ? far % TAU : 0); at.sort((a, b) => a - b) }
    for (let j = 0; j + (k.c ? 0 : 1) < at.length; j++) {
      const from = at[j], to = j + 1 < at.length ? at[j + 1] : at[0] + TAU, mid = (from + to) / 2, over = runs.filter(r => (k.c && r.to - r.from > TAU - 1e-9) || [mid, mid + TAU, mid - TAU].some(m => (k.c || m === mid) && m > r.from && m < r.to)); if (!over.length) continue
      const a = node(pointOn(k, from)), b = node(pointOn(k, to)), m = pointOn(k, mid); if (a === b || (!rim && Math.hypot(...m) >= 1 - NEAR / 2)) continue
      // Two lines that run together for a little way are one there.
      const pair = `${Math.min(a, b)},${Math.max(a, b)}`, same = mids.get(pair) ?? []; if (same.some(q => gap(q, m) < NEAR * 2)) continue
      mids.set(pair, [...same, m]); edges.push({ on: i, from, to, a, b, light: over.every(r => r.light), rise: Math.max(...over.map(r => r.rise)), rim, length: (to - from) * size })
    }
  }
  return { lines, nodes, edges }
}

const along = (k: Carrier, a: number, b: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => pointOn(k, a + ((b - a) * i) / n))
const steps = (k: Carrier, e: Edge, fine: number) => (k.c ? Math.max(2, Math.ceil(Math.max(e.length / (0.035 / fine), (e.to - e.from) / (0.14 / fine)))) : Math.max(2, Math.ceil(e.length / (0.05 / fine))))
const inside = (p: P2, o: P2[]) => { let on = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > p[1] !== o[j][1] > p[1] && p[0] < ((o[j][0] - o[i][0]) * (p[1] - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) on = !on; return on }
const toEdge = (p: P2, a: P2, b: P2) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t) }
const nearest = (p: P2, o: P2[]) => { let d = Infinity; for (let i = 0; i < o.length; i++) d = Math.min(d, toEdge(p, o[i], o[(i + 1) % o.length])); return d }
const sizeOf = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
export const within = inside

/** The largest round inside a shape, found by looking ever closer. */
function largest(o: P2[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of o) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  let best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: 0 }, w = (x1 - x0) / 2, h = (y1 - y0) / 2, c = best
  for (let pass = 0; pass < 5; pass++) { const n = pass ? 2 : 5; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const p: P2 = [c.x + (w * i) / n, c.y + (h * j) / n]; if (!inside(p, o)) continue; const r = nearest(p, o); if (r > best.r + 1e-6) best = { x: p[0], y: p[1], r } } c = best; w /= pass ? 2 : 4; h /= pass ? 2 : 4 }
  return best
}

/** Takes the crossed corners off a line that was moved inwards, and gives back the rounds that are left. */
function untangle(p: P2[]): P2[][] {
  const n = p.length, hits: { at: number; key: number; p: P2 }[] = []; let key = 0
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1])
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      const c = p[j], d = p[(j + 1) % n]; if (Math.min(c[0], d[0]) > x1 || Math.max(c[0], d[0]) < x0 || Math.min(c[1], d[1]) > y1 || Math.max(c[1], d[1]) < y0) continue
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - c[0], vy = d[1] - c[1], z = ux * vy - uy * vx; if (Math.abs(z) < 1e-14) continue
      const s = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / z, t = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / z; if (s < 0 || s >= 1 || t < 0 || t >= 1) continue
      const q: P2 = [a[0] + ux * s, a[1] + uy * s]; hits.push({ at: i + s, key, p: q }, { at: j + t, key, p: q }); key++
    }
  }
  if (!hits.length) return [p]
  hits.sort((a, b) => a.at - b.at)
  // At every crossing the path turns on to the other strand, so that no round crosses itself.
  const other = new Map<number, number>(), first = new Map<number, number>(); hits.forEach((h, i) => { const o = first.get(h.key); if (o === undefined) first.set(h.key, i); else { other.set(i, o); other.set(o, i) } })
  const out: P2[][] = [], used = hits.map(() => false)
  for (let i = 0; i < hits.length; i++) {
    if (used[i]) continue
    const o: P2[] = []
    // From each crossing along to the next one.
    for (let h = i; !used[h]; ) { used[h] = true; o.push(hits[h].p); const to = (h + 1) % hits.length, end = Math.floor(hits[to].at) + (to <= h ? n : 0); for (let j = Math.floor(hits[h].at) + 1; j <= end; j++) o.push(p[j % n]); h = other.get(to)! }
    out.push(o)
  }
  return out
}

interface Side { p: P2[]; /** Pointing into the opening. */ in: P2[]; s: number[]; half: number[]; length: number }
/** How many cusps each side of an opening has. */
function shareOut(sides: Side[], foils: Foils, r: number, closed: boolean): number[] {
  if (foils === 0 || r < 0.02) return sides.map(() => 0)
  const long = Math.max(...sides.map(s => s.length))
  if (closed) return [foils === 'auto' ? (r < 0.05 ? 0 : r < 0.12 ? 4 : r < 0.2 ? 6 : 8) : foils]
  if (foils === 'auto') return sides.map(s => (r < 0.055 || s.length < long * 0.45 ? 0 : Math.min(3, Math.max(sides.length === 1 ? 2 : 1, Math.round(s.length / (r * 2.3)) - 1))))
  // Each cusp goes where the spaces are still longest. Sides of one length are treated alike.
  const n = sides.map(() => 0); let left = foils
  while (left > 0) { const top = Math.max(...sides.map((s, i) => s.length / (n[i] + 1))), at = sides.flatMap((s, i) => (s.length / (n[i] + 1) > top * 0.97 ? [i] : [])); for (const i of at) n[i]++; left -= at.length }
  return n
}

/** Finds the openings between the lines, and carves each one: half a bar in from its middle lines, and cusped. */
export function solve(t: Tracery, fine = 1): Solved {
  const { lines, nodes, edges } = cut(t), half = barOn(t) / 2, turned = turns(t), live = edges.map(() => true), lost = new Set<number>(), gone = new Map<number, number>()
  for (const [by, p] of t.rubbed.entries()) for (const f of turned) {
    const q = f(p); let best = -1, d = 0.012
    for (const [i, e] of edges.entries()) { if (!live[i] || e.rim) continue; const k = lines[e.on].k, at = placeOn(k, q), on = [at, at + TAU, at - TAU].find(a => (k.c || a === at) && a > e.from && a < e.to); if (on === undefined) continue; const far = gap(pointOn(k, on), q); if (far < d) { d = far; best = i } }
    if (best >= 0) { live[best] = false; gone.set(best, by) }
  }
  // Ends that hold on to nothing are taken off, one piece after another.
  const at: number[][] = nodes.map(() => []); edges.forEach((e, i) => { if (live[i]) { at[e.a].push(i); at[e.b].push(i) } })
  const ends = at.flatMap((l, i) => (l.length === 1 ? [i] : []))
  while (ends.length) { const v = ends.pop()!, i = at[v].find(j => live[j]); if (i === undefined) continue; live[i] = false; lost.add(i); const e = edges[i], o = e.a === v ? e.b : e.a; at[o] = at[o].filter(j => live[j]); at[v] = []; if (at[o].length === 1) ends.push(o) }
  // So is whatever floats free of the rim.
  const held = new Set<number>(), look = edges.flatMap((e, i) => (e.rim && live[i] ? [e.a] : [])); while (look.length) { const v = look.pop()!; if (held.has(v)) continue; held.add(v); for (const i of at[v]) if (live[i]) look.push(edges[i].a, edges[i].b) }
  edges.forEach((e, i) => { if (live[i] && !held.has(e.a)) { live[i] = false; lost.add(i) } })

  // Round every place, the lines that leave it, in order. Lines that touch leave side by side and are told apart a little way on.
  const leave: { a: number; h: number }[][] = nodes.map(() => [])
  edges.forEach((e, i) => { if (!live[i]) return; const k = lines[e.on].k, size = k.c ? k.r : 1, d = Math.min(0.03, e.length / 2) / size; for (const [v, from, to, h] of [[e.a, e.from, e.from + d, i * 2], [e.b, e.to, e.to - d, i * 2 + 1]] as const) { const p = pointOn(k, from), q = pointOn(k, to); leave[v].push({ a: Math.atan2(q[1] - p[1], q[0] - p[0]), h }) } })
  const next = new Map<number, number>()
  for (const l of leave) { l.sort((a, b) => a.a - b.a); l.forEach((o, i) => next.set(o.h ^ 1, l[(i + l.length - 1) % l.length].h)) }
  const seen = new Set<number>(), faces: { hs: number[]; outline: P2[] }[] = []
  for (const first of next.keys()) {
    if (seen.has(first)) continue
    const hs: number[] = [], outline: P2[] = []; for (let h = first; !seen.has(h); h = next.get(h)!) { seen.add(h); hs.push(h) }
    for (const h of hs) { const e = edges[h >> 1], k = lines[e.on].k, p = along(k, e.from, e.to, steps(k, e, fine)); if (h & 1) p.reverse(); p.pop(); outline.push(...p) }
    if (sizeOf(outline) > 1e-5) faces.push({ hs, outline })
  }

  // One opening of each kind is carved, and its copies are turned into place.
  const cells: Cell[] = [], made: { x: number; y: number; size: number; face: (typeof faces)[number]; cell: Omit<Cell, 'kin'>; kin: number }[] = []
  for (const face of faces) {
    const size = sizeOf(face.outline); let x = 0, y = 0, l = 0; face.outline.forEach((a, i) => { const b = face.outline[(i + 1) % face.outline.length], w = gap(a, b); x += ((a[0] + b[0]) / 2) * w; y += ((a[1] + b[1]) / 2) * w; l += w }); x /= l; y /= l
    let done = false
    for (const m of made) {
      if (Math.abs(m.size - size) > size * 0.03 + 1e-5) continue
      const f = turned.find(f => gap(f([m.x, m.y]), [x, y]) < 0.006); if (!f) continue
      const flip = sizeOf([[0, 0], f([1, 0]), f([0, 1])]) < 0, go = (p: P2[]) => { const q = p.map(f); return flip ? q.reverse() : q }, [dx, dy] = f([m.cell.disc.x, m.cell.disc.y])
      cells.push({ ...m.cell, kin: m.kin, outline: go(m.cell.outline), holes: m.cell.holes.map(go), disc: { x: dx, y: dy, r: m.cell.disc.r } }); done = true; break
    }
    if (done) continue
    const mine = t.own.findLast(o => turned.some(f => inside(f(o.at), face.outline))), cell = { ...carve(face.hs, face.outline, mine ? mine.foils : t.foils, [x, y]), own: !!mine }, kin = made.length
    made.push({ x, y, size, face, cell, kin }); cells.push({ ...cell, kin })
  }

  function carve(hs: number[], outline: P2[], foils: Foils, mid: P2): Omit<Cell, 'kin' | 'own'> {
    const disc = largest(outline), bits = hs.map(h => { const e = edges[h >> 1], k = lines[e.on].k, back = h & 1, n = steps(k, e, fine * 2), ts = Array.from({ length: n + 1 }, (_, i) => (back ? e.to - ((e.to - e.from) * i) / n : e.from + ((e.to - e.from) * i) / n)); return { p: ts.map(q => pointOn(k, q)), in: ts.map(q => { const [x, y] = headOn(k, q); return (back ? [y, -x] : [-y, x]) as P2 }), half: half * (e.light ? 0.62 : 1), length: e.length } })
    // A corner is where the line turns sharply.
    const turn = (i: number) => { const a = bits[i].in.at(-1)!, b = bits[(i + 1) % bits.length].in[0]; return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) }
    // Lines that touch end in a point, either of the opening or of the stone that runs into it. A little way off they have parted enough to tell which.
    const off = (i: number, last: boolean) => { const p = bits[i].p, v = last ? p.at(-1)! : p[0], q = (last ? [...p].reverse() : p).find(q => gap(q, v) > 0.02) ?? (last ? p[0] : p.at(-1)!); return last ? [v[0] - q[0], v[1] - q[1]] : [q[0] - v[0], q[1] - v[1]] }
    const bends = bits.map((_, i) => { const a = turn(i); if (Math.abs(a) < 2.7) return a; const u = off(i, true), w = off((i + 1) % bits.length, false); return u[0] * w[1] - u[1] * w[0] < 0 ? -Math.abs(a) : Math.abs(a) }), corners = bends.flatMap((a, i) => (Math.abs(a) > 0.3 ? [i] : [])), closed = !corners.length, start = closed ? 0 : corners[0] + 1, sides: Side[] = []
    for (let j = 0; j < bits.length; j++) {
      const i = (start + j) % bits.length, b = bits[i]; if (!j || corners.includes((i + bits.length - 1) % bits.length)) sides.push({ p: [], in: [], s: [], half: [], length: 0 })
      const s = sides.at(-1)!; b.p.forEach((p, q) => { s.p.push(p); s.in.push(b.in[q]); s.half.push(b.half); s.s.push(s.length + (b.length * q) / (b.p.length - 1)) }); s.length += b.length
    }
    const room = disc.r - half, count = shareOut(sides, foils, room, closed), raw: P2[] = []
    // In a round, one foil looks straight out from the middle of the wheel.
    const away = closed ? sides[0].p.reduce((best, p, i) => { const q = Math.hypot(...mid) < 0.01 ? p[1] : (p[0] - mid[0]) * mid[0] + (p[1] - mid[1]) * mid[1]; return q > best.q ? { q, i } : best }, { q: -Infinity, i: 0 }).i : 0
    sides.forEach((s, i) => {
      const n = count[i], space = s.length / (closed ? n : n + 1), tips = Array.from({ length: n }, (_, k) => {
        const at = closed ? (((s.s[away] + space * (k + 0.5)) % s.length) + s.length) % s.length : space * (k + 1), j = Math.max(0, s.s.findIndex(v => v >= at)), p = s.p[j], u = s.in[j]
        // How far it is to the other side, straight across.
        let over = disc.r * 4; for (let q = 0; q < outline.length; q++) { const a = outline[q], b = outline[(q + 1) % outline.length], vx = b[0] - a[0], vy = b[1] - a[1], z = u[0] * vy - u[1] * vx; if (Math.abs(z) < 1e-12) continue; const d = ((a[0] - p[0]) * vy - (a[1] - p[1]) * vx) / z, w = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / z; if (d > 0.01 && w >= 0 && w <= 1) over = Math.min(over, d) }
        const wide = space / 2, want = Math.min(t.depth * 1.15 * wide, t.depth * (closed ? 1.1 : 0.85) * room), h = Math.min(want, over * 0.42 - s.half[j]); if (h < want * 0.45) return { at, h: 0, wide: 0 } // No cusp in the narrow end of a wedge.
        return { at, h, wide: Math.min(wide, h * (closed ? 2.1 : 1.45)) }
      }).filter(c => c.h > 0.004)
      const rise = (v: number) => { let h = 0; for (const c of tips) { let d = Math.abs(v - c.at); if (closed) d = Math.min(d, s.length - d); if (d >= c.wide) continue; const r = (c.wide ** 2 + c.h ** 2) / (2 * c.h), x = Math.min(r, c.wide - d); h = Math.max(h, Math.min(c.h * 0.95, r - Math.sqrt(r * r - x * x))) } return h }
      const put = (p: P2, u: P2, w: number, v: number) => { const d = w + rise(v); raw.push([p[0] + u[0] * d, p[1] + u[1] * d]) }
      s.p.forEach((p, j) => {
        put(p, s.in[j], s.half[j], s.s[j]); if (j + 1 >= s.p.length || s.s[j + 1] - s.s[j] < 1e-6) return
        // More points where a cusp is carved.
        const a = s.s[j], b = s.s[j + 1], q = s.p[j + 1], u = s.in[j], w = s.in[j + 1], close = tips.some(c => a < c.at + c.wide && b > c.at - c.wide) ? 3 * fine : 0, marks = [...Array.from({ length: close }, (_, i) => a + ((b - a) * (i + 1)) / (close + 1)), ...tips.flatMap(c => [c.at]).filter(v => v > a && v < b)].sort((x, y) => x - y)
        for (const v of marks) { const f = (v - a) / (b - a), nx = u[0] + (w[0] - u[0]) * f, ny = u[1] + (w[1] - u[1]) * f, l = Math.hypot(nx, ny), e = (b - a) * f * (1 - f) * 0.5 * (b - a) * ((u[0] * w[1] - u[1] * w[0]) / (b - a)); put([p[0] + (q[0] - p[0]) * f - (nx / l) * e, p[1] + (q[1] - p[1]) * f - (ny / l) * e], [nx / l, ny / l], s.half[j], v) }
      })
      // Where the opening turns outwards, the stone goes round the point.
      if (!closed) { const a = bends[corners[(i + 1) % corners.length]]; if (a < -0.3) { const p = s.p.at(-1)!, u = s.in.at(-1)!, w = s.half.at(-1)!, o = Math.atan2(u[1], u[0]); for (let q = 1; q < 6; q++) raw.push([p[0] + Math.cos(o + (a * q) / 6) * w, p[1] + Math.sin(o + (a * q) / 6) * w]) } }
    })
    const clean = raw.filter((p, i) => gap(p, raw[(i + raw.length - 1) % raw.length]) > 1e-5), enough = Math.max(0.0006, half * half * 0.7)
    const holes = untangle(clean).filter(h => { if (h.length < 4 || sizeOf(h) < enough) return false; const m = largest(h); return m.r > half * 0.32 && inside([m.x, m.y], outline) && nearest([m.x, m.y], outline) > half * 0.9 })
    return { outline, holes, disc, corners: corners.length, cusps: count.reduce((a, b) => a + b, 0) }
  }

  // The bars, followed along each line as far as it runs.
  const bars: Solved['bars'] = []
  lines.forEach((l, i) => {
    const mine = edges.filter((e, j) => e.on === i && live[j]).sort((a, b) => a.from - b.from), runs: Edge[][] = []
    for (const e of mine) { const last = runs.at(-1); if (last && last.at(-1)!.b === e.a && last.at(-1)!.light === e.light && last.at(-1)!.rise === e.rise) last.push(e); else runs.push([e]) }
    if (l.k.c && runs.length > 1 && runs.at(-1)!.at(-1)!.b === runs[0][0].a && runs[0][0].light === runs.at(-1)![0].light && runs[0][0].rise === runs.at(-1)![0].rise) runs.unshift([...runs.pop()!, ...runs.shift()!])
    for (const r of runs) { const closed = !!l.k.c && r.length > 1 && r[0].a === r.at(-1)!.b, path = r.flatMap((e, j) => { const p = along(l.k, e.from, e.to, steps(l.k, e, fine)); return j + 1 < r.length || closed ? p.slice(0, -1) : p }); bars.push({ path, closed, light: r[0].light, rise: r[0].rise }) }
  })
  const drawn = (i: number) => along(lines[edges[i].on].k, edges[i].from, edges[i].to, steps(lines[edges[i].on].k, edges[i], fine))
  return { cells, bars, loose: [...lost].map(drawn), rubbed: [...gone].map(([i, by]) => ({ path: drawn(i), by })), nodes: nodes.filter((_, i) => leave[i].length), half, edges: edges.flatMap((e, i) => (live[i] ? [{ path: drawn(i), rim: e.rim }] : [])) }
}
