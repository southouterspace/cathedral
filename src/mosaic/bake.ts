import { CELL, type Laid } from './lay'

/** Everything a stone's look depends on, shared with the shader in material.ts so that the still matches the walk. */
export interface Hand {
  /** Width of the joints as a part of a tessera, 0.02 to 0.3. */
  joint: number
  /** How far the stones lean out of true, in degrees. */
  tilt: number
}
export const JOINT_COLOUR = [118, 104, 88] as const
/** Beyond this many half widths a stone stops and mortar begins. */
export const REACH = 1.55

/** Two numbers from -1 to 1 for the stone in cell x, y. The shader works out the same ones. */
export const lean = (x: number, y: number): [number, number] => {
  const f = (a: number) => a - Math.floor(a), p = f(x * 0.1031 + y * 0.0973 + 0.137), q = f(p * (p + 33.33) * 17.13), r = f((p + q) * 43.17 * (q + 1.7))
  return [q * 2 - 1, r * 2 - 1]
}

/** The laid stones as flat maps, for thumbnails and for the renderer of stills. Row 0 is the top. */
export function bake(m: Laid, hand: Hand, w: number, h = Math.round((w * m.rows) / m.cols)) {
  const colour = new Uint8ClampedArray(w * h * 4), normal = new Uint8ClampedArray(w * h * 4), rough = new Uint8ClampedArray(w * h * 4)
  const half = 0.5 / CELL, sx = m.cols / w, sy = m.rows / h, sin = Math.sin((hand.tilt * Math.PI) / 180), px = sx / half
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const gx = (x + 0.5) * sx, gy = (y + 0.5) * sy, cx = Math.floor(gx), cy = Math.floor(gy)
    let f1 = 9, f2 = 9, q1 = -1, q2 = -1, ux = 0, uy = 0, ax = 1, ay = 0
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const u = cx + a, v = cy + b; if (u < 0 || v < 0 || u >= m.cols || v >= m.rows) continue
      const q = (v * m.cols + u) * 4, l = m.place[q + 3]; if (!l) continue
      const dx = gx - (u + (m.place[q] / 255) * 2 - 0.5), dy = gy - (v + (m.place[q + 1] / 255) * 2 - 0.5), t = (m.place[q + 2] / 255) * Math.PI, co = Math.cos(t), si = Math.sin(t)
      const e = (dx * co + dy * si) / (half * (0.25 + (l / 255) * 1.5)), f = (dy * co - dx * si) / half, d = Math.max(Math.abs(e), Math.abs(f))
      if (d < f1) { f2 = f1; q2 = q1; f1 = d; q1 = q; ux = e; uy = f; ax = co; ay = si } else if (d < f2) { f2 = d; q2 = q }
    }
    // 0 at the joint, growing inwards.
    const inner = Math.min((f2 - f1) * 0.5, REACH - f1) - hand.joint, k = Math.max(0, Math.min(1, inner / Math.max(0.08, px) + 0.5))
    const c = q1 < 0 ? 0 : q1 / 4, [tx, ty] = lean(c % m.cols, Math.floor(c / m.cols)), matter = q1 < 0 ? 0 : m.colour[q1 + 3]
    const shade = 0.55 + 0.45 * Math.min(1, inner / 0.12)
    for (let i = 0; i < 3; i++) colour[o + i] = JOINT_COLOUR[i] * 0.7 * (1 - k) + (q1 < 0 ? 0 : m.colour[q1 + i]) * k * Math.max(0.55, shade)
    colour[o + 3] = 255
    const bev = Math.max(0, 1 - inner / 0.14) * 0.35, along = Math.abs(ux) > Math.abs(uy)
    const nx = tx * sin + (along ? Math.sign(ux) * bev * ax : -Math.sign(uy) * bev * ay), ny = ty * sin + (along ? Math.sign(ux) * bev * ay : Math.sign(uy) * bev * ax)
    normal[o] = (nx * k * 0.5 + 0.5) * 255; normal[o + 1] = (-ny * k * 0.5 + 0.5) * 255; normal[o + 2] = (Math.sqrt(Math.max(0, 1 - (nx * nx + ny * ny) * k)) * 0.5 + 0.5) * 255; normal[o + 3] = 255
    rough[o + 1] = 235 * (1 - k) + (matter > 200 ? 70 : matter > 60 ? 80 : 150) * k; rough[o + 2] = matter > 200 ? 255 * k : 0; rough[o + 3] = 255
  }
  return { w, h, colour, normal, rough }
}
