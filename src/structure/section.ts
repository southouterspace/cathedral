import { REBAR, type Material } from './hidden.materials'

/** What a cut through a member shows. Round ones are solid when `wall` is 0. Metres. */
export interface Cut {
  shape: 'round' | 'box' | 'lattice' | 'cage'
  /** Diameter, or depth in the plane of bending. */ d: number
  /** Width of a box. */ b: number
  /** Thickness of the wall, 0 for solid. */ wall: number
  /** Share of a concrete section that is steel bar. */ bar: number
  /** Squeeze put in by tendons, MPa. */ squeeze: number
  /** Open steelwork: how many tubes run its length, how thick each is, and how far apart the knots are that hold it. */
  tubes?: number; tube?: number; panel?: number
}
export const round = (d: number, more: Partial<Cut> = {}): Cut => ({ shape: 'round', d, b: d, wall: 0, bar: 0, squeeze: 0, ...more })
export const box = (d: number, b: number, more: Partial<Cut> = {}): Cut => ({ shape: 'box', d, b, wall: 0, bar: 0, squeeze: 0, ...more })

/** Four tubes at the corners of a box, joined on every face by slanting braces: a truss that is stiff every way. */
export const lattice = (d: number, b: number, tube: number): Cut => ({ ...box(d, b), shape: 'lattice', tubes: 4, tube: Math.min(tube, d / 4, b / 4), panel: Math.max(Math.min(d, 20 * tube), 2 * tube) })
/** Tubes in a ring, laced to their neighbours: the frame of an open spire. */
export const cage = (d: number, tubes: number, tube: number): Cut => { const t = Math.min(tube, d / 5); return { ...round(d), shape: 'cage', tubes, tube: t, panel: Math.max(Math.min((Math.PI * d) / tubes, 20 * t), 2 * t) } }
/** Walls a twentieth of the width keep a tube from crumpling. Braces are half as wide as the tubes they join. */
const pipe = (d: number) => { const i = d * 0.9; return { A: (Math.PI / 4) * (d * d - i * i), r: Math.hypot(d, i) / 4 } }
const faces = (c: Cut) => (c.shape === 'cage' ? [Array(c.tubes!).fill(c.d * Math.sin(Math.PI / c.tubes!))] : [[c.d, c.d], [c.b, c.b]]).flat() as number[]
/** Strength of a straight tube held at both ends (EN 1993-1-1, 6.3.1, curve a for hot-finished tube), in newtons. */
export function strut(d: number, length: number, m: Material) {
  const { A, r } = pipe(d), bar = (length / r / Math.PI) * Math.sqrt(m.comp / (m.E * 1e3)), phi = 0.5 * (1 + 0.21 * (bar - 0.2) + bar * bar)
  return A * m.comp * 1e6 * Math.min(1, 1 / (phi + Math.sqrt(Math.max(0, phi * phi - bar * bar))))
}
/** The section that is weighed, m²: for open steelwork the braces count as well as the tubes. */
export function heft(c: Cut) {
  if (!c.tubes) return props(c).A
  return props(c).A + faces(c).reduce((s, w) => s + (pipe(c.tube! / 2).A * (Math.hypot(w, c.panel!) + w)) / c.panel!, 0)
}
/** Width of all the steel that the wind can find in it, each piece counted once and none sheltered by another. */
export const bare = (c: Cut) => c.tubes! * c.tube! + faces(c).reduce((s, w) => s + ((c.tube! / 2) * (Math.hypot(w, c.panel!) + w)) / c.panel!, 0) * (2 / Math.PI)
/** The greatest force across it, N, that the braces can pass from tube to tube. */
export function shearLimit(c: Cut, m: Material) {
  if (!c.tubes) return Infinity
  const w = c.shape === 'cage' ? faces(c)[0] : c.d, long = Math.hypot(w, c.panel!)
  // Single lacing also feels the tubes shorten, which adds up to a quarter to what the braces bear (tried tube by tube in steel.test.ts).
  return (c.shape === 'cage' ? 0.75 * c.tubes / 2 : 0.85 * 2) * strut(c.tube! / 2, long, m) * (w / long)
}

export function props(c: Cut) {
  if (c.tubes) {
    // Bending runs up and down in the tubes. A tenth is taken off for the give of the braces.
    const A = c.tubes * pipe(c.tube!).A, h = (c.d - c.tube!) / 2, I = 0.9 * A * h * h * (c.shape === 'cage' ? 0.5 : 1)
    return { A, I, W: I / (c.d / 2) }
  }
  const t = c.wall > 0 ? Math.min(c.wall, c.d / 2, c.b / 2) : 0
  if (c.shape === 'round') {
    const i = t ? c.d - 2 * t : 0, A = (Math.PI / 4) * (c.d ** 2 - i ** 2), I = (Math.PI / 64) * (c.d ** 4 - i ** 4)
    return { A, I, W: I / (c.d / 2) }
  }
  const h = t ? c.d - 2 * t : 0, w = t ? c.b - 2 * t : 0, A = c.d * c.b - h * w, I = (c.b * c.d ** 3 - w * h ** 3) / 12
  return { A, I, W: I / (c.d / 2) }
}

/** The section in thin slices across its depth, from the edge that bending squeezes most: [distance from middle, area]. */
function slices(c: Cut, n = 48): [number, number][] {
  const r = c.d / 2, out: [number, number][] = [], t = c.wall > 0 ? Math.min(c.wall, r, c.b / 2) : 0
  for (let i = 0; i < n; i++) {
    const y = r - ((i + 0.5) * c.d) / n, hole = t > 0 && Math.abs(y) < r - t
    const w = c.shape === 'box' ? c.b - (hole ? c.b - 2 * t : 0) : 2 * Math.sqrt(r * r - y * y) - (hole ? 2 * Math.sqrt((r - t) ** 2 - y * y) : 0)
    out.push([y, (w * c.d) / n])
  }
  return out
}

/**
 * The greatest bending (N·m) a section can carry together with a thrust N (newtons, + squeezes).
 * Steel and timber share their strength between thrust and bending. Stone and concrete cannot pull, so the force must
 * find a patch of the section to press on; steel bars pull for concrete, and tendons add thrust for stone.
 */
const known = new Map<string, (N: number) => number>()
export function bendingLimit(c: Cut, m: Material) {
  const key = `${m.name}|${c.shape}|${c.d}|${c.b}|${c.wall}|${c.bar}|${c.squeeze}|${c.tubes ?? 0}|${c.tube ?? 0}`, had = known.get(key)
  if (had) return had
  if (known.size > 4000) known.clear()
  const f = findLimit(c, m)
  known.set(key, f)
  return f
}
function findLimit(c: Cut, m: Material) {
  const { A, W } = props(c), fc = m.comp * 1e6, ft = m.tens * 1e6
  if (c.tubes) {
    // The hardest pressed tube takes its share of the thrust and the bending over the distance between the two sides.
    const push = strut(c.tube!, c.panel!, m), pull = pipe(c.tube!).A * ft, arm = ((c.d - c.tube!) / 2) * c.tubes * (c.shape === 'cage' ? 0.5 : 1)
    return (N: number) => Math.max(0, Math.min(push - N / c.tubes!, pull + N / c.tubes!)) * arm
  }
  if (m.kind === 'steel' || m.kind === 'timber') return (N: number) => (N >= 0 ? Math.max(0, 1 - N / (A * fc)) : Math.max(0, 1 + N / (A * ft))) * W * Math.min(fc, ft)
  const parts = slices(c), As = m.kind === 'concrete' ? c.bar * A : 0, fy = REBAR * 1e6, P = c.squeeze * 1e6 * A
  // Slide the neutral axis from edge to edge and note each pair of thrust and bending that can be reached.
  const curve: [number, number][] = [[-As * fy - P, 0]]
  let n = -As * fy, q = 0
  for (const [y, a] of parts) {
    // Bars lie near the faces, at nine tenths of the slice's distance from the middle.
    const s = As * (a / A)
    n += a * fc + 2 * s * fy; q += a * fc * y + 2 * s * fy * y * 0.9
    curve.push([n - P, q])
  }
  return (N: number) => {
    if (N <= curve[0][0] || N >= curve[curve.length - 1][0]) return 0
    let i = 1
    while (curve[i][0] < N) i++
    const [n0, m0] = curve[i - 1], [n1, m1] = curve[i]
    return m0 + ((m1 - m0) * (N - n0)) / (n1 - n0)
  }
}

/**
 * How many times over a member could carry its thrust N and bending M (loads growing together) before its section gives
 * way. The bend grows as the frame nears buckling at `critical` times the load, and no member is perfectly straight.
 */
export function margin(c: Cut, m: Material, N: number, M: number, critical = Infinity, length = 0, most = 20) {
  const limit = bendingLimit(c, m), bow = N > 0 ? N * m.bow * length : 0
  const holds = (k: number) => k < critical * 0.999 && (M + bow) * k / (1 - (N > 0 ? k / critical : 0)) <= limit(N * k) && (limit(N * k) > 0 || (N === 0 && M === 0))
  if (holds(most)) return most
  let lo = 0, hi = most
  for (let i = 0; i < 18; i++) { const k = (lo + hi) / 2; if (holds(k)) lo = k; else hi = k }
  return lo
}
