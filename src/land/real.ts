/**
 * Ground measured at a real place. It is kept as three grids about the crossing, each coarser and wider than the last,
 * already turned to lie as the church lies, so that a saved design needs no map to open.
 */
export interface Real {
  name: string
  /** Where the crossing stands. Left out for a file that does not say where on earth it lies. */
  lat?: number; lon?: number
  /** Which way the altar points, in degrees from north through east. */
  turn: number
  /** Height of the crossing above the sea, m. */
  base: number
  /** Who measured it, in the words they ask for. */
  credit: string
  /** Distance between the heights that were measured, m. */
  grain: number
  heights: string
  /** The finer survey did not answer when this was taken. */
  missed?: boolean
}
export const LEVELS = [{ n: 201, cell: 2, step: 0.01 }, { n: 129, cell: 10, step: 0.05 }, { n: 129, cell: 60, step: 0.2 }] as const
export const REACH = LEVELS.map(l => ((l.n - 1) * l.cell) / 2), WIDE = REACH[2]

const rad = Math.PI / 180
/** From the church's own directions to metres east and north. An altar at 90° lies due east. */
export const abroad = (x: number, z: number, turn: number): [number, number] => { const s = Math.sin(turn * rad), c = Math.cos(turn * rad); return [x * c - z * s, -x * s - z * c] }

/** Each height is told from its neighbours, which leaves little to write where the ground is smooth. */
export function packHeights(g: Float32Array[]): string {
  const out: number[] = []
  LEVELS.forEach(({ n, step }, k) => {
    const q = new Int32Array(n * n); for (let i = 0; i < q.length; i++) q[i] = Math.round(g[k][i] / step)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = q[j * n + i] - guess(q, n, i, j); v = v < 0 ? -v * 2 - 1 : v * 2; while (v > 127) { out.push((v & 127) | 128); v >>>= 7 } out.push(v) }
  })
  let s = ''; for (let i = 0; i < out.length; i += 4096) s += String.fromCharCode(...out.slice(i, i + 4096)); return btoa(s)
}
const guess = (q: Int32Array, n: number, i: number, j: number) => { const k = j * n + i; return i && j ? q[k - 1] + q[k - n] - q[k - n - 1] : i ? q[k - 1] : j ? q[k - n] : 0 }

const kept = new Map<string, Float32Array[] | null>()
/** Null where the word is not one that `packHeights` wrote. */
export function unpackHeights(word: string): Float32Array[] | null {
  const had = kept.get(word); if (had !== undefined) return had
  const g = read(word); kept.set(word, g); if (kept.size > 6) kept.delete(kept.keys().next().value!)
  return g
}
function read(word: string): Float32Array[] | null {
  let s: string; try { s = atob(word) } catch { return null }
  let at = 0; const all: Float32Array[] = []
  for (const { n, step } of LEVELS) {
    const q = new Int32Array(n * n), h = new Float32Array(n * n)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let v = 0, k = 0, b = 128; while (b & 128) { if (at >= s.length || k > 21) return null; b = s.charCodeAt(at++); v |= (b & 127) << k; k += 7 }
      const o = j * n + i; q[o] = guess(q, n, i, j) + (v & 1 ? -((v + 1) >> 1) : v >> 1); h[o] = q[o] * step; if (Math.abs(h[o]) > 9000) return null
    }
    all.push(h)
  }
  return at === s.length ? all : null
}

const ease = (t: number) => { const q = Math.min(1, Math.max(0, t)); return q * q * (3 - 2 * q) }
export const cubic = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
function at(g: Float32Array, n: number, a: number, b: number) {
  const i = Math.min(n - 3, Math.max(1, Math.floor(a))), j = Math.min(n - 3, Math.max(1, Math.floor(b))), u = Math.min(2, Math.max(-1, a - i)), v = Math.min(2, Math.max(-1, b - j)), row = (k: number) => { const o = (j + k) * n + i; return cubic(g[o - 1], g[o], g[o + 1], g[o + 2], u) }
  return cubic(row(-1), row(0), row(1), row(2), v)
}
/** Height at a spot against the crossing. Where a fine grid ends it runs over into the next. */
export function heightOf(g: Float32Array[], x: number, z: number): number {
  const d = Math.max(Math.abs(x), Math.abs(z)), on = (k: number) => at(g[k], LEVELS[k].n, x / LEVELS[k].cell + (LEVELS[k].n - 1) / 2, z / LEVELS[k].cell + (LEVELS[k].n - 1) / 2)
  if (d > WIDE) { const f = WIDE / d; return heightOf(g, x * f, z * f) }
  const k = d < REACH[0] - 2 * LEVELS[0].cell ? 0 : d < REACH[1] - 2 * LEVELS[1].cell ? 1 : 2; if (k === 2) return on(2)
  const edge = REACH[k] - 2 * LEVELS[k].cell, w = ease((edge - d) / (edge * 0.2)); return w >= 1 ? on(k) : on(k) * w + on(k + 1) * (1 - w)
}

const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : ''), num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : undefined)
export function readReal(x: unknown): Real | undefined {
  if (!x || typeof x !== 'object') return
  const r = x as Record<string, unknown>; if (typeof r.heights !== 'string' || r.heights.length > 900000 || !unpackHeights(r.heights)) return
  const lat = num(r.lat, -85, 85), lon = num(r.lon, -180, 180)
  return { name: text(r.name, 120) || 'A real place', ...(lat !== undefined && lon !== undefined ? { lat, lon } : {}), turn: num(r.turn, 0, 360) ?? 90, base: num(r.base, -500, 9000) ?? 0, credit: text(r.credit, 600), grain: num(r.grain, 0.1, 1000) ?? 30, ...(r.missed === true ? { missed: true } : {}), heights: r.heights }
}
