import type { BayDesign } from '../model/params'
import type { TraceryPlan } from '../build/shapes'
import { Bench, type Pot } from './iconBench'
import { iconById } from './icons'

export const GW = 1024, GH = 1024
type Kind = BayDesign['glass']

interface Colours { ground: Pot[]; field: Pot[]; leaf: Pot[]; border: [Pot, Pot][] }
const COLOURS: Record<Kind, Colours> = {
  cobalt: { ground: ['blue', 'blue', 'deep', 'blue'], field: ['ruby'], leaf: ['green', 'gold', 'white', 'murrey'], border: [['ruby', 'gold'], ['blue', 'white']] },
  ruby: { ground: ['ruby'], field: ['blue', 'deep'], leaf: ['gold', 'green', 'white', 'sky'], border: [['blue', 'gold'], ['ruby', 'white']] },
  grisaille: { ground: ['white', 'white', 'steel'], field: ['white'], leaf: ['ruby', 'blue', 'gold', 'green'], border: [['ruby', 'white'], ['white', 'green'], ['blue', 'white']] },
}
const LEAD = '#07070a', TILE = 176

/**
 * The glazier's stock: quarries, bosses and border leaves, cut and painted once on the bench and then set many times, each with
 * its own glass. A tile is a square whose half side is 100.
 */
function stock(kind: Kind) {
  const C = COLOURS[kind], grey = kind === 'grisaille', TURN = Math.PI * 2
  const tile = (seed: string, draw: (b: Bench, g: OffscreenCanvasRenderingContext2D) => void) => {
    const c = new OffscreenCanvas(TILE, TILE), g = c.getContext('2d')!; g.translate(TILE / 2, TILE / 2); g.scale(TILE / 200, TILE / 200); g.lineJoin = 'round'; draw(new Bench(g, kind + seed), g); return c
  }
  const round = (r: number, n = 48) => { let d = ''; for (let i = 0; i <= n; i++) { const a = (i / n) * TURN; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}` } return d }
  /** A three-lobed leaf standing on the origin and growing upwards. */
  const leaf = (b: Bench, pot: Pot, l: number, w: number) => {
    b.cut(`M0 0 C${-w * 0.5} ${-l * 0.1} ${-w * 1.15} ${-l * 0.3} ${-w} ${-l * 0.55} C${-w * 0.8} ${-l * 0.68} ${-w * 0.5} ${-l * 0.62} ${-w * 0.42} ${-l * 0.6} C${-w * 0.55} ${-l * 0.85} ${-w * 0.2} ${-l} 0 ${-l} C${w * 0.2} ${-l} ${w * 0.55} ${-l * 0.85} ${w * 0.42} ${-l * 0.6} C${w * 0.5} ${-l * 0.62} ${w * 0.8} ${-l * 0.68} ${w} ${-l * 0.55} C${w * 1.15} ${-l * 0.3} ${w * 0.5} ${-l * 0.1} 0 0 Z`, pot, 3.4)
    b.brush(`M0 ${-l * 0.06} L0 ${-l * 0.86} M0 ${-l * 0.2} Q${-w * 0.4} ${-l * 0.3} ${-w * 0.78} ${-l * 0.5} M0 ${-l * 0.2} Q${w * 0.4} ${-l * 0.3} ${w * 0.78} ${-l * 0.5} M0 ${-l * 0.55} Q${-w * 0.2} ${-l * 0.68} ${-w * 0.26} ${-l * 0.8} M0 ${-l * 0.55} Q${w * 0.2} ${-l * 0.68} ${w * 0.26} ${-l * 0.8}`, 3.4)
  }
  // Quarries in a net of narrow strips, a pearl where the strips cross.
  const quarries = Array.from({ length: 7 }, (_, i) => tile(`quarry${i}`, (b, g) => {
    g.fillStyle = LEAD; g.beginPath(); g.moveTo(0, -103); g.lineTo(103, 0); g.lineTo(0, 103); g.lineTo(-103, 0); g.fill()
    const strip: Pot = grey ? (i % 3 ? 'white' : C.leaf[i % 4]) : C.field[i % C.field.length], q = 76
    for (const [a, c] of [[[0, -1], [1, 0]], [[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]]]) b.pane([[a[0] * 98, a[1] * 98], [c[0] * 98, c[1] * 98], [c[0] * (q + 5), c[1] * (q + 5)], [a[0] * (q + 5), a[1] * (q + 5)]], strip, 2)
    b.pane([[0, -q], [q, 0], [0, q], [-q, 0]], C.ground[i % C.ground.length], 5, 0.26)
    if (grey) for (let k = 0; k < 4; k++) b.at(0, 0, () => b.brush('M0 0 Q8 -22 0 -52 M0 -22 Q-16 -26 -20 -40 M0 -22 Q16 -26 20 -40 M0 -52 Q-7 -44 0 -36 Q7 -44 0 -52', 3), (k * Math.PI) / 2)
    else if (i % 2) { for (let k = 0; k < 4; k++) b.at(0, 0, () => b.brush('M0 -8 Q-10 -20 0 -34 Q10 -20 0 -8', 3.2, 0.85), (k * Math.PI) / 2 + Math.PI / 4) }
    for (const [x, y] of [[0, -92], [92, 0], [0, 92], [-92, 0]]) b.disc(x, y, 10, grey ? 'gold' : 'white', 3)
  }))
  // Round bosses of leaves between the pictures.
  const bosses = Array.from({ length: 6 }, (_, i) => tile(`boss${i}`, (b, g) => {
    g.fillStyle = LEAD; g.beginPath(); g.arc(0, 0, 100, 0, TURN); g.fill()
    const n = i % 3 === 2 ? 6 : i % 3 === 1 ? 8 : 4, on = i % 2 ? C.ground[0] : grey ? 'white' : C.field[0], m = 22
    for (let k = 0; k < m; k++) { const a = (k / m) * TURN, c = ((k + 1) / m) * TURN; b.pane([[Math.cos(a) * 98, Math.sin(a) * 98], [Math.cos(c) * 98, Math.sin(c) * 98], [Math.cos(c) * 85, Math.sin(c) * 85], [Math.cos(a) * 85, Math.sin(a) * 85]], 'white', 2) }
    b.pearls(round(91.5), 8.5)
    for (let k = 0; k < n; k++) { const a = (k / n) * TURN, c = ((k + 1) / n) * TURN, w: [number, number][] = [[0, 0]]; for (let j = 0; j <= 6; j++) { const q = a + ((c - a) * j) / 6; w.push([Math.cos(q) * 83, Math.sin(q) * 83]) } b.pane(w, on, 3, 0.22) }
    for (let k = 0; k < n; k++) b.at(0, 0, () => leaf(b, C.leaf[(k + i) % (n === 6 ? 3 : 2)], 80, n === 4 ? 42 : n === 6 ? 31 : 24), ((k + 0.5) / n) * TURN)
    b.disc(0, 0, 21, i % 2 ? 'ruby' : 'gold', 4.4); b.brush(round(13, 20), 2.6); b.dot(0, 0, 4)
  }))
  // Leaves climb the border between two rows of pearls.
  const edges = C.border.map(([ground, pot], i) => tile(`edge${i}`, (b, g) => {
    g.fillStyle = LEAD; g.fillRect(-100, -100, 200, 200)
    for (const q of [-1, 1]) { b.pane([[q * 98, -98], [q * 98, 98], [q * 74, 98], [q * 74, -98]], 'white', 4); b.pearls(`M${q * 86} -98 L${q * 86} 98`, 17) }
    b.pane([[-71, -96], [71, -96], [71, 96], [-71, 96]], ground, 5, 0.24)
    b.at(0, 88, () => leaf(b, pot, 172, 58)); b.pearls('M-30 62 L30 62', 15)
  }))
  return { quarries, bosses, edges }
}
const STOCK = new Map<Kind, ReturnType<typeof stock>>()
/** Pictures already painted by this hand, since the same scene may hang in several places. */
const PAINTED = new Map<string, OffscreenCanvas>()

/**
 * Paints one window as leaded pot-metal glass: a net of quarries, stacked medallions, a border, and petalled roses.
 * `pictures` names the medallions that climb the window, from the ground up. The rows come back from the bottom up, as a texture wants them.
 */
export function paintWindow(plan: TraceryPlan, kind: Kind, seed = 1, pictures: string[] = []) {
  const c = new OffscreenCanvas(GW, GH)
  const g = c.getContext('2d', { willReadFrequently: true })!, S = STOCK.get(kind) ?? STOCK.set(kind, stock(kind)).get(kind)!
  let s = seed * 7919 + 17
  const rnd = () => ((s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647)
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length) % a.length]
  const W = plan.half * 2, H = plan.spring + plan.rise - plan.sill
  const X = (z: number) => ((z + plan.half) / W) * GW, Y = (y: number) => GH - ((y - plan.sill) / H) * GH
  const sx = GW / W, sy = GH / H
  g.imageSmoothingQuality = 'high'
  const put = (t: OffscreenCanvas, x: number, y: number, w: number, h = w) => g.drawImage(t, X(x) - w * sx, Y(y) - h * sy, w * 2 * sx, h * 2 * sy)
  let shown = 0
  /** The next picture, in a round panel. */
  const picture = (x: number, y: number, r: number) => {
    const id = pictures[shown], icon = iconById(id), size = Math.min(512, 2 * r * Math.max(sx, sy)); if (!icon || r * Math.min(sx, sy) < 16) return false
    const px = size <= 128 ? 128 : size <= 256 ? 256 : 512, key = `${id} ${px}`; shown++
    let c = PAINTED.get(key)
    if (!c) { c = new OffscreenCanvas(px, px); const q = c.getContext('2d')!; q.translate(px / 2, px / 2); icon.paint(q, px / 2); if (PAINTED.size > 60) PAINTED.delete(PAINTED.keys().next().value!); PAINTED.set(key, c) }
    put(c, x, y, r); return true
  }
  /** A net of quarries. */
  const mosaic = (x0: number, x1: number, y0: number, y1: number, d: number) => {
    const nx = Math.max(2, Math.round((x1 - x0) / d)), dx = (x1 - x0) / nx, dy = dx * 1.25
    for (let j = -1; j * dy * 0.5 < y1 - y0 + dy; j++) for (let i = -1; i <= nx; i++) put(pick(S.quarries), x0 + (i + (j % 2 ? 0.5 : 0) + 0.5) * dx, y0 + j * dy * 0.5, dx / 2, dy / 2)
  }
  const rosette = (x: number, y: number, r: number, i = 0) => put(S.bosses[i % S.bosses.length], x, y, r)
  mosaic(-plan.half, plan.half, plan.sill, plan.sill + H, Math.max(0.32, plan.half * 0.09))
  for (const l of plan.lancets) {
    const x0 = l.c - l.half, x1 = l.c + l.half, top = l.spring + l.rise
    g.save()
    g.beginPath(); g.rect(X(x0) - 2, 0, X(x1) - X(x0) + 4, GH); g.clip()
    mosaic(x0, x1, plan.sill, top, Math.max(0.16, l.half * 0.28))
    // Pictures climb the lancet, with a boss of leaves between each and the next.
    const r = l.half * 0.74, b = l.half * 0.17, n = Math.max(1, Math.floor((top - l.half * 0.4 - plan.sill) / (r * 2.6))), gap = (top - l.half * 0.4 - plan.sill) / n
    for (let k = 0; k < n; k++) {
      const y = plan.sill + gap * (k + 0.5)
      if (!picture(l.c, y, r)) rosette(l.c, y, r, k)
      if (k < n - 1) { const q = Math.min(r * 0.42, Math.max(0.05, gap / 2 - r * 0.62)); rosette(l.c, y + gap / 2, q, 1 + k * 2); for (const e of [-1, 1]) rosette(l.c + e * l.half * 0.62, y + gap / 2, l.half * 0.21, 2) }
    }
    const m = Math.max(6, Math.round((top - plan.sill) / (b * 1.5))), h = (top - plan.sill) / m
    for (const q of [0, 1]) for (let k = 0; k < m; k++) put(S.edges[k % S.edges.length], q ? x1 - b / 2 : x0 + b / 2, plan.sill + (k + 0.5) * h, b / 2, h / 2)
    // Iron bars that hold the panels against the wind.
    g.fillStyle = LEAD
    for (let y = plan.sill + gap; y < top - 0.1; y += gap) g.fillRect(X(x0), Y(y) - 2.2, X(x1) - X(x0), 4.4)
    g.restore()
  }
  const hub = plan.petals && plan.roses.find(r => Math.hypot(r.x, r.y - plan.spring) < 0.1)
  // The Lord first, at the hub.
  if (hub && !picture(hub.x, hub.y, hub.r * 1.06)) rosette(hub.x, hub.y, hub.r, 2)
  // The petals of a wheel: a border, medallions growing outwards, and leaves between them.
  for (const [i, p] of (plan.petals ?? []).entries()) {
    const at = (r: number, t: number): [number, number] => [X(Math.sin(p.a) * r + Math.cos(p.a) * t), Y(plan.spring + Math.cos(p.a) * r - Math.sin(p.a) * t)], wide = (r: number) => p.w0 + ((p.w1 - p.w0) * (r - p.r0)) / (p.r1 - p.r0)
    g.save(); g.beginPath(); g.moveTo(...at(p.r0, -p.w0)); g.lineTo(...at(p.r1, -p.w1)); g.lineTo(...at(p.r1, p.w1)); g.lineTo(...at(p.r0, p.w0)); g.closePath(); g.clip()
    mosaic(Math.min(...[p.r0, p.r1].flatMap(r => [-1, 1].map(k => Math.sin(p.a) * r + k * p.w1))), Math.max(...[p.r0, p.r1].flatMap(r => [-1, 1].map(k => Math.sin(p.a) * r + k * p.w1))), plan.spring + Math.min(Math.cos(p.a) * p.r0, Math.cos(p.a) * p.r1) - p.w1, plan.spring + Math.max(Math.cos(p.a) * p.r0, Math.cos(p.a) * p.r1) + p.w1, 0.3)
    g.restore()
    const discs: [number, number, number][] = []
    for (let r = p.r0 + wide(p.r0); r < p.r1;) {
      const q = wide(r) * 0.86; if (r + q > p.r1 + 0.1) break
      discs.push([Math.sin(p.a) * r, plan.spring + Math.cos(p.a) * r, q]); r += q + wide(r + q) * 0.95
    }
    discs.forEach(([x, y, q], k) => { if (k < discs.length - 1 || q < 0.34 || !picture(x, y, q)) rosette(x, y, q, (i % 2) + k * 2) })
  }
  for (const r of plan.roses) if (r !== hub && (!plan.petals || r.r < 0.3 || !picture(r.x, r.y, r.r))) rosette(r.x, r.y, r.r, 2 + (Math.round(Math.abs(r.x) * 10) % 2) * 2)
  // Streaks, bubbles and eight centuries of weather.
  const img = g.getImageData(0, 0, GW, GH), a = img.data
  const cells = Array.from({ length: 64 * 128 }, rnd)
  for (let y = 0, i = 0; y < GH; y++) for (let x = 0; x < GW; x++, i += 4) {
    const fx = x / 8, fy = y / 8, ix = Math.floor(fx) % 64, iy = Math.floor(fy) % 128, tx = fx % 1, ty = fy % 1
    const q = (X0: number, Y0: number) => cells[(Y0 % 128) * 64 + (X0 % 64)]
    const n = (q(ix, iy) * (1 - tx) + q(ix + 1, iy) * tx) * (1 - ty) + (q(ix, iy + 1) * (1 - tx) + q(ix + 1, iy + 1) * tx) * ty
    const k = 0.86 + n * 0.26
    a[i] = Math.min(255, a[i] * k); a[i + 1] = Math.min(255, a[i + 1] * k); a[i + 2] = Math.min(255, a[i + 2] * k)
  }
  const out = new Uint8Array(a.length), row = GW * 4
  for (let y = 0; y < GH; y++) out.set(a.subarray(y * row, (y + 1) * row), (GH - 1 - y) * row)
  return out
}

/**
 * A sheet of glass without a picture, for a modern church: broken pieces of every size in lead, some clear and some dense,
 * laid out so that it meets itself at the edges. Its colour comes from where the window stands, so it is nearly white here.
 */
export function paintHue(seed: number) {
  const c = new OffscreenCanvas(GW, GH), g = c.getContext('2d', { willReadFrequently: true })!
  let s = seed * 7919 + 131
  const rnd = () => ((s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647)
  const nx = 7, ny = Math.round((7 * GH) / GW), dx = GW / nx, dy = GH / ny
  const at = Array.from({ length: ny }, () => Array.from({ length: nx }, () => [(rnd() - 0.5) * 0.72, (rnd() - 0.5) * 0.72] as const))
  const P = (i: number, j: number) => { const [a, b] = at[((j % ny) + ny) % ny][((i % nx) + nx) % nx]; return [(i + a) * dx, (j + b) * dy] as const }
  const look = Array.from({ length: ny }, () => Array.from({ length: nx }, () => [rnd(), rnd(), rnd()] as const))
  g.lineJoin = 'round'
  for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [a, b, e] = look[((j % ny) + ny) % ny][((i % nx) + nx) % nx]
    for (const half of a < 0.55 ? [0, 1] : [2]) {
      const k = half === 2 ? q : half ? [q[0], q[2], q[3]] : [q[0], q[1], q[2]], v = 0.52 + 0.48 * (half ? b : e), t = (half ? e : b) * 0.2
      g.beginPath(); k.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath()
      g.fillStyle = `rgb(${255 * v * (1 - t)},${255 * v * (1 - t * 0.4)},${255 * v * (0.86 + t * 0.7)})`; g.fill(); g.strokeStyle = '#0b0b0d'; g.lineWidth = Math.max(2.5, GW * 0.009); g.stroke()
    }
  }
  const d = g.getImageData(0, 0, GW, GH).data
  return new Uint8Array(d.buffer, 0, d.length).slice()
}
