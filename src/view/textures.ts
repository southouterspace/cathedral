import * as THREE from 'three/webgpu'
import type { Stone } from '../model/params'

/** Every surface is painted here in code, so nothing in the building is borrowed art. */
export type SurfaceId = 'ashlar' | 'dressed' | 'web' | 'paving' | 'lead' | 'brick' | 'oak'
export interface Surface { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture; relief: number }

const N = 1024
const hash = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Value noise that repeats every `f` cells, so tiles join without a seam. */
function noise(u: number, v: number, f: number, s: number, fy = f) {
  const x = u * f, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y)
  const a = x - x0, b = y - y0, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b)
  const X0 = ((x0 % f) + f) % f, X1 = (X0 + 1) % f, Y0 = ((y0 % fy) + fy) % fy, Y1 = (Y0 + 1) % fy
  const t = hash(X0, Y0, s) * (1 - p) + hash(X1, Y0, s) * p, w = hash(X0, Y1, s) * (1 - p) + hash(X1, Y1, s) * p
  return t * (1 - q) + w * q
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

interface Texel { h: number; r: number; g: number; b: number; rough: number }
type Paint = (u: number, v: number, o: Texel) => void

/** Masonry laid in courses: rows of blocks whose joints never line up. Returns distance to the joint in metres and a block id. */
function courses(tile: number, rows: number, cols: number, jitter: number, seed: number) {
  const joints = Array.from({ length: rows }, (_, r) => {
    const shift = (r % 2) * 0.5 + (hash(r, 1, seed) - 0.5) * jitter
    return Array.from({ length: cols }, (_, c) => (c + shift + (hash(r, c, seed + 7) - 0.5) * jitter) / cols)
  })
  return (u: number, v: number) => {
    const y = v * rows, r = Math.min(rows - 1, Math.floor(y)), fy = y - r
    const dy = (Math.min(fy, 1 - fy) / rows) * tile
    let left = -9, right = 9, id = 0
    const row = joints[r]
    for (let c = 0; c < cols; c++) for (let k = -1; k <= 1; k++) {
      const x = row[c] + k
      if (x <= u && x > left) { left = x; id = c }
      if (x > u && x < right) right = x
    }
    const dx = Math.min(u - left, right - u) * tile
    return { d: Math.min(dx, dy), id: r * 97 + id }
  }
}

function bake(tile: number, relief: number, paint: Paint): Surface {
  const H = new Float32Array(N * N), col = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4)
  const o: Texel = { h: 0, r: 0, g: 0, b: 0, rough: 0.9 }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    paint((x + 0.5) / N, (y + 0.5) / N, o)
    H[i] = o.h
    col[i * 4] = o.r * 255; col[i * 4 + 1] = o.g * 255; col[i * 4 + 2] = o.b * 255; col[i * 4 + 3] = 255
    rgh[i * 4] = 255; rgh[i * 4 + 1] = o.rough * 255; rgh[i * 4 + 3] = 255
  }
  const px = tile / N
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const l = H[y * N + ((x + N - 1) % N)], r = H[y * N + ((x + 1) % N)], d = H[((y + N - 1) % N) * N + x], t = H[((y + 1) % N) * N + x]
    const nx = (l - r) / (2 * px), ny = (d - t) / (2 * px), k = 1 / Math.hypot(nx, ny, 1)
    nor[i * 4] = (nx * k * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (ny * k * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (k * 0.5 + 0.5) * 255; nor[i * 4 + 3] = 255
  }
  const tex = (data: Uint8Array, srgb = false) => {
    const t = new THREE.DataTexture(data as unknown as Uint8Array<ArrayBuffer>, N, N, THREE.RGBAFormat)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true; t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    // UVs are in metres.
    t.repeat.set(1 / tile, 1 / tile)
    t.needsUpdate = true
    return t
  }
  return { map: tex(col, true), normalMap: tex(nor), roughnessMap: tex(rgh), relief }
}

const grain = (u: number, v: number, s: number) =>
  noise(u, v, 6, s) * 0.22 + noise(u, v, 24, s + 1) * 0.3 + noise(u, v, 90, s + 2) * 0.2 + noise(u, v, 256, s + 3) * 0.12

/** Cut stone. The map stays near white: the quarry's own colour comes from the material. */
function masonry(tile: number, rows: number, cols: number, joint: number, seed: number, wear: number, blockTone: number, jitter = 0.5): Surface {
  const at = courses(tile, rows, cols, jitter, seed)
  return bake(tile, 1, (u, v, o) => {
    const wob = (noise(u, v, 40, seed + 11) - 0.5) * joint * 1.6
    const { d, id } = at(u, v), g = grain(u, v, seed), pit = smooth(0.7, 0.86, noise(u, v, 150, seed + 5)) * smooth(0.45, 0.7, noise(u, v, 12, seed + 6))
    const face = smooth(joint * 0.5, joint * 1.9, d + wob)
    const tone = hash(id, 3, seed), warm = hash(id, 5, seed)
    // Diagonal tooling left by the mason's axe, a different direction on every block.
    const dir = tone > 0.5 ? 1 : -1, tool = Math.sin((u * dir + v) * tile * 420 + noise(u, v, 60, seed + 9) * 5) * 0.5 + 0.5
    o.h = face * (0.0035 + (tone - 0.5) * 0.002) + (g - 0.5) * wear + tool * 0.00035 * face - pit * 0.0015
    const c = 0.8 + (tone - 0.5) * blockTone + (g - 0.5) * 0.2 - pit * 0.12
    const m = face, k = c * (0.82 + 0.18 * m)
    o.r = Math.min(1, k * (1.02 + (warm - 0.5) * 0.03)); o.g = Math.min(1, k); o.b = Math.min(1, k * (0.965 - (warm - 0.5) * 0.045))
    o.rough = 0.82 + g * 0.16
  })
}

const make: Record<SurfaceId, () => Surface> = {
  ashlar: () => masonry(3.2, 9, 5, 0.006, 11, 0.004, 0.08),
  dressed: () => masonry(3.2, 5, 2, 0.003, 23, 0.0022, 0.05, 0.3),
  web: () => masonry(2.4, 12, 6, 0.005, 37, 0.003, 0.08),
  brick: () => {
    const at = courses(1.6, 20, 6, 0.08, 51)
    return bake(1.6, 1, (u, v, o) => {
      const { d, id } = at(u, v), g = grain(u, v, 51), f = smooth(0.004, 0.009, d), t = hash(id, 2, 51)
      o.h = f * 0.005 + (g - 0.5) * 0.003
      const c = 0.72 + (t - 0.5) * 0.4 + (g - 0.5) * 0.3
      o.r = Math.min(1, f * c + (1 - f) * 0.95); o.g = Math.min(1, f * c * 0.97 + (1 - f) * 1); o.b = Math.min(1, f * c * 0.95 + (1 - f) * 1); o.rough = 0.92
    })
  },
  paving: () => bake(3.6, 1, (u, v, o) => {
    // Slabs laid square with a darker lozenge at every other crossing, polished by feet.
    const n = 6, x = u * n, y = v * n, cx = Math.floor(x), cy = Math.floor(y), fx = x - cx, fy = y - cy
    const g = grain(u, v, 71), t = hash(cx, cy, 71)
    const e = (Math.min(fx, 1 - fx, fy, 1 - fy) / n) * 3.6
    const qx = Math.abs(((x + 1) % 2) - 1), qy = Math.abs(((y + 1) % 2) - 1), loz = 0.3 - (qx + qy), dark = loz > 0 ? 1 : 0
    const j = Math.min(dark ? 9 : e, (Math.abs(loz) / n) * 2.5), f = smooth(0.0015, 0.005, j)
    o.h = f * 0.0016 + (g - 0.5) * 0.0045 + (t - 0.5) * 0.0008
    const c = (dark ? 0.34 : 0.78 + (t - 0.5) * 0.18) + (g - 0.5) * 0.18
    const k = c * (0.6 + 0.4 * f)
    o.r = k; o.g = k * 0.985; o.b = k * 0.94; o.rough = 0.34 + g * 0.4 + (1 - f) * 0.3
  }),
  lead: () => bake(2.4, 1, (u, v, o) => {
    const x = (u * 4) % 1, seam = Math.exp(-(((x - 0.5) / 0.05) ** 2)), lap = smooth(0.985, 1, (v * 2) % 1), g = grain(u, v, 83)
    o.h = seam * 0.03 + lap * 0.006 + (g - 0.5) * 0.006
    const c = 0.56 + (g - 0.5) * 0.3 + noise(u, v, 8, 90, 2) * 0.12
    o.r = c * 0.95; o.g = c; o.b = c * 1.05; o.rough = 0.5 + g * 0.3
  }),
  oak: () => bake(2, 1, (u, v, o) => {
    const p = Math.floor(u * 6), f = (u * 6) % 1, t = hash(p, 1, 97)
    const ring = Math.sin((u * 60 + noise(u, v, 6, 98, 3) * 9 + t * 20) * 2) * 0.5 + 0.5, g = noise(u, v, 200, 99, 8)
    const gap = smooth(0.0, 0.03, Math.min(f, 1 - f))
    o.h = gap * 0.006 + ring * 0.0008 + g * 0.0012
    const c = (0.62 + t * 0.2 + ring * 0.12 + (g - 0.5) * 0.2) * (0.35 + 0.65 * gap)
    o.r = c; o.g = c * 0.96; o.b = c * 0.9; o.rough = 0.75
  }),
}

const cache = new Map<SurfaceId, Surface>()
export function surface(id: SurfaceId) {
  let s = cache.get(id)
  if (!s) cache.set(id, (s = make[id]()))
  return s
}
export const surfaceFor = (stone: Stone | 'tufa', finish: string): SurfaceId =>
  finish === 'paving' ? 'paving' : finish === 'lead' ? 'lead' : stone === 'oak' ? 'oak' : stone === 'brick' && finish !== 'dressed' ? 'brick' : finish === 'wall' ? 'ashlar' : finish === 'web' ? 'web' : 'dressed'
