import type { BayDesign } from '../model/params'
import type { TraceryPlan } from '../build/shapes'
import { iconById } from './icons'

export const GW = 1024, GH = 1024
type Kind = BayDesign['glass']

const PALETTE: Record<Kind, { ground: string[]; field: string[]; accent: string[]; border: string[]; lead: string }> = {
  cobalt: { ground: ['#0f3fc4', '#1648d8', '#0b31a4', '#2a63e6', '#123bb0'], field: ['#c4122a', '#a80d22', '#d8213a'], accent: ['#f2c230', '#f7e6b0', '#1f8f4d', '#7fb8f5', '#8b2fa0'], border: ['#c4122a', '#1648d8', '#f2c230', '#1f8f4d'], lead: '#050507' },
  ruby: { ground: ['#b80f24', '#d11a30', '#960a1c', '#de3345', '#a60c20'], field: ['#1746cf', '#0e34aa', '#2c66e8'], accent: ['#f4c534', '#f9ecc0', '#22925a', '#f08a24', '#7fb8f5'], border: ['#1746cf', '#d11a30', '#f4c534', '#f9ecc0'], lead: '#060405' },
  grisaille: { ground: ['#dfe3d2', '#cfd8c8', '#e9e8d6', '#c4d2c4', '#d9dcc6'], field: ['#b9c9b4', '#ccd6c0'], accent: ['#c4122a', '#1648d8', '#f2c230', '#1f8f4d'], border: ['#c4122a', '#e9e8d6', '#1648d8', '#e9e8d6'], lead: '#15160f' },
}

/** Paints one window as leaded pot-metal glass: a mosaic ground, stacked medallions, a border, and petalled roses. */
/** `pictures` names the medallions that climb the window, from the ground up. The rows come back from the bottom up, as a texture wants them. */
export function paintWindow(plan: TraceryPlan, kind: Kind, seed = 1, pictures: string[] = []) {
  const c = new OffscreenCanvas(GW, GH)
  const g = c.getContext('2d', { willReadFrequently: true })!, P = PALETTE[kind]
  let s = seed * 7919 + 17
  const rnd = () => ((s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647)
  const pick = (a: string[]) => a[Math.floor(rnd() * a.length) % a.length]
  const W = plan.half * 2, H = plan.spring + plan.rise - plan.sill
  const X = (z: number) => ((z + plan.half) / W) * GW, Y = (y: number) => GH - ((y - plan.sill) / H) * GH
  const sx = GW / W, sy = GH / H
  const lead = Math.max(1.3, 0.02 * Math.sqrt(sx * sy))
  let shown = 0
  /** The next picture, in a round panel. */
  const picture = (x: number, y: number, r: number) => {
    const icon = pictures.length ? iconById(pictures[shown++ % pictures.length]) : undefined
    if (!icon || r * Math.min(sx, sy) < 16) return false
    g.save(); g.translate(X(x), Y(y)); g.scale(sx, sy); icon.paint(g, r); g.restore()
    return true
  }
  g.lineJoin = 'round'
  const cell = (path: () => void, fill: string, w = lead) => {
    g.beginPath(); path(); g.fillStyle = fill; g.fill(); g.strokeStyle = P.lead; g.lineWidth = w; g.stroke()
  }
  const ell = (x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => g.ellipse(X(x), Y(y), r * sx, r * sy, 0, a0, a1)
  /** Lozenge mosaic. */
  const mosaic = (x0: number, x1: number, y0: number, y1: number, d: number) => {
    const nx = Math.max(2, Math.round((x1 - x0) / d)), dx = (x1 - x0) / nx, dy = dx * 1.25
    for (let j = -1; j * dy * 0.5 < y1 - y0 + dy; j++) for (let i = -1; i <= nx; i++) {
      const cx = x0 + (i + (j % 2 ? 0.5 : 0) + 0.5) * dx, cy = y0 + j * dy * 0.5
      cell(() => { g.moveTo(X(cx), Y(cy + dy / 2)); g.lineTo(X(cx + dx / 2), Y(cy)); g.lineTo(X(cx), Y(cy - dy / 2)); g.lineTo(X(cx - dx / 2), Y(cy)); g.closePath() }, pick(P.ground), lead * 0.8)
      if (kind !== 'grisaille' || rnd() > 0.7) cell(() => ell(cx, cy, dx * 0.13), pick(kind === 'grisaille' ? P.accent : P.field), lead * 0.5)
    }
  }
  const rosette = (x: number, y: number, r: number, n: number, depth = 0) => {
    cell(() => ell(x, y, r), pick(P.accent)); cell(() => ell(x, y, r * 0.92), pick(depth ? P.ground : P.field))
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.PI / 2, cx = x + Math.cos(a) * r * 0.58, cy = y + Math.sin(a) * r * 0.58
      cell(() => ell(cx, cy, r * Math.min(0.3, 1.6 / n)), P.ground[k % 2]); cell(() => ell(cx, cy, r * Math.min(0.17, 0.9 / n)), P.accent[(k + depth) % 2])
    }
    cell(() => ell(x, y, r * 0.27), pick(P.field)); cell(() => ell(x, y, r * 0.15), P.accent[0])
  }
  mosaic(-plan.half, plan.half, plan.sill, plan.sill + H, Math.max(0.32, plan.half * 0.09))
  for (const l of plan.lancets) {
    const x0 = l.c - l.half, x1 = l.c + l.half, top = l.spring + l.rise
    g.save()
    g.beginPath(); g.rect(X(x0) - 2, 0, X(x1) - X(x0) + 4, GH); g.clip()
    mosaic(x0, x1, plan.sill, top, Math.max(0.16, l.half * 0.28))
    // Medallions climb the lancet, circles and quatrefoils by turns.
    const r = l.half * 0.68, gap = r * 2.18, n = Math.max(1, Math.floor((top - l.half * 0.5 - plan.sill - 0.2) / gap)), off = (top - l.half * 0.4 - plan.sill - n * gap) / 2
    for (let k = 0; k < n; k++) {
      const y = plan.sill + off + gap * (k + 0.5)
      if (k % 2) for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2; cell(() => ell(l.c + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.5), P.accent[1]) }
      if (k % 2 || !picture(l.c, y, r)) rosette(l.c, y, r * (k % 2 ? 0.72 : 1), k % 2 ? 6 : 8)
      if (k < n - 1) for (const q of [-1, 1]) cell(() => ell(l.c + q * l.half * 0.62, y + gap / 2, l.half * 0.2), pick(P.field))
    }
    // Beaded border
    const b = l.half * 0.16, m = Math.max(6, Math.round((top - plan.sill) / (b * 1.7))), h = (top - plan.sill) / m
    for (const q of [0, 1]) for (let k = 0; k < m; k++) {
      const x = q ? x1 - b : x0, y = plan.sill + k * h
      cell(() => g.rect(X(x), Y(y + h), b * sx, h * sy), P.border[k % P.border.length], lead * 0.8)
    }
    // Iron bars that hold the panels against the wind.
    g.fillStyle = P.lead
    for (let y = plan.sill + gap / 2 + off; y < top; y += gap) g.fillRect(X(x0), Y(y) - 2.2, X(x1) - X(x0), 4.4)
    g.restore()
  }
  // The petals of a wheel: a border, medallions growing outwards, and leaves between them.
  for (const [i, p] of (plan.petals ?? []).entries()) {
    const at = (r: number, t: number): [number, number] => [X(Math.sin(p.a) * r + Math.cos(p.a) * t), Y(plan.spring + Math.cos(p.a) * r - Math.sin(p.a) * t)], wide = (r: number) => p.w0 + ((p.w1 - p.w0) * (r - p.r0)) / (p.r1 - p.r0)
    cell(() => { g.moveTo(...at(p.r0, -p.w0)); g.lineTo(...at(p.r1, -p.w1)); g.lineTo(...at(p.r1, p.w1)); g.lineTo(...at(p.r0, p.w0)); g.closePath() }, P.ground[i % P.ground.length], lead)
    for (let r = p.r0 + wide(p.r0), k = 0; r < p.r1; k++) {
      const q = wide(r) * 0.86, [x, y] = [Math.sin(p.a) * r, plan.spring + Math.cos(p.a) * r]
      if (r + q > p.r1 + 0.1) break
      if (q < 0.34 || !picture(x, y, q)) rosette(x, y, q, 6, (i + k) % 2)
      r += q + wide(r + q) * 0.95
    }
  }
  for (const r of plan.roses) if (!plan.petals || r.r < 0.3 || !picture(r.x, r.y, r.r)) { rosette(r.x, r.y, r.r, 8); if (r.r > 0.5) rosette(r.x, r.y, r.r * 0.45, 6, 1) }
  // Streaks, bubbles and eight centuries of weather.
  const img = g.getImageData(0, 0, GW, GH), a = img.data
  const cells = Array.from({ length: 64 * 128 }, rnd)
  for (let y = 0, i = 0; y < GH; y++) for (let x = 0; x < GW; x++, i += 4) {
    const fx = x / 8, fy = y / 8, ix = Math.floor(fx) % 64, iy = Math.floor(fy) % 128, tx = fx % 1, ty = fy % 1
    const q = (X0: number, Y0: number) => cells[(Y0 % 128) * 64 + (X0 % 64)]
    const n = (q(ix, iy) * (1 - tx) + q(ix + 1, iy) * tx) * (1 - ty) + (q(ix, iy + 1) * (1 - tx) + q(ix + 1, iy + 1) * tx) * ty
    const k = 0.72 + n * 0.45
    a[i] = Math.min(255, a[i] * k); a[i + 1] = Math.min(255, a[i + 1] * k); a[i + 2] = Math.min(255, a[i + 2] * k)
  }
  const out = new Uint8Array(a.length), row = GW * 4
  for (let y = 0; y < GH; y++) out.set(a.subarray(y * row, (y + 1) * row), (GH - 1 - y) * row)
  return out
}
