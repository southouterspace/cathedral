import { type Quarry } from './quarries'

/** Smooth noise that repeats every 8 units, in a small volume: far cheaper to read than to work out at every point. */
export const NOISE = 64
let volume: Uint8Array<ArrayBuffer> | null = null
export function noiseData() {
  if (volume) return volume
  const N = NOISE, P = 8, data = new Uint8Array(N * N * N)
  const G = Float32Array.from({ length: P * P * P * 3 }, (_, i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 })
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a: number, b: number, t: number) => a + (b - a) * t
  const dot = (ix: number, iy: number, iz: number, x: number, y: number, z: number) => { const k = (((iz % P) * P + (iy % P)) * P + (ix % P)) * 3; return (G[k] * x + G[k + 1] * y + G[k + 2] * z) / (Math.hypot(G[k], G[k + 1], G[k + 2]) || 1) }
  for (let k = 0, i = 0; k < N; k++) for (let j = 0; j < N; j++) for (let l = 0; l < N; l++, i++) {
    const x = (l * P) / N, y = (j * P) / N, z = (k * P) / N, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = fade(a), v = fade(b), w = fade(c)
    const n = mix(mix(mix(dot(X, Y, Z, a, b, c), dot(X + 1, Y, Z, a - 1, b, c), u), mix(dot(X, Y + 1, Z, a, b - 1, c), dot(X + 1, Y + 1, Z, a - 1, b - 1, c), u), v),
      mix(mix(dot(X, Y, Z + 1, a, b, c - 1), dot(X + 1, Y, Z + 1, a - 1, b, c - 1), u), mix(dot(X, Y + 1, Z + 1, a, b - 1, c - 1), dot(X + 1, Y + 1, Z + 1, a - 1, b - 1, c - 1), u), v), w)
    data[i] = Math.max(0, Math.min(255, (n * 1.2 * 0.5 + 0.5) * 255))
  }
  return (volume = data)
}
/** From about -1 to 1, as the shader reads it. */
export function noiseAt(x: number, y: number, z: number) {
  const d = noiseData(), N = NOISE, M = N - 1, X = x * 8 - 0.5, Y = y * 8 - 0.5, Z = z * 8 - 0.5, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), a = X - i, b = Y - j, c = Z - k
  const x0 = i & M, x1 = (i + 1) & M, y0 = (j & M) * N, y1 = ((j + 1) & M) * N, z0 = (k & M) * N * N, z1 = ((k + 1) & M) * N * N
  const low = (d[z0 + y0 + x0] * (1 - a) + d[z0 + y0 + x1] * a) * (1 - b) + (d[z0 + y1 + x0] * (1 - a) + d[z0 + y1 + x1] * a) * b, high = (d[z1 + y0 + x0] * (1 - a) + d[z1 + y0 + x1] * a) * (1 - b) + (d[z1 + y1 + x0] * (1 - a) + d[z1 + y1 + x1] * a) * b
  return ((low * (1 - c) + high * c) / 255) * 2 - 1
}
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** A screen's colour as an amount of light. */
export const linear = (hex: string): [number, number, number] => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }) as [number, number, number]

/** How far one stone lies from the next in the quarry, so that no vein runs on across a joint. */
export const APART = [37.3, 21.7, 53.9] as const
/** The noise is read on the slant, so that neither its grid nor its repeats ever line up with a wall. */
export const SLANT = [[0.36, 0.48, -0.8], [-0.8, 0.6, 0], [0.48, 0.64, 0.6]] as const
const slant = (x: number, y: number, z: number) => noiseAt(SLANT[0][0] * x + SLANT[0][1] * y + SLANT[0][2] * z, SLANT[1][0] * x + SLANT[1][1] * y + SLANT[1][2] * z, SLANT[2][0] * x + SLANT[2][1] * y + SLANT[2][2] * z)
const grains = (x: number, y: number, z: number, size: number) => slant(z * size, x * size, y * size) + 0.6 * slant(x * size * 1.73, y * size * 1.73, z * size * 1.73)
/** Share of the stone its crystals cover, for when they are too far off to be told apart. */
const covers = (rare: number) => { let s = 0; for (let i = 0; i < 2000; i++) s += step(rare, rare + 0.16, grains(i * 0.737, i * 0.411, i * 0.193, 1)); return s / 2000 }

/** Six rows of four numbers for the shader: three colours with their strengths, then sizes, and last its own colour. */
export const ROWS = 6
export function rowsOf(q: Quarry, polished: boolean): number[] {
  const at = (p: Quarry['cloud']) => (p ? [...linear(p[0]), p[1]] : [0, 0, 0, 0]), dim = polished && q.shine ? shade(q) : 1
  const c = at(q.cloud), v = at(q.vein), s = at(q.speck); for (let i = 0; i < 3; i++) { c[i] *= dim; v[i] *= Math.sqrt(dim); s[i] *= Math.sqrt(dim) }
  return [...c, ...v, ...s, q.cloud?.[2] ?? 1, q.cloud?.[3] ?? 1, q.vein?.[2] ?? 1, q.vein?.[3] ?? 0.05, q.speck?.[2] ?? 1, q.speck?.[3] ?? 1, q.pores ?? 0, liftOf(q, polished), q.speck ? covers(q.speck[3]) : 0, ...linear(polished && q.shine ? q.shine : q.tone)]
}
/** The painted face of a wall takes away about a third of the light. A pale stone can spare it, and a dark one would turn black. */
export function liftOf(q: Quarry, polished: boolean) { const [r, g, b] = linear(polished && q.shine ? q.shine : q.tone); return 1 + 0.75 * (1 - step(0, 0.5, 0.3 * r + 0.59 * g + 0.11 * b)) }
/** How much darker a stone is when polished. */
const shade = (q: Quarry) => { const a = linear(q.tone), b = linear(q.shine!); return Math.min(1, (b[0] + b[1] + b[2]) / (a[0] + a[1] + a[2])) }

/** The colour of a stone at a point of its block, in light and not in screen colours. The shader in view/materials.ts works the same sum. */
export function grainOf(q: Quarry, polished = false) {
  const r = rowsOf(q, polished), base = r.slice(21), out: [number, number, number] = [0, 0, 0]
  return (x0: number, y0: number, z0: number, block = 0, fine = true) => {
    const x = x0 + block * APART[0], y = y0 + block * APART[1], z = z0 + block * APART[2], warp = slant(x * 0.9, y * 0.9, z * 0.9)
    const cloud = step(-0.3, 0.3, slant(x * r[12] + warp * 0.6, y * r[12] * r[13] + warp * 0.6, z * r[12] + warp * 0.6)) * r[3]
    const t = r[14], vein = r[7] ? (1 - step(0, r[15], Math.abs(slant(x * t + warp * 1.9, y * t + warp * 1.9, z * t + warp * 1.9)))) * step(-0.25, 0.35, slant(z * t * 0.37 + 5, x * t * 0.37 + 5, y * t * 0.37 + 5)) * r[7] : 0
    const speck = r[11] ? (fine ? step(r[17], r[17] + 0.16, grains(x, y, z, r[16])) : r[20]) * r[11] : 0
    const pore = r[18] ? step(0.34, 0.5, slant(x * 26, y * 78, z * 26)) * r[18] : 0
    for (let i = 0; i < 3; i++) { let c = base[i] + (r[i] - base[i]) * cloud; c += (r[4 + i] - c) * vein; c += (r[8 + i] - c) * speck; out[i] = c * (1 - 0.6 * pore) }
    return out
  }
}

/** The colour of a stone seen from so far off that its grain is lost. */
export function meanOf(q: Quarry, polished = false): [number, number, number] {
  const at = grainOf(q, polished), sum = [0, 0, 0], n = 400
  for (let i = 0; i < n; i++) at(i * 0.377, i * 0.211, i * 0.149, 0, false).forEach((c, k) => { sum[k] += c / n })
  return sum as [number, number, number]
}
