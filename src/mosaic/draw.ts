import type { Cartoon } from './lay'

export type P2 = [number, number]
export type Ctx = OffscreenCanvasRenderingContext2D
/** Colours of the glassmakers: read from photographs of Ravenna, Rome and Sicily, and lightened for the dark they were shot in. */
export const INK = {
  gold: '#e6bd6c', night: '#1c3272', blue: '#2a56a4', sky: '#6f9fc4', green: '#2c7350', leaf: '#5b9a5a', pale: '#a9c79a', red: '#a52c22', rose: '#cf8a72', white: '#ece6d6', grey: '#a5a79f', brown: '#5a3524', black: '#17171c', purple: '#5c2f50', ochre: '#c58b3a',
}

/** Two canvases drawn as one: the colours, and where the gold leaf goes. Lengths are metres, y down. */
export class Brush {
  c: Ctx; private m: Ctx
  readonly px: number; readonly py: number
  constructor(readonly w: number, readonly h: number, perMetre: number) {
    this.px = Math.max(8, Math.round(w * perMetre)); this.py = Math.max(8, Math.round(h * perMetre))
    const make = () => { const g = new OffscreenCanvas(this.px, this.py).getContext('2d', { willReadFrequently: true })!; g.scale(this.px / w, this.py / h); g.lineJoin = 'round'; return g }
    this.c = make(); this.m = make()
  }
  fill(p: Path2D, colour: string) { this.each((g, on) => { g.fillStyle = on(colour); g.fill(p, 'evenodd') }) }
  line(p: Path2D, colour: string, width: number, cap: CanvasLineCap = 'butt') { this.each((g, on) => { g.strokeStyle = on(colour); g.lineWidth = width; g.lineCap = cap; g.stroke(p) }) }
  all(colour: string) { const p = new Path2D(); p.rect(0, 0, this.w, this.h); this.fill(p, colour) }
  within(p: Path2D | null, f: () => void) { this.each(g => { g.save(); if (p) g.clip(p, 'evenodd') }); f(); this.each(g => g.restore()) }
  /** Keeps to this shape until the enclosing `at` or `within` ends. */
  keep(p: Path2D) { this.each(g => g.clip(p, 'evenodd')) }
  at(x: number, y: number, turn: number, scale: number, f: () => void, tall = scale) { this.each(g => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(scale, tall) }); f(); this.each(g => g.restore()) }
  /** A picture made ready by tools/cartoon.py: its colours in the upper half, its gold in the lower. */
  picture(im: ImageBitmap, x: number, y: number, w: number, h: number) {
    const H = im.height / 2; this.each(g => { g.imageSmoothingQuality = 'high' })
    this.c.drawImage(im, 0, 0, im.width, H, x, y, w, h); this.m.drawImage(im, 0, H, im.width, H, x, y, w, h)
  }
  /** Another brush's whole picture, set down with its middle at x, y and half its width r. */
  stamp(from: Brush, x: number, y: number, r: number) { for (const [g, o] of [[this.c, from.c], [this.m, from.m]]) g.drawImage(o.canvas, x - r, y - r, r * 2, r * 2) }
  private each(f: (g: Ctx, colour: (c: string) => string) => void) { f(this.c, c => c); f(this.m, c => (c === INK.gold ? '#fff' : '#000')) }
  done(inside?: Path2D): Cartoon {
    const a = this.c.getImageData(0, 0, this.px, this.py).data, b = this.m.getImageData(0, 0, this.px, this.py).data
    for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i]
    if (!inside) return { w: this.px, h: this.py, rgba: a }
    const g = new OffscreenCanvas(this.px, this.py).getContext('2d')!; g.scale(this.px / this.w, this.py / this.h); g.fill(inside, 'evenodd')
    const d = g.getImageData(0, 0, this.px, this.py).data, mask = new Uint8Array(this.px * this.py); for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 127 ? 1 : 0
    return { w: this.px, h: this.py, rgba: a, inside: mask }
  }
}

export const poly = (pts: P2[], p = new Path2D()) => { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p }
export const disc = (x: number, y: number, r: number, ry = r, turn = 0) => { const p = new Path2D(); p.ellipse(x, y, r, ry, turn, 0, Math.PI * 2); return p }
export const star = (x: number, y: number, r: number, n = 8, inner = 0.38, turn = 0) => poly(Array.from({ length: n * 2 }, (_, i): P2 => { const a = turn + (i / n) * Math.PI - Math.PI / 2, q = i % 2 ? r * inner : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q] }))
const petal = (r0: number, r1: number, w: number) => { const p = new Path2D(); p.moveTo(0, -r0); p.quadraticCurveTo(w, -(r0 + r1) / 2, 0, -r1); p.quadraticCurveTo(-w, -(r0 + r1) / 2, 0, -r0); return p }
export const mod = (a: number, n: number) => ((a % n) + n) % n

/** Points at even steps round a closed outline, with the direction of travel. The path is kept clear of the edge by `inset`. */
export function round(outline: P2[], step: number, inset: number, f: (x: number, y: number, turn: number, i: number, step: number) => void) {
  let area = 0; for (let i = 0; i < outline.length; i++) { const [a, b] = outline[i], [c, d] = outline[(i + 1) % outline.length]; area += a * d - c * b }
  const inward = area > 0 ? 1 : -1, pts = outline.filter((p, i) => { const q = outline[(i + 1) % outline.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3 })
  // Every side is measured by itself, so that a jewel sits in each corner.
  let i = 0
  const n = pts.length, dir = pts.map((p, k) => { const q = pts[(k + 1) % n]; return Math.atan2(q[1] - p[1], q[0] - p[0]) })
  const corner = (k: number) => { let d = Math.abs(dir[k] - dir[(k + n - 1) % n]); if (d > Math.PI) d = 2 * Math.PI - d; return d > 0.6 }
  const starts = pts.map((_, k) => k).filter(corner); if (!starts.length) starts.push(0)
  starts.forEach((s, q) => {
    const e = starts[(q + 1) % starts.length], run: P2[] = []; let k = s
    do { run.push(pts[k]); k = (k + 1) % n } while (k !== e); run.push(pts[e])
    const len = run.slice(1).map((p, j) => Math.hypot(p[0] - run[j][0], p[1] - run[j][1])), total = len.reduce((a, b) => a + b, 0) - inset * 2
    const m = Math.max(1, Math.round(total / step)), st = total / m
    for (let j = 0; j < m; j++) {
      let d = inset + (j + 0.5) * st, g = 0; while (g < len.length - 1 && d > len[g]) d -= len[g++]
      const [x0, y0] = run[g], [x1, y1] = run[g + 1], t = Math.atan2(y1 - y0, x1 - x0), l = d / len[g]
      f(x0 + (x1 - x0) * l - Math.sin(t) * inset * inward, y0 + (y1 - y0) * l + Math.cos(t) * inset * inward, t, i++, st)
    }
  })
}

export const BORDERS = { none: 'None', lines: 'Red and white fillets', gems: 'Jewelled band', plait: 'Plait' } as const
export type BorderId = keyof typeof BORDERS

/** A border round an outline, `w` metres wide. */
export function border(b: Brush, outline: P2[], kind: BorderId, w: number) {
  if (kind === 'none') return
  const p = poly(outline), band = (colour: string, from: number) => b.line(p, colour, (w * from) * 2)
  b.within(p, () => {
    if (kind === 'lines') { band(INK.white, 1); band(INK.red, 0.86); band(INK.white, 0.36); band(INK.green, 0.22); return }
    if (kind === 'gems') {
      band(INK.white, 1); band(INK.red, 0.9); band(INK.gold, 0.78); band(INK.red, 0.22); band(INK.white, 0.1)
      round(outline, w * 0.72, w * 0.5, (x, y, t, i) => b.at(x, y, t, w, () => {
        const k = i % 4
        if (k % 2) for (const s of [-1, 1]) { b.fill(disc(0, s * 0.11, 0.095), INK.brown); b.fill(disc(0, s * 0.11, 0.07), INK.white) }
        else if (k) { b.fill(disc(0, 0, 0.27, 0.2), INK.brown); b.fill(disc(0, 0, 0.21, 0.145), INK.red); b.fill(disc(-0.05, -0.04, 0.08, 0.04), INK.rose) }
        else { b.fill(poly([[-0.27, -0.2], [0.27, -0.2], [0.27, 0.2], [-0.27, 0.2]]), INK.brown); b.fill(poly([[-0.21, -0.14], [0.21, -0.14], [0.21, 0.14], [-0.21, 0.14]]), INK.green); b.fill(poly([[-0.17, -0.1], [0, -0.1], [-0.04, -0.02], [-0.17, -0.02]]), INK.pale) }
      }))
    } else {
      band(INK.white, 1); band(INK.night, 0.92); band(INK.white, 0.08)
      for (const pass of [0, 1]) round(outline, w * 0.95, w * 0.5, (x, y, t, i, st) => b.at(x, y, t, 1, () => {
        const h = st / 2, a = w * 0.27, s = i % 2 ? 1 : -1
        // At each crossing one strand passes over, by turns.
        for (const side of pass ? [s] : [s, -s]) {
          const q = new Path2D(); q.moveTo(-h, 0); q.bezierCurveTo(-h * 0.5, a * side * 1.5, h * 0.5, a * side * 1.5, h, 0)
          for (const [c, k] of [[INK.black, 0.25], [side * s > 0 ? INK.red : INK.green, 0.2], [side * s > 0 ? INK.ochre : INK.pale, 0.12], [INK.white, 0.045]] as const) b.line(q, c, w * k)
        }
      }))
      round(outline, w * 0.95, w * 0.5, (x, y, t) => b.at(x, y, t, w, () => { b.fill(disc(0, 0, 0.1), INK.white); b.fill(disc(0, 0, 0.06), INK.red) }))
    }
  })
}

// ---- Patterns that fill any surface -----------------------------------------------------------------

/** Gold stars on the night, larger and smaller by turns, as over the tomb of Galla Placidia. */
export function stars(b: Brush, s: number) {
  b.all(INK.night)
  const d = 0.4 * s, rows = Math.ceil(b.h / (d * 0.86)) + 1, cols = Math.ceil(b.w / d) + 1
  for (let j = 0; j <= rows; j++) for (let i = -1; i <= cols; i++) {
    const x = b.w / 2 + (i - Math.round(cols / 2) + (j % 2) / 2) * d, y = j * d * 0.86, r = d * (mod(i + j, 3) ? 0.25 : 0.34)
    b.fill(star(x, y, r, 8, 0.42), INK.gold); b.fill(disc(x, y, r * 0.22), mod(i - j, 4) ? INK.white : INK.red)
  }
}

/** Great flowers of white, gold and red on blue: the vault of the same building, called its garden. */
export function garden(b: Brush, s: number) {
  b.all(INK.night)
  const d = 1.25 * s, rows = Math.ceil(b.h / (d * 0.5)) + 1, cols = Math.ceil(b.w / d) + 1
  const flower = (x: number, y: number, r: number, k: number) => b.at(x, y, 0, r, () => {
    if (k) {
      b.fill(disc(0, 0, 1), INK.blue)
      for (let i = 0; i < 8; i++) b.at(0, 0, (i * Math.PI) / 4, 1, () => { b.fill(petal(0.25, 0.98, 0.34), i % 2 ? INK.white : INK.gold); b.fill(petal(0.32, 0.8, 0.13), i % 2 ? INK.sky : INK.red) })
      b.fill(disc(0, 0, 0.26), INK.red); b.fill(disc(0, 0, 0.14), INK.gold)
    } else {
      for (let i = 0; i < 6; i++) b.at(0, 0, (i * Math.PI) / 3, 1, () => { b.line(poly([[0, -0.2], [0, -0.95]]), INK.white, 0.1); for (const q of [-1, 1]) { const p = new Path2D(); p.moveTo(0, -0.5); p.lineTo(q * 0.26, -0.78); b.line(p, INK.white, 0.1) } b.fill(disc(0, -0.96, 0.1), INK.gold) })
      b.fill(disc(0, 0, 0.24), INK.gold); b.fill(disc(0, 0, 0.12), INK.red)
    }
  })
  for (let j = 0; j <= rows; j++) for (let i = -1; i <= cols; i++) {
    const x = b.w / 2 + (i - Math.round(cols / 2) + (j % 2) / 2) * d, y = j * d * 0.5
    flower(x, y, d * (j % 2 ? 0.22 : 0.32), j % 2 ? 0 : 1)
    const q = [x + d * 0.25, y + d * 0.25] as const; b.fill(star(q[0], q[1], d * 0.055, 4, 0.4), INK.gold)
  }
}

/** Scrolls of acanthus on gold, each turning about its flower, as in the apse of San Clemente. */
export function scrolls(b: Brush, s: number) {
  b.all(INK.gold)
  const R = 0.46 * s, d = R * 2.12, rows = Math.ceil(b.h / d) + 1, cols = Math.ceil(b.w / d / 2) + 1
  const side0 = (i: number) => i % 3 === 1
  const curl = (x: number, y: number, hand: number, up: number, k: number) => b.at(x, y, 0, R, () => {
    const at = (t: number): P2 => { const a = up + hand * t * Math.PI * 3.1, r = 0.96 * (1 - t) ** 0.8 + 0.17; return [Math.cos(a) * r, Math.sin(a) * r] }
    const path = new Path2D(); for (let i = 0; i <= 60; i++) { const p = at(i / 60); if (i) path.lineTo(...p); else path.moveTo(...p) }
    b.line(path, INK.green, 0.105, 'round'); b.line(path, INK.leaf, 0.062, 'round'); b.line(path, INK.pale, 0.022, 'round')
    for (let i = 1; i < 15; i++) {
      const t = i / 16, [px, py] = at(t), [qx, qy] = at(t + 0.02), a = Math.atan2(qy - py, qx - px), z = (side0(i) ? 0.44 : 0.34) * (1 - t * 0.55)
      for (const side of [1, -1]) {
        if (side * hand < 0 ? i % 2 : i % 4 === 3) continue
        b.at(px, py, a + side * 0.75, z, () => {
          const leaf = new Path2D(); leaf.moveTo(0, -0.12); leaf.quadraticCurveTo(0.3, -0.5, 0.62, -0.3); leaf.quadraticCurveTo(0.62, -0.14, 0.86, -0.1); leaf.quadraticCurveTo(1.05, 0.06, 0.8, 0.16); leaf.quadraticCurveTo(0.6, 0.2, 0.5, 0.36); leaf.quadraticCurveTo(0.2, 0.42, 0, 0.12); leaf.closePath()
          b.fill(leaf, INK.green); const rib = new Path2D(); rib.moveTo(0, 0); rib.quadraticCurveTo(0.4, -0.12, 0.78, 0.02); b.line(rib, INK.pale, 0.13); const low = new Path2D(); low.moveTo(0.12, 0.16); low.quadraticCurveTo(0.4, 0.2, 0.62, 0.1); b.line(low, INK.leaf, 0.12)
        })
      }
    }
    for (let i = 0; i < 6; i++) b.at(0, 0, (i * Math.PI) / 3 + 0.2, 1, () => { b.fill(petal(0.02, 0.36, 0.2), k % 2 ? INK.red : INK.blue); b.fill(petal(0.08, 0.28, 0.07), k % 2 ? INK.rose : INK.sky) })
    b.fill(disc(0, 0, 0.09), INK.white); b.fill(disc(0, 0, 0.045), INK.ochre)
  })
  const stem = (x: number, hand: number) => { const p = new Path2D(); for (let j = -1; j <= rows; j++) { const y = b.h - j * d; p.moveTo(x, y + d * 0.5); p.bezierCurveTo(x + hand * R * 0.16, y + d * 0.2, x - hand * R * 0.16, y - d * 0.2, x, y - d * 0.5) } b.line(p, INK.green, R * 0.13); b.line(p, INK.leaf, R * 0.08); b.line(p, INK.pale, R * 0.028) }
  for (let i = -cols; i <= cols; i++) {
    const x = b.w / 2 + i * d * 2; if (x < -d * 2 || x > b.w + d * 2) continue
    stem(x, i % 2 ? 1 : -1)
    for (let j = 0; j <= rows; j++) for (const q of [-1, 1]) curl(x + q * d * 0.5, b.h - (j + 0.5) * d, -q, q > 0 ? Math.PI * 0.82 : Math.PI * 0.18, i + j + (q > 0 ? 1 : 0))
  }
}

/** The jewelled cross among stars, with Alpha and Omega, after the apse of Sant'Apollinare in Classe. */
export function cross(b: Brush, s: number, x = b.w / 2, y = b.h / 2) {
  const R = 1.5 * s
  b.at(x, y, 0, R, () => {
    b.fill(disc(0, 0, 1), INK.red); b.fill(disc(0, 0, 0.975), INK.gold)
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, k = i % 4; b.at(Math.cos(a) * 0.915, Math.sin(a) * 0.915, a + Math.PI / 2, 1, () => { if (k % 2) b.fill(disc(0, 0, 0.017), INK.white); else { b.fill(k ? disc(0, 0, 0.046, 0.032) : poly([[-0.044, -0.03], [0.044, -0.03], [0.044, 0.03], [-0.044, 0.03]]), k ? INK.red : INK.green) } }) }
    b.fill(disc(0, 0, 0.855), INK.red); b.fill(disc(0, 0, 0.835), INK.night)
    // Stars in rings, leaving room for the cross and the letters.
    for (const [r, n] of [[0.76, 38], [0.64, 32], [0.52, 26], [0.4, 20], [0.28, 14]] as const) for (let i = 0; i < n; i++) { const a = ((i + (n % 2) * 0.25) / n) * Math.PI * 2; const sx = Math.cos(a) * r, sy = Math.sin(a) * r; if (Math.abs(sx) < 0.17 || (Math.abs(sy) < 0.17 && Math.abs(sx) < 0.55) || (Math.abs(sy - 0.27) < 0.15 && Math.abs(Math.abs(sx) - 0.33) < 0.15)) continue; b.fill(star(sx, sy, 0.036, 8, 0.4), INK.gold) }
    const arm = (g: number, colour: string) => { const w = 0.062 + g, f = 0.1 + g, up = 0.62 + g, dn = 0.7 + g, side = 0.46 + g; b.fill(poly([[-w, -w], [-f, -up], [f, -up], [w, -w], [side, -f], [side, f], [w, w], [f, dn], [-f, dn], [-w, w], [-side, f], [-side, -f]]), colour) }
    arm(0.045, INK.night); arm(0.026, INK.red); arm(0.012, INK.white); arm(0, INK.gold)
    const gem = (gx: number, gy: number, k: number) => { if (k % 2) { b.fill(disc(gx, gy, 0.036), INK.brown); b.fill(disc(gx, gy, 0.026), INK.red) } else { b.fill(poly([[gx - 0.04, gy - 0.03], [gx + 0.04, gy - 0.03], [gx + 0.04, gy + 0.03], [gx - 0.04, gy + 0.03]]), INK.brown); b.fill(poly([[gx - 0.029, gy - 0.02], [gx + 0.029, gy - 0.02], [gx + 0.029, gy + 0.02], [gx - 0.029, gy + 0.02]]), INK.green) } }
    for (let k = 1; k < 6; k++) { gem(0, -k * 0.11, k); gem(0, k * 0.12, k); if (k < 4) { gem(-k * 0.12, 0, k); gem(k * 0.12, 0, k) } }
    b.fill(disc(0, 0, 0.085), INK.white); b.fill(disc(0, 0, 0.066), INK.blue); b.fill(disc(0, 0, 0.034), INK.white)
    const alpha = new Path2D(); alpha.moveTo(-0.07, 0.09); alpha.lineTo(0, -0.09); alpha.lineTo(0.07, 0.09); alpha.moveTo(-0.045, 0.02); alpha.lineTo(0, 0.055); alpha.lineTo(0.045, 0.02)
    const omega = new Path2D(); omega.moveTo(-0.075, -0.06); omega.bezierCurveTo(-0.1, 0.12, -0.01, 0.12, 0, 0.01); omega.bezierCurveTo(0.01, 0.12, 0.1, 0.12, 0.075, -0.06)
    for (const [p, q] of [[alpha, -0.33], [omega, 0.33]] as const) b.at(q, 0.27, 0, 1.15, () => { b.line(p, INK.night, 0.075); b.line(p, INK.gold, 0.036) })
  })
}

/** A frame of fillets round a picture. */
export function frame(b: Brush, x: number, y: number, w: number, h: number, t: number) { const p = poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); for (const [c, k] of [[INK.white, 2], [INK.red, 1.66], [INK.white, 0.62], [INK.green, 0.3]] as const) b.line(p, c, t * k) }
