import { CELL, HALF, MOST, SIDE } from './design'
import { steepest, type Site } from './site'

export type Tool = 'raise' | 'lower' | 'smooth' | 'level' | 'ramp' | 'terrace' | 'settle'
export interface Hold { tool: Tool; /** Metres across. */ size: number; /** 1 is the usual strength. */ force: number }
/** The part of the ground that a stroke has changed. */
export interface Patch { x0: number; x1: number; z0: number; z1: number }
export const SIZE = [4, 100, 1] as const, FORCE = [0.2, 3, 0.1] as const
/** Height from one terrace to the next. */
export const LIFT = 3

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), ease = (t: number) => { const q = clamp(t, 0, 1); return q * q * (3 - 2 * q) }
const spot = (i: number) => i * CELL - HALF
/** Hand work dies away before the edge of its grid. */
const rim = (x: number, z: number) => ease((HALF - 6 - Math.max(Math.abs(x), Math.abs(z))) / 14)

/** Changes every spot within reach. `want` is given the height there and the hold of the brush, and answers with the new height. */
function touch(s: Site, x: number, z: number, r: number, want: (h: number, hold: number, i: number, j: number) => number): Patch {
  const a = clamp(Math.ceil((x - r + HALF) / CELL), 2, SIDE - 3), b = clamp(Math.floor((x + r + HALF) / CELL), 2, SIDE - 3), c = clamp(Math.ceil((z - r + HALF) / CELL), 2, SIDE - 3), d = clamp(Math.floor((z + r + HALF) / CELL), 2, SIDE - 3), made: [number, number][] = []
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
    const X = spot(i), Z = spot(j), q = Math.hypot(X - x, Z - z) / r; if (q >= 1) continue
    const k = j * SIDE + i, h = s.found(X, Z) + s.moved[k]; made.push([k, clamp(s.moved[k] + (want(h, (1 - q * q) ** 2, i, j) - h) * rim(X, Z), -MOST, MOST)])
  }
  for (const [k, v] of made) s.moved[k] = v
  return { x0: x - r - 2 * CELL, x1: x + r + 2 * CELL, z0: z - r - 2 * CELL, z1: z + r + 2 * CELL }
}

/** Holds a tool to the ground for `dt` seconds. `level` is the height at which the stroke began. A ramp is drawn with `ramp`. */
export function press(s: Site, hold: Hold, x: number, z: number, level: number, dt: number): Patch {
  const r = Math.max(hold.size / 2, CELL * 1.1), k = hold.force, at = (i: number, j: number) => s.found(spot(i), spot(j)) + s.moved[j * SIDE + i], pull = Math.min(1, dt * 7 * k)
  switch (hold.tool) {
    case 'raise': case 'lower': { const by = (hold.tool === 'raise' ? 1 : -1) * k * dt * (1.2 + r * 0.16); return touch(s, x, z, r, (h, w) => h + by * w) }
    case 'smooth': return touch(s, x, z, r, (h, w, i, j) => { let sum = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) sum += at(i + a, j + b); return h + (sum / 9 - h) * Math.min(1, w * dt * 14 * k) })
    case 'level': return touch(s, x, z, r, (h, w) => h + (level - h) * Math.min(1, pull * w * 1.6))
    case 'terrace': return touch(s, x, z, r, (h, w) => { const n = (h - level) / LIFT + 0.5, f = Math.floor(n); return h + ((f + ease((n - f - 0.7) / 0.3)) * LIFT + level - h) * Math.min(1, pull * w) })
    case 'settle': { for (let n = 0; n < 3; n++) slump(s, x, z, r); return { x0: x - r - 6, x1: x + r + 6, z0: z - r - 6, z1: z + r + 6 } }
    case 'ramp': return { x0: x, x1: x, z0: z, z1: z }
  }
}

/** Grades an even way from one spot to another, as wide as the tool, and eases its sides into the land. */
export function ramp(s: Site, a: [number, number], b: [number, number], wide: number): Patch {
  const ux = b[0] - a[0], uz = b[1] - a[1], long = Math.hypot(ux, uz) || 1, h0 = s.natural(...a), h1 = s.natural(...b), half = wide / 2, side = Math.max(4, half), r = long / 2 + half + side, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
  return touch(s, mx, mz, r, (h, _w, i, j) => {
    const x = spot(i) - a[0], z = spot(j) - a[1], t = clamp((x * ux + z * uz) / (long * long), 0, 1), d = Math.hypot(x - ux * t, z - uz * t)
    return h + (h0 + (h1 - h0) * t - h) * (1 - ease((d - half) / side))
  })
}

/** Lets earth that lies too steep slide to where it can rest. Earth is carried, never lost. Returns how far the worst of it still was from resting, and the spots between which anything moved. */
function slump(s: Site, x: number, z: number, r: number, box = [0, SIDE, 0, SIDE]) {
  const a = clamp(Math.ceil((x - r + HALF) / CELL), Math.max(3, box[0]), SIDE - 4), b = clamp(Math.floor((x + r + HALF) / CELL), 3, Math.min(SIDE - 4, box[1])), c = clamp(Math.ceil((z - r + HALF) / CELL), Math.max(3, box[2]), SIDE - 4), d = clamp(Math.floor((z + r + HALF) / CELL), 3, Math.min(SIDE - 4, box[3])), moved = [SIDE, 0, SIDE, 0], lies = steepest(s.soil) * 0.97, m = s.moved
  const w = b - a + 3, H = new Float32Array(w * (d - c + 3)), by = new Float32Array(H.length); let worst = 0
  for (let j = c - 1; j <= d + 1; j++) for (let i = a - 1; i <= b + 1; i++) H[(j - c + 1) * w + i - a + 1] = s.found(spot(i), spot(j)) + m[j * SIDE + i]
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
    if (Math.hypot(spot(i) - x, spot(j) - z) > r) continue
    const k = (j - c + 1) * w + i - a + 1
    for (const [o, far] of [[1, CELL], [w, CELL], [w + 1, CELL * Math.SQRT2], [w - 1, CELL * Math.SQRT2], [-1, CELL], [-w, CELL], [-w - 1, CELL * Math.SQRT2], [1 - w, CELL * Math.SQRT2]]) { const over = H[k] - H[k + o] - lies * far; if (over > 0) { moved[0] = Math.min(moved[0], i); moved[1] = Math.max(moved[1], i); moved[2] = Math.min(moved[2], j); moved[3] = Math.max(moved[3], j); worst = Math.max(worst, over); by[k] -= over * 0.11; by[k + o] += over * 0.11 } }
  }
  for (let j = c - 1; j <= d + 1; j++) for (let i = a - 1; i <= b + 1; i++) { const v = by[(j - c + 1) * w + i - a + 1]; if (v) m[j * SIDE + i] = clamp(m[j * SIDE + i] + v, -MOST, MOST) }
  return { worst, moved }
}
/** Lets the whole site slide until all of it rests, or nearly. */
export function settle(s: Site) {
  let box: number[] | undefined
  // Only what moved, and the spots beside it, can move in the next pass.
  for (let n = 0; n < 500; n++) { const { worst, moved } = slump(s, 0, 0, HALF * 1.5, box); if (worst < 0.05) break; box = [moved[0] - 2, moved[1] + 2, moved[2] - 2, moved[3] + 2] }
}
