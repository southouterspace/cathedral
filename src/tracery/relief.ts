import type { P2 } from '../build/mesh'
import type { Edge, Tracery } from './design'
import type { Solved } from './solve'

/** How the stone stands out from the glass. The net of cusps is the back plane, and every bar stands before it at a height of its own, on both faces alike. All in metres from the middle of the stone. */
const FLAT = 0.16
/** Half the thickness of the back plane. It is thinned as the bars come forward. */
export const coreOf = (relief: number) => FLAT - 0.07 * relief
/** How far a bar stands out from the middle of the stone. `rise` runs from -1, just clear of the back plane, to 1. */
export const standOf = (relief: number, rise: number) => coreOf(relief) + relief * (0.03 + 0.11 * (rise + 1))
/** What a bar is given where nobody chose: the rim stands first, then the ring, then what is drawn, and thinner bars behind. */
export const USUAL = { rim: 1, ring: 0.5, eye: 0.5, line: 0, light: -0.6 } as const

/** Half the cut of a bar, from its foot on the back plane to its middle. Each point is how far from the middle line, over half its width, and how high, over its height. */
const CUTS: Record<Edge, P2[]> = {
  plain: [[1, 0], [1, 0.93], [0.93, 1], [0, 1]],
  splay: [[1, 0], [1, 0.22], [0.42, 1], [0, 1]],
  hollow: [[1, 0], [1, 0.18], ...Array.from({ length: 5 }, (_, i): P2 => { const a = ((i + 1) / 5) * (Math.PI / 2); return [0.36 + 0.5 * (1 - Math.sin(a)), 0.18 + 0.72 * (1 - Math.cos(a))] }), [0.36, 1], [0, 1]],
  roll: [[1, 0], [1, 0.15], [0.62, 0.45], ...Array.from({ length: 5 }, (_, i): P2 => { const a = ((i + 1) / 5) * (Math.PI / 2); return [0.62 * Math.cos(a), 0.45 + 0.55 * Math.sin(a)] })],
}
export const cutOf = (e: Edge) => CUTS[e]
/** The share of the bar that stands forward. The rest is a ledge on the back plane, where the cusps begin. */
const WIDE = 0.86
export const wideOf = (half: number, light: boolean) => half * (light ? 0.62 : 1) * WIDE
/** The whole cut of a bar on one face, as a moulding to be swept: across the wall, and across the bar. */
export function moulding(e: Edge, half: number, from: number, to: number, face: 1 | -1): P2[] {
  const side = CUTS[e].map(([w, h]): P2 => [(from + (to - from) * h) * face, w * half]), last = side.at(-1)!, all: P2[] = [...side.map(([x, w]): P2 => [x, -w]), ...side.slice(0, last[1] < 1e-9 ? -1 : undefined).reverse()]
  return face > 0 ? all : all.reverse()
}
/** The height of a bar at a distance from its middle line, both as shares. */
function heightAt(e: Edge, w: number) { const c = CUTS[e]; for (let i = c.length - 1; i > 0; i--) { const [a, x] = c[i], [b, y] = c[i - 1]; if (w <= b) return b - a < 1e-9 ? Math.max(x, y) : x + ((y - x) * (w - a)) / (b - a) } return 0 }

/** The stone of a wheel as light from the upper left shows it, size by size points, as red, green and blue with alpha. R is half the width of the rose in metres. */
export function shade(t: Tracery, s: Solved, size: number, R = 5): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(size * size * 4), view = 2.12, px = view / size, k = R / (1 + s.half), high = new Float32Array(size * size), cut = Array.from({ length: 513 }, (_, i) => heightAt(t.edge, i / 512))
  for (const b of s.bars) {
    const w = wideOf(s.half, b.light), h = (standOf(t.relief, b.rise) - coreOf(t.relief)) / k, p = b.closed ? [...b.path, b.path[0]] : b.path; if (h <= 0) continue
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i], ux = bx - ax, uy = by - ay, l = ux * ux + uy * uy || 1, x0 = Math.max(0, Math.floor((Math.min(ax, bx) - w + view / 2) / px)), x1 = Math.min(size - 1, Math.ceil((Math.max(ax, bx) + w + view / 2) / px)), y0 = Math.max(0, Math.floor((view / 2 - Math.max(ay, by) - w) / px)), y1 = Math.min(size - 1, Math.ceil((view / 2 - Math.min(ay, by) + w) / px))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = (x + 0.5) * px - view / 2, Y = view / 2 - (y + 0.5) * px, q = Math.min(1, Math.max(0, ((X - ax) * ux + (Y - ay) * uy) / l)), d = Math.hypot(X - ax - ux * q, Y - ay - uy * q) / w; if (d > 1) continue; const v = h * cut[Math.round(d * 512)], j = y * size + x; if (v > high[j]) high[j] = v }
    }
  }
  const slope = 0.62 * px, top = high.reduce((a, b) => Math.max(a, b), 0)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = (x + 0.5) * px - view / 2, Y = view / 2 - (y + 0.5) * px; if (X * X + Y * Y > (1 + s.half + 2 * px) ** 2) continue
    const j = y * size + x, at = (a: number, b: number) => high[Math.min(size - 1, Math.max(0, y + b)) * size + Math.min(size - 1, Math.max(0, x + a))], h = high[j], gx = (at(1, 0) - at(-1, 0)) / (2 * px), gy = (at(0, 1) - at(0, -1)) / (2 * px), n = 1 / Math.hypot(gx, gy, 1)
    let lit = Math.max(0, (gx * 0.5 + gy * 0.58 + 0.72) * n) / 1.05, dark = 0
    // What stands between the stone and the light throws a shadow on it.
    for (let i = 1; top - h - i * slope > dark; i++) { const a = -i * 0.65, b = -i * 0.76, p = Math.floor(a), q = Math.floor(b), m = a - p, r = b - q, o = (at(p, q) * (1 - m) + at(p + 1, q) * m) * (1 - r) + (at(p, q + 1) * (1 - m) + at(p + 1, q + 1) * m) * r - h - i * slope; if (o > dark) dark = o }
    lit *= 1 - Math.min(0.5, dark * 60); const v = 0.34 + 0.95 * lit
    out[j * 4] = 212 * v; out[j * 4 + 1] = 201 * v; out[j * 4 + 2] = 178 * v; out[j * 4 + 3] = 255
  }
  return out
}
