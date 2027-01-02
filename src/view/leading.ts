import type { P2 } from '../build/mesh'

/**
 * How a glazier divides one opening in the stone. Glass cannot be cut with a sharp notch, so a lead runs to every point of the
 * stone; a border follows the edge; and a picture is made as large as the opening allows and no larger.
 */
export interface Disc { x: number; y: number; r: number }
const TAU = Math.PI * 2, gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])
const toLine = (x: number, y: number, a: P2, b: P2) => { const ux = b[0] - a[0], uy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1))); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t) }
export const inside = (x: number, y: number, o: readonly P2[]) => { let on = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > y !== o[j][1] > y && x < ((o[j][0] - o[i][0]) * (y - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) on = !on; return on }
/** How far a point within the opening is from its stone. */
export const clearOf = (x: number, y: number, o: readonly P2[]) => { let d = Infinity; for (let i = 0; i < o.length; i++) d = Math.min(d, toLine(x, y, o[i], o[(i + 1) % o.length])); return d }
/** The same opening with its points evenly spread, running anticlockwise, and every corner kept. */
export function evenly(o: readonly P2[], step: number): P2[] {
  const turn = o.reduce((s, a, i) => { const b = o[(i + 1) % o.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0), p = turn < 0 ? [...o].reverse() : o
  return p.flatMap((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.round(gap(a, b) / step)); return Array.from({ length: n }, (_, k): P2 => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]) })
}
/** The largest round that fits in an opening beside those already there, no nearer than `off` to the stone. Found on a net and then closed in on. */
export function roundIn(o: readonly P2[], off = 0, taken: readonly Disc[] = []): Disc {
  const xs = o.map(p => p[0]), ys = o.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
  const room = (x: number, y: number) => { let r = Infinity; for (const d of taken) { r = Math.min(r, Math.hypot(x - d.x, y - d.y) - d.r); if (r <= 0) return -1 } return inside(x, y, o) ? Math.min(r, clearOf(x, y, o) - off) : -1 }
  let best: Disc = { x: x0 + w / 2, y: y0 + h / 2, r: 0 }; const n = 15
  for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) { const x = x0 + (w * i) / n, y = y0 + (h * j) / n, r = room(x, y); if (r > best.r * 1.01) best = { x, y, r } }
  for (let s = Math.max(w, h) / n; s > Math.max(w, h) * 0.0008; s *= 0.6) for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, x = best.x + Math.cos(a) * s, y = best.y + Math.sin(a) * s, r = room(x, y); if (r > best.r) best = { x, y, r } }
  return best
}
/** The axis an opening is mirrored about, if it is: a place on it and its angle. Only the line towards `from` and the upright are tried. */
export function axisOf(o: readonly P2[], from: P2): { x: number; y: number; a: number } | null {
  let A = 0, x = 0, y = 0; o.forEach((p, i) => { const q = o[(i + 1) % o.length], k = p[0] * q[1] - q[0] * p[1]; A += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k }); if (!A) return null
  x /= 3 * A; y /= 3 * A; const size = Math.sqrt(Math.abs(A) / 2), d = Math.hypot(x - from[0], y - from[1])
  for (const a of [...(d > size * 0.1 ? [Math.atan2(y - from[1], x - from[0])] : []), Math.PI / 2]) if (o.every(p => { const [mx, my] = mirrored(p[0], p[1], { x, y, a }); return clearOf(mx, my, o) < size * 0.03 })) return { x, y, a }
  return null
}
export const mirrored = (x: number, y: number, m: { x: number; y: number; a: number }): P2 => { const c = Math.cos(2 * m.a), s = Math.sin(2 * m.a), dx = x - m.x, dy = y - m.y; return [m.x + c * dx + s * dy, m.y + s * dx - c * dy] }
/** The largest round whose middle is on the axis. */
export function roundOn(o: readonly P2[], m: { x: number; y: number; a: number }, off = 0): Disc {
  const c = Math.cos(m.a), s = Math.sin(m.a), t = o.map(p => (p[0] - m.x) * c + (p[1] - m.y) * s), a = Math.min(...t), b = Math.max(...t), at = (v: number): Disc => { const x = m.x + c * v, y = m.y + s * v; return { x, y, r: inside(x, y, o) ? clearOf(x, y, o) - off : -1 } }
  let v = 0, best = at(0); for (let i = 1; i < 40; i++) { const q = a + ((b - a) * i) / 40, d = at(q); if (d.r > best.r) { best = d; v = q } }
  for (let h = (b - a) / 60; h > (b - a) * 0.0005; h *= 0.6) for (const q of [v - h, v + h]) { const d = at(q); if (d.r > best.r) { best = d; v = q } }
  return best
}
/** The rounds of one light: the middle one, and those in the lobes, set alike on both sides where the stone is alike. */
export function roundsOf(o: readonly P2[], off: number, from: P2, least: (c: Disc) => number, most = 10): { middle: Disc; lobes: Disc[] } {
  const large = roundIn(o, off), axis = axisOf(o, from), on = axis && roundOn(o, axis, off), middle = on && on.r > large.r * 0.6 ? on : large, lobes: Disc[] = []
  while (lobes.length < most) {
    const d = roundIn(o, off, [middle, ...lobes]); if (d.r < least(middle)) break
    if (axis) {
      const [x, y] = mirrored(d.x, d.y, axis), apart = Math.hypot(x - d.x, y - d.y)
      if (apart > d.r * 0.1) {
        const r = Math.min(d.r, apart / 2, inside(x, y, o) ? clearOf(x, y, o) - off : 0, ...[middle, ...lobes].map(q => Math.hypot(x - q.x, y - q.y) - q.r))
        if (r > d.r * 0.55) { lobes.push({ ...d, r }, { x, y, r }); continue }
      }
    }
    lobes.push(d)
  }
  return { middle, lobes }
}
/** The points of the stone that reach into the opening, as places in its outline. */
export function pointsOf(o: readonly P2[], reach: number): number[] {
  const n = o.length, way = (i: number, k: number) => { let j = i, l = 0; while (l < reach) { const q = (j + k + n) % n; l += gap(o[j], o[q]); j = q; if (j === i) break } return o[j] }, turn = o.map((p, i) => { const a = way(i, -1), b = way(i, 1); return Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) }), out: number[] = []
  for (const i of turn.map((_, i) => i).filter(i => turn[i] < -0.55).sort((a, b) => turn[a] - turn[b])) if (out.every(j => gap(o[i], o[j]) > reach * 1.5)) out.push(i)
  return out.sort((a, b) => a - b)
}
/** The directions in which leads leave the middle of a panel: one to every point of the stone, and others between, so that no piece is too wide to cut. */
export function raysOf(c: Disc, o: readonly P2[], points: readonly number[], wide: number): number[] {
  const at = points.map(i => (Math.atan2(o[i][1] - c.y, o[i][0] - c.x) + TAU) % TAU).sort((a, b) => a - b).filter((a, i, l) => !i || a - l[i - 1] > 0.08), far = Math.max(c.r, wide), out: number[] = []
  if (!at.length) at.push(Math.PI / 2)
  at.forEach((a, i) => { const b = i + 1 < at.length ? at[i + 1] : at[0] + TAU, n = Math.max(at.length === 1 ? 4 : 1, Math.round(((b - a) * far * 1.25) / wide)); for (let k = 0; k < n; k++) out.push(a + ((b - a) * k) / n) })
  return out
}
