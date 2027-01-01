import type { Lamp } from './place'
import { FAR, MAP, towards, type Air } from './trace'

/** Which lights may reach each box of the air, so that a stone asks only the few that matter to it. */
export const MANY = 24, NONE = 65535
export interface Near { min: [number, number, number]; cell: number; n: [number, number, number]; /** MANY numbers for each box, strongest first, then NONE. */ list: Uint16Array }
/** `maps` holds the shadow map of every lamp, in order. `strength` is the level of each. */
export function near(lamps: Lamp[], maps: Float32Array, strength: number[], outside: Air): Near {
  const size = outside.n.map(v => v * outside.cell), top = Math.max(size[1], ...lamps.map(l => l.at[1] + 45)), cell = Math.max(5, Math.cbrt((size[0] * top * size[2]) / 19000)), n = [Math.ceil(size[0] / cell), Math.ceil(top / cell), Math.ceil(size[2] / cell)] as Near['n'], min = outside.min, r0 = cell * 0.87
  const count = n[0] * n[1] * n[2], list = new Uint16Array(count * MANY).fill(NONE), worth = new Float32Array(count * MANY)
  lamps.forEach((l, i) => {
    if (strength[i] <= 0) return
    const h = [l.aim[1] * l.side[2] - l.aim[2] * l.side[1], l.aim[2] * l.side[0] - l.aim[0] * l.side[2], l.aim[0] * l.side[1] - l.aim[1] * l.side[0]], far = 130
    const lo = min.map((m, k) => Math.max(0, Math.floor((l.at[k] - far - m) / cell))), hi = min.map((m, k) => Math.min(n[k] - 1, Math.floor((l.at[k] + far - m) / cell)))
    for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) {
      const v = [min[0] + (x + 0.5) * cell - l.at[0], min[1] + (y + 0.5) * cell - l.at[1], min[2] + (z + 0.5) * cell - l.at[2]], r = Math.hypot(...v), slack = Math.asin(Math.min(1, r0 / Math.max(r, 1e-3))), ax = (v[0] * l.aim[0] + v[1] * l.aim[1] + v[2] * l.aim[2]) / Math.max(r, 1e-3), t = Math.acos(Math.min(1, Math.max(-1, ax)))
      if (t - slack > l.web.reach) continue
      const a = v[0] * l.side[0] + v[1] * l.side[1] + v[2] * l.side[2], b = v[0] * h[0] + v[1] * h[1] + v[2] * h[2], f = Math.atan2(b, a), s = Math.max(0, t - slack)
      if (r > r0 * 1.5) {
        // Hidden behind stone in every direction that leads here.
        let open = false; const wide = Math.ceil((slack / l.web.reach) * MAP * 0.5) + 1, step = Math.max(1, Math.floor(wide / 4)), q = Math.min(1, t / l.web.reach), cx = Math.floor((q * Math.cos(f) * 0.5 + 0.5) * MAP), cy = Math.floor((q * Math.sin(f) * 0.5 + 0.5) * MAP)
        for (let j = -wide; j <= wide && !open; j += step) for (let k = -wide; k <= wide && !open; k += step) { const u = cx + k, w = cy + j; if (u >= 0 && w >= 0 && u < MAP && w < MAP) { const d = maps[(i * MAP + w) * MAP + u]; if (d >= FAR || d > r - r0 - 0.5) open = true } }
        if (!open) continue
      }
      const dir = (w: number) => { const c = Math.cos(w), p = Math.sin(w), e = Math.cos(f) * p, o = Math.sin(f) * p; return [0, 1, 2].map(k => l.aim[k] * c + l.side[k] * e + h[k] * o) as [number, number, number] }
      const e = (Math.max(towards(l, dir(s)), towards(l, dir(t))) * strength[i]) / Math.max(1, r - r0) ** 2; if (e < 0.04) continue
      const at = MANY * (x + n[0] * (y + n[1] * z)); let k = MANY - 1; if (list[at + k] !== NONE && worth[at + k] >= e) continue
      while (k > 0 && (list[at + k - 1] === NONE || worth[at + k - 1] < e)) { list[at + k] = list[at + k - 1]; worth[at + k] = worth[at + k - 1]; k-- }
      list[at + k] = i; worth[at + k] = e
    }
  })
  return { min: [...min] as Near['min'], cell, n, list }
}
