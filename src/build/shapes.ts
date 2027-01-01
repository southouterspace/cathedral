import * as THREE from 'three'
import { archY } from '../model/params'
import type { P2 } from './mesh'

/** Half-roll with fillets, the common Gothic rib. w is the half width, d the depth. Runs from one side to the other. */
export function ribProfile(w: number, d: number, shape: 'roll' | 'keel' | 'chamfer' = 'roll'): P2[] {
  if (shape === 'chamfer') return [[-w, 0], [-w, d * 0.6], [-w * 0.6, d], [w * 0.6, d], [w, d * 0.6], [w, 0]]
  if (shape === 'keel') return [[-w, -0.05], [-w, d * 0.3], [-w * 0.7, d * 0.38], [-w * 0.62, d * 0.55], [-w * 0.4, d * 0.72], [-w * 0.16, d * 0.92], [0, d], [w * 0.16, d * 0.92], [w * 0.4, d * 0.72], [w * 0.62, d * 0.55], [w * 0.7, d * 0.38], [w, d * 0.3], [w, -0.05]]
  const out: P2[] = [[-w, -0.05], [-w, d * 0.32], [-w * 0.86, d * 0.4]]
  for (let i = 0; i <= 3; i++) { const a = (i / 3) * (Math.PI / 2); out.push([-w * (0.86 - 0.34 * Math.sin(a)), d * (0.62 - 0.22 * Math.cos(a))]) }
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.1 - (i / 8) * 1.2); out.push([w * 0.5 * Math.cos(a), d * (0.72 + 0.28 * Math.sin(a))]) }
  const left = out.slice(0, 7)
  return [...out, ...left.reverse().map(([x, y]) => [-x, y] as P2)]
}

export function rollProfile(r: number, seg = 8): P2[] {
  return Array.from({ length: seg + 1 }, (_, i) => { const a = Math.PI * (1.12 - (i / seg) * 1.24); return [Math.cos(a) * r, Math.sin(a) * r] as P2 })
}

/** Points of a two-centred arch from left springing to right, in (s, y). */
export function archPoints(half: number, rise: number, y0: number, seg = 14, c = 0): P2[] {
  const pts: P2[] = []
  // Even steps in angle: cosine spacing keeps the haunches smooth.
  for (let i = -seg; i <= seg; i++) {
    const t = i === 0 ? 0 : Math.sign(i) * half * Math.sin((Math.abs(i) / seg) * (Math.PI / 2))
    pts.push([c + t, y0 + archY(half, rise, t)])
  }
  return pts
}

export const poly = <T extends THREE.Path>(p: T, pts: P2[]) => { p.moveTo(...pts[0]); pts.slice(1).forEach(q => p.lineTo(...q)); p.closePath(); return p }
export const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
export const ccw = (p: P2[]) => (area(p) < 0 ? [...p].reverse() : p)

/** Arched opening standing on y0. */
export const opening = (half: number, y0: number, spring: number, rise: number, seg = 14, c = 0): P2[] =>
  ccw([[c + half, y0], ...archPoints(half, rise, spring, seg, c).reverse(), [c - half, y0]])

export function foil(cx: number, cy: number, r: number, n: number, seg = 7): P2[] {
  if (n < 3) return Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as P2 })
  // n equal circles, just touching, inscribed in r
  const s = Math.sin(Math.PI / n), q = (r * s) / (1 + s), d = r - q, out: P2[] = []
  const spread = Math.PI / 2 + Math.PI / n - 0.12
  for (let k = 0; k < n; k++) {
    const a = Math.PI / 2 + (k * 2 * Math.PI) / n
    for (let i = 0; i <= seg; i++) { const b = a - spread + (i / seg) * 2 * spread; out.push([cx + d * Math.cos(a) + q * Math.cos(b), cy + d * Math.sin(a) + q * Math.sin(b)]) }
  }
  return ccw(out)
}

export interface TraceryPlan { half: number; sill: number; spring: number; rise: number; holes: P2[][]; rims: { path: P2[]; closed: boolean; /** A thinner bar of the second order. */ light?: boolean; /** What is worked on each face: a moulding across the wall and across the bar, in the middle of the stone. */ cut?: P2[][] }[]; /** Half the thickness of the stone behind the bars, where they stand before it. */ core?: number; lancets: { c: number; half: number; spring: number; rise: number }[]; roses: { x: number; y: number; r: number }[]; petals?: { a: number; r0: number; r1: number; w0: number; w1: number }[] }

/** Lays out the stone net of a window by halving, as the masons did: lancets below, foiled circles where they leave room. */
export function planTracery(half: number, sill: number, spring: number, ratio: number, lights: number, foils: number, bar: number): TraceryPlan {
  const plan: TraceryPlan = { half, sill, spring, rise: half * ratio, holes: [], rims: [], lancets: [], roses: [] }
  const lancet = (c: number, h: number, sp: number) => {
    const w = Math.max(0.06, h)
    plan.holes.push(opening(w, sill + bar, sp, w * ratio, 9, c))
    plan.lancets.push({ c, half: w, spring: sp, rise: w * ratio })
    plan.rims.push({ path: [[c - w, sill + bar], ...archPoints(w, w * ratio, sp, 9, c), [c + w, sill + bar]], closed: false })
  }
  const rose = (x: number, y: number, r: number, n: number) => {
    if (r < 0.09) return
    plan.holes.push(foil(x, y, r * 0.93, r < 0.3 ? Math.min(n, 4) : n)); plan.roses.push({ x, y, r })
    plan.rims.push({ path: Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as P2 }), closed: true })
  }
  const split = (c: number, h: number, sp: number, n: number, b: number) => {
    const inner = h - b * 0.5
    if (n <= 1) return lancet(c, inner, sp)
    if (n % 2 === 0) {
      const sh = inner / 2, sub = sp - sh * ratio * 0.12
      for (const s of [-1, 1]) split(c + s * sh, sh - (n > 2 ? 0 : b * 0.1), sub, n / 2, b * (n > 2 ? 0.75 : 0.9))
      const best = largestCircle(c, sp, h, h * ratio, [-1, 1].map(s => ({ c: c + s * sh, half: sh, rise: sh * ratio, spring: sub })))
      rose(best.x, best.y, best.r - b * 0.55, foils)
    } else {
      const w = inner / n, rise = w * ratio, subs = Array.from({ length: n }, (_, i) => ({ c: c + (i - (n - 1) / 2) * 2 * w, half: w, rise, spring: sp - rise * 0.2 }))
      subs.forEach(s => lancet(s.c, w - b * 0.45, s.spring))
      const best = largestCircle(c, sp, h, h * ratio, subs)
      rose(best.x, best.y, best.r - b * 0.55, foils)
    }
  }
  split(0, half - bar * 0.5, spring, Math.max(1, Math.round(lights)), bar)
  return plan
}

interface Arc { c: number; half: number; rise: number; spring: number }
function largestCircle(c: number, spring: number, half: number, rise: number, below: Arc[]) {
  const outline = archPoints(half, rise, spring, 40, c), lower = below.flatMap(b => archPoints(b.half, b.rise, b.spring, 24, b.c))
  let best = { x: c, y: spring, r: 0 }
  for (let i = 0; i <= 80; i++) {
    const y = spring - half * 0.3 + ((rise + half * 0.3) * i) / 80
    if (below.some(b => Math.abs(c - b.c) < b.half && y < b.spring + archY(b.half, b.rise, c - b.c))) continue
    let r = Infinity
    for (const p of outline) r = Math.min(r, Math.hypot(p[0] - c, p[1] - y))
    for (const p of lower) r = Math.min(r, Math.hypot(p[0] - c, p[1] - y))
    if (r < half && r > best.r) best = { x: c, y, r }
  }
  return best
}

/** A wheel of tracery: an eye, petals that open outwards, and rings of circles between them, all in a round of radius R. */
export function planRose(cy: number, R: number, petals: number, rings: number, bar: number): TraceryPlan {
  const plan: TraceryPlan = { half: R, sill: cy - R, spring: cy, rise: R, holes: [], rims: [], lancets: [], roses: [], petals: [] }
  const n = Math.max(3, Math.round(petals)), step = Math.PI / n, at = (r: number, a: number): P2 => [Math.sin(a) * r, cy + Math.cos(a) * r]
  const round = (r: number, a: number, q: number, foils = 0) => {
    if (q < 0.08) return
    const [x, y] = at(r, a)
    plan.holes.push(foils ? foil(x, y, q * 0.95, foils) : foil(x, y, q * 0.95, 0)); plan.roses.push({ x, y, r: q })
    plan.rims.push({ path: Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * Math.PI * 2; return [x + Math.cos(t) * q, y + Math.sin(t) * q] as P2 }), closed: true })
  }
  const eye = R * 0.17; round(0, 0, eye - bar * 0.4, n >= 6 ? Math.min(12, n) : 6)
  const two = rings > 1, outer = R - bar * 0.7
  // The outermost circles touch the rim and one another; petals reach up between them.
  const q = Math.min(R * 0.17, (outer * Math.sin(step)) / (1 + Math.sin(step)) - bar * 0.35), d = outer - q
  // Each petal is as long as the bars about it allow, clear of its neighbours and of the circles outside it.
  const wide = (r: number) => r * Math.tan(step) - (bar * 0.5) / Math.cos(step), r0 = Math.max(eye + bar * 0.7, (0.05 + (bar * 0.5) / Math.cos(step)) / Math.tan(step)), px = d * Math.cos(step), pz = d * Math.sin(step)
  const spare = two ? q * 1.1 + bar * 0.6 : 0
  let r1 = outer - bar * 0.3 - spare, w1 = 0
  const clear = () => {
    w1 = Math.max(0.05, Math.min(wide(r1), R * 0.2))
    if (r1 + w1 * 1.15 > outer - bar * 0.3 - spare) return false
    if (rings < 1) return true
    for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI * 0.5; if (Math.hypot(r1 + Math.sin(t) * w1 * 1.15 - px, Math.cos(t) * w1 - pz) < q + bar * 0.45) return false }
    for (let i = 0; i < 8; i++) { const r = r0 + ((r1 - r0) * i) / 8, w = wide(r0) + ((w1 - wide(r0)) * i) / 8; if (Math.hypot(r - px, w - pz) < q + bar * 0.45) return false }
    return true
  }
  while (r1 > r0 + 0.2 && !clear()) r1 -= R * 0.01
  const w0 = Math.max(0.05, wide(r0)), reach = r1 + w1 * 1.15
  for (let k = 0; k < n; k++) {
    const a = 2 * k * step
    const c = Math.cos(a), s = Math.sin(a), put = (r: number, t: number): P2 => [s * r + c * t, cy + c * r - s * t]
    const path = [put(r0, -w0), put(r1, -w1), ...Array.from({ length: 9 }, (_, i) => { const t = Math.PI - ((i + 1) / 10) * Math.PI; return put(r1 + Math.sin(t) * w1 * 1.15, Math.cos(t) * w1) }), put(r1, w1), put(r0, w0)]
    plan.holes.push(ccw(path)); plan.rims.push({ path, closed: true }); plan.petals!.push({ a, r0, r1: r1 + w1 * 1.15, w0, w1 })
    if (rings > 0) round(d, a + step, q, 8)
    // Small quatrefoils fill what is left against the rim.
    if (two) { const space = outer - reach - bar * 0.6, r = outer - space / 2; round(r, a, Math.min(space / 2, Math.hypot(r - px, pz) - q - bar * 0.4), 4) }
  }
  return plan
}
