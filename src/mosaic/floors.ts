import { disc, mod, poly, type Ctx, type P2 } from './draw'
import { seeded } from './lay'

/** A floor of cut stone that repeats: colour with roughness in A, and slope. */
export interface Slabs { w: number; h: number; width: number; height: number; colour: Uint8Array<ArrayBuffer>; normal: Uint8Array<ArrayBuffer> }
export type FloorId = 'quincunx' | 'roundels' | 'hexagons'

const STONES = ['white', 'porphyry', 'serpentine', 'giallo', 'grey', 'black'] as const
type Stone = (typeof STONES)[number]
const TONE: Record<Stone, [number, number, number]> = { white: [222, 214, 198], porphyry: [101, 42, 46], serpentine: [58, 92, 68], giallo: [201, 151, 74], grey: [142, 146, 150], black: [42, 42, 46] }

/**
 * Cosmati work: roundels of porphyry and serpentine, cut from old columns, set in looping bands of white marble, with the
 * fields between filled with small triangles, squares and hexagons.
 */
export function cutFloor(id: FloorId, scale: number, px = 2048): Slabs {
  const width = { quincunx: 3.4, roundels: 2, hexagons: 1.2 }[id] * scale, u = { quincunx: 3.4, roundels: 2, hexagons: 1.2 }[id]
  if (id === 'hexagons') px = 1024
  const make = () => { const g = new OffscreenCanvas(px, px).getContext('2d', { willReadFrequently: true })!; g.scale(px / u, px / u); return g }
  // c: which stone. n: how each piece leans, and how light it is.
  const c = make(), n = make(), rnd = seeded(41), joint = 0.0028
  const lay = (p: Path2D, s: Stone, j = joint) => {
    c.fillStyle = `rgb(${STONES.indexOf(s) * 40 + 20},0,0)`; c.fill(p); n.fillStyle = `rgb(${rnd() * 255 | 0},${rnd() * 255 | 0},${rnd() * 255 | 0})`; n.fill(p)
    if (j) { c.strokeStyle = 'rgb(255,0,0)'; c.lineWidth = j * 1.6; c.stroke(p) }
  }
  const pick = (a: readonly Stone[]) => a[Math.floor(rnd() * a.length) % a.length]
  const inside = (p: Path2D, f: () => void) => { for (const g of [c, n]) { g.save(); g.clip(p, 'evenodd') } f(); for (const g of [c, n]) g.restore() }
  const box = (x0: number, y0: number, x1: number, y1: number) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])

  /** Small-piece patterns; k chooses one. `a` is the module. */
  const field = (k: number, x0: number, y0: number, x1: number, y1: number, a: number) => {
    lay(box(x0, y0, x1, y1), 'white', 0)
    const nx = Math.ceil((x1 - x0) / a), ny = Math.ceil((y1 - y0) / a), dark: Stone[] = k % 2 ? ['serpentine', 'porphyry'] : ['porphyry', 'serpentine']
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * a, y = y0 + j * a, m: P2 = [x + a / 2, y + a / 2], A: P2 = [x, y], B: P2 = [x + a, y], C: P2 = [x + a, y + a], D: P2 = [x, y + a]
      if (k % 4 === 0) { // squares on their points, with triangles in the corners
        const q: P2[] = [[m[0], y], [x + a, m[1]], [m[0], y + a], [x, m[1]]]; lay(poly(q), dark[mod(i + j, 2)])
        for (const [p, r, s] of [[A, q[0], q[3]], [B, q[1], q[0]], [C, q[2], q[1]], [D, q[3], q[2]]]) lay(poly([p, r, s]), rnd() > 0.3 ? 'white' : 'giallo')
      } else if (k % 4 === 1) { // four triangles to a square
        lay(poly([A, B, m]), dark[0]); lay(poly([C, D, m]), dark[0]); lay(poly([B, C, m]), 'white'); lay(poly([D, A, m]), rnd() > 0.5 ? 'giallo' : 'white')
      } else if (k % 4 === 2) { // triangles cut from triangles, as at Anagni
        const sier = (p: P2, q: P2, r: P2, d: number, s: Stone) => { lay(poly([p, q, r]), s); if (d) { const e = (g: P2, h: P2): P2 => [(g[0] + h[0]) / 2, (g[1] + h[1]) / 2]; const pq = e(p, q), qr = e(q, r), rp = e(r, p); lay(poly([pq, qr, rp]), 'white'); sier(p, pq, rp, d - 1, s); sier(pq, q, qr, d - 1, s); sier(rp, qr, r, d - 1, s) } }
        sier(D, C, [m[0], y], 2, dark[mod(i, 2)]); lay(poly([A, [m[0], y], D]), mod(i, 2) ? 'giallo' : 'serpentine'); lay(poly([[m[0], y], B, C]), mod(i, 2) ? 'giallo' : 'serpentine')
      } else { // chequer of small squares within squares
        lay(box(x, y, x + a, y + a), mod(i + j, 2) ? 'white' : dark[0]); const e = a * 0.24; lay(poly([[m[0], y + e], [x + a - e, m[1]], [m[0], y + a - e], [x + e, m[1]]]), mod(i + j, 2) ? dark[1] : 'giallo')
      }
    }
  }
  const ringOf = (x: number, y: number, r0: number, r1: number, s: Stone, m = 0) => {
    lay(disc(x, y, r1), s); if (m) for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2, b = ((i + 1) / m) * Math.PI * 2, h = (a + b) / 2, P = (t: number, r: number): P2 => [x + Math.cos(t) * r, y + Math.sin(t) * r]; lay(poly([P(a, r0), P(b, r0), P(h, r1 * 0.985)]), i % 2 ? 'serpentine' : 'porphyry', joint * 0.7) }
  }
  /** A roundel: a slice of a column, in rings of small triangles and marble. */
  const roundel = (x: number, y: number, r: number, s: Stone) => { ringOf(x, y, 0, r, 'white'); ringOf(x, y, r * 0.8, r * 0.95, 'white', Math.max(12, Math.round(r * 88 / 2) * 2)); ringOf(x, y, 0, r * 0.79, 'white'); lay(disc(x, y, r * 0.71), s) }
  /** One white band looping round roundels: each ring is cut where the next passes over. */
  const strap = (path: Path2D, w: number) => { for (const [g, col] of [[c, 'rgb(255,0,0)'], [c, 'rgb(20,0,0)']] as const) { g.strokeStyle = col; g.lineWidth = col.includes('255') ? w + joint * 2 : w; g.stroke(path) } n.strokeStyle = `rgb(${rnd() * 255 | 0},128,180)`; n.lineWidth = w; n.stroke(path) }

  if (id === 'hexagons') {
    const a = u / 8, h = (a * Math.sqrt(3)) / 2, rows = Math.round(u / (h * 2)) * 2, hh = u / rows
    lay(box(0, 0, u, u), 'white', 0)
    for (let j = -1; j <= rows; j++) for (let i = -1; i <= 9; i++) {
      const x = (i + mod(j, 2) / 2) * a, y = j * hh, T = (p: P2[], s: Stone) => lay(poly(p), s)
      const m = mod(j, 2), k = mod(i + m, 2)
      T([[x, y], [x + a, y], [x + a / 2, y + hh]], k ? 'porphyry' : 'serpentine'); T([[x + a, y], [x + a / 2, y + hh], [x + a * 1.5, y + hh]], mod(i + j, 5) ? 'white' : 'giallo')
    }
  } else if (id === 'roundels') {
    // A nave runner: great and small roundels bound by one plaited band.
    field(0, 0, 0, u, u, u / 28)
    for (const x of [0, u]) lay(box(x - 0.1, 0, x + 0.1, u), 'white')
    for (const y of [0, 1, 2]) roundel(u / 2, (y * u) / 2, 0.36, y === 1 ? 'porphyry' : 'serpentine')
    const wave = (s: number) => { const p = new Path2D(), k = u / 2; for (let i = -1; i < 3; i++) { const y = i * k, q = i % 2 ? -s : s; p.moveTo(u / 2, y + k / 2); p.bezierCurveTo(u / 2 + q * 0.62, y + k * 0.72, u / 2 + q * 0.62, y + k * 1.28, u / 2, y + k * 1.5) } return p }
    strap(wave(1), 0.1); strap(wave(-1), 0.1)
    for (const x of [0.24, u - 0.24]) for (let i = 0; i < 4; i++) roundel(x, (i + 0.5) * u / 4, 0.11, i % 2 ? 'giallo' : 'serpentine')
  } else {
    // Five roundels in a square: a great one with four about it, all bound by one band.
    const b = 0.13, m = u / 2, q = u - b, R = 0.62, r = 0.4, d = 0.68
    lay(box(0, 0, u, u), 'white', 0)
    const quarter = (k: number, x0: number, y0: number, x1: number, y1: number) => inside(box(x0, y0, x1, y1), () => field(k, x0, y0, x1, y1, (x1 - x0) / 14))
    quarter(1, b, b, m, m); quarter(2, m, b, q, m); quarter(2, b, m, m, q); quarter(1, m, m, q, q)
    for (const [k, x, y, w, h] of [[3, m - R * 0.62, b, R * 1.24, m - R], [3, m - R * 0.62, m + R, R * 1.24, m - R]] as const) inside(box(x, y, x + w, y + h - b), () => field(k, x, y, x + w, y + h, w / 9))
    for (const [k, x, y, w, h] of [[0, b, m - R * 0.62, m - R - b, R * 1.24], [0, m + R, m - R * 0.62, m - R - b, R * 1.24]] as const) inside(box(x, y, x + w, y + h), () => field(k, x, y, x + w, y + h, h / 9))
    const four = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]): P2 => [m + x * d, m + y * d])
    roundel(m, m, R - 0.05, 'porphyry'); four.forEach((p, i) => roundel(p[0], p[1], r - 0.05, i % 2 ? 'porphyry' : 'serpentine'))
    const ring = (x: number, y: number, rr: number, a0: number, a1: number) => { const p = new Path2D(); p.arc(x, y, rr, a0, a1); return p }
    strap(ring(m, m, R, 0, 6.2832), 0.1)
    // The five rings are one plaited band: each small one goes under the great one, then over it.
    four.forEach(p => { const a = Math.atan2(m - p[1], m - p[0]); strap(ring(p[0], p[1], r, 0, 6.2832), 0.1); strap(ring(m, m, R, a + Math.PI + 0.03, a + Math.PI + 0.4), 0.1) })
    for (let i = 0; i < 4; i++) { const e = [[0, 0, u, b], [0, q, u, u], [0, 0, b, u], [q, 0, u, u]][i]; lay(box(e[0], e[1], e[2], e[3]), 'white') }
  }
  // ---- Into stone -----------------------------------------------------------------------------------
  const A = c.getImageData(0, 0, px, px).data, B = n.getImageData(0, 0, px, px).data, colour = new Uint8Array(px * px * 4), normal = new Uint8Array(px * px * 4)
  const lattice = Array.from({ length: 4 }, () => Float32Array.from({ length: 128 * 128 }, rnd))
  /** Smooth noise that repeats with the tile. */
  const noise = (x: number, y: number, f: number, l: number) => { const X = (x / px) * f, Y = (y / px) * f, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), g = (s: number, t: number) => lattice[l][(mod(t, f) & 127) * 128 + (mod(s, f) & 127)]; return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q }
  for (let y = 0, i = 0; y < px; y++) for (let x = 0; x < px; x++, i += 4) {
    const k = A[i], grout = k > 232, s = STONES[Math.min(5, Math.max(0, Math.round((k - 20) / 40)))]
    const cloud = noise(x, y, 16, 0), mid = noise(x, y, 64, 1), fine = noise(x, y, 128, 2), light = 0.86 + (B[i + 2] / 255) * 0.26, speck = rnd()
    let [r, g, b] = TONE[s], rough = 0.24
    if (grout) { r = 126; g = 116; b = 100; rough = 0.85 }
    else {
      let v = light * (0.92 + cloud * 0.16)
      if (s === 'porphyry') { if (speck > 0.955) { r = 172; g = 118; b = 112 } v *= 0.9 + fine * 0.2 }
      else if (s === 'serpentine') { if (mid * fine > 0.5 || speck > 0.97) { r = 122; g = 152; b = 112 } }
      else if (s === 'white' || s === 'grey') { const vein = 1 - Math.min(1, Math.abs(noise(x + mid * 60, y + cloud * 160, 8, 3) - 0.5) * 14); v *= 1 - vein * 0.12; b *= 1 - cloud * 0.05 }
      else v *= 0.88 + mid * 0.24
      r *= v; g *= v; b *= v; rough += (1 - cloud) * 0.16 + (s === 'white' ? 0.08 : 0)
    }
    colour[i] = Math.min(255, r); colour[i + 1] = Math.min(255, g); colour[i + 2] = Math.min(255, b); colour[i + 3] = rough * 255
    // Seven centuries of feet: no two pieces lie quite level.
    normal[i] = 128 + (grout ? 0 : (B[i] - 128) * 0.028); normal[i + 1] = 128 + (grout ? 0 : (B[i + 1] - 128) * 0.028); normal[i + 2] = 254; normal[i + 3] = 255
  }
  return { w: px, h: px, width, height: width, colour, normal }
}
export type { Ctx }
