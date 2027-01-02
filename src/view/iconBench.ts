/**
 * A glazier's bench for the medallions, worked out from photographs of 13th-century panels at Chartres and the Sainte-Chapelle:
 * grounds broken into many small irregular panes, no two the same tone; thin uneven lead; streaky pot-metal glass, darker by the
 * lead; and everything else (faces, folds, feathers, pearls) painted on in tapering brown strokes.
 */
export type IconContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D
export type P = [number, number]

export const POT = {
  ruby: '#b8121c', blue: '#1b4cc0', deep: '#123290', sky: '#5b9bd8', gold: '#e2ae2e', amber: '#bd7420', green: '#1d7746', olive: '#71893a',
  white: '#dde0c6', murrey: '#87465f', rose: '#b9788a', flesh: '#d9a585', brown: '#81512f', steel: '#a5b8c4',
} as const
export type Pot = keyof typeof POT

/** Thin places in the strong colours glow; they do not go chalky. */
const LIGHT: Partial<Record<Pot, string>> = { ruby: '#f0472c', blue: '#4c93ee', deep: '#2f66d2', green: '#46b567' }
const LEAD = '#07070a', PAINT = '#24130a', TURN = Math.PI * 2
const mix = (hex: string, to: string, k: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')

/** A circle of radius 100, y downwards; the border takes the outer 20. Paths use absolute M, L, Q, C and Z. */
export class Bench {
  private s: number
  constructor(private readonly c: IconContext, seed: string, /** How thick the lead is beside the usual. */ private readonly came = 1) { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); this.s = (h >>> 0) % 2147483646 + 1 }
  /** The same medallion is painted the same way every time. */
  rnd() { return (this.s = (this.s * 48271) % 2147483647) / 2147483647 }
  private span(a: number, b: number) { return a + (b - a) * this.rnd() }

  /** Curves to points, with the slight unsteadiness of a hand and a grozing iron. */
  private points(d: string, shake = 0.55): P[] {
    const out: P[] = [], q0 = this.span(0, 9), q1 = this.span(0, 9)
    let x = 0, y = 0
    const put = (a: number, b: number) => { out.push([a + Math.sin(b * 0.31 + a * 0.17 + q0) * shake, b + Math.sin(a * 0.29 - b * 0.13 + q1) * shake]) }
    const curve = (n: number[]) => {
      const steps = Math.max(5, Math.min(18, Math.round((Math.hypot(n[0] - x, n[1] - y) + Math.hypot(n[n.length - 2] - n[0], n[n.length - 1] - n[1])) / 4)))
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t
        if (n.length === 4) put(u * u * x + 2 * u * t * n[0] + t * t * n[2], u * u * y + 2 * u * t * n[1] + t * t * n[3])
        else put(u * u * u * x + 3 * u * u * t * n[0] + 3 * u * t * t * n[2] + t * t * t * n[4], u * u * u * y + 3 * u * u * t * n[1] + 3 * u * t * t * n[3] + t * t * t * n[5])
      }
      x = n[n.length - 2]; y = n[n.length - 1]
    }
    for (const [, op, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number), k = op === 'Q' ? 4 : op === 'C' ? 6 : 2
      for (let i = 0; i + k <= n.length; i += k) {
        if (k > 2) curve(n.slice(i, i + k))
        else { const m = op === 'M' ? 1 : Math.max(1, Math.round(Math.hypot(n[i] - x, n[i + 1] - y) / 9)); for (let j = 1; j <= m; j++) put(op === 'M' ? n[i] : x + (n[i] - x) * j / m, op === 'M' ? n[i + 1] : y + (n[i + 1] - y) * j / m); x = n[i]; y = n[i + 1] }
      }
    }
    return out
  }
  private trace(p: P[], close = true) { const c = this.c; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath() }

  /** One pane: its own tone, streaks from the blowing, a matt of paint creeping in from the lead. */
  pane(p: P[], pot: Pot, lead = 2.8, vary = 0.16) {
    lead *= this.came
    const c = this.c, v = pot === 'flesh' ? 0.05 : vary, k = this.span(-v, v), base = k < 0 ? mix(POT[pot], '#05060c', -k * 1.6) : mix(POT[pot], LIGHT[pot] ?? '#fff6dc', k * (LIGHT[pot] ? 2.2 : 0.8))
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const size = Math.max(x1 - x0, y1 - y0), turn = this.span(-0.5, 0.5) + (this.rnd() < 0.5 ? Math.PI / 2 : 0)
    c.save(); this.trace(p); c.fillStyle = base; c.fill(); c.clip()
    for (let i = 0; i < Math.min(5, 1 + size / 14); i++) {
      c.globalAlpha = this.span(0.08, 0.24); c.fillStyle = this.rnd() < 0.5 ? mix(base, LIGHT[pot] ?? '#fff3d0', 0.6) : mix(base, '#05060c', 0.6)
      c.beginPath(); c.ellipse(this.span(x0, x1), this.span(y0, y1), size * this.span(0.25, 0.6), size * this.span(0.04, 0.13), turn, 0, TURN); c.fill()
    }
    this.trace(p); c.strokeStyle = PAINT
    c.globalAlpha = 0.09; c.lineWidth = Math.min(12, size * 0.45); c.stroke(); c.globalAlpha = 0.13; c.lineWidth = Math.min(6.5, size * 0.24); c.stroke(); c.globalAlpha = 0.2; c.lineWidth = Math.min(2, size * 0.08) + lead; c.stroke()
    // Eight centuries of rain leave pits.
    if (size > 12) { c.fillStyle = PAINT; c.globalAlpha = 0.3; for (let i = 0; i < size / 5; i++) { const q = this.span(0.25, 0.7); c.fillRect(this.span(x0, x1), this.span(y0, y1), q, q) } }
    c.restore()
    if (lead) { this.trace(p); c.strokeStyle = LEAD; c.lineWidth = lead * this.span(0.85, 1.2); c.stroke() }
  }
  cut(d: string, pot: Pot, lead = 2.8) { this.pane(this.points(d), pot, lead) }
  oval(x: number, y: number, rx: number, ry: number, pot: Pot, lead = 2.8) { const n = Math.max(14, Math.round(rx)); this.pane(Array.from({ length: n }, (_, i): P => { const a = (i / n) * TURN; return [x + Math.cos(a) * rx * this.span(0.98, 1.02), y + Math.sin(a) * ry * this.span(0.98, 1.02)] }), pot, lead) }
  disc(x: number, y: number, r: number, pot: Pot, lead = 2.8) { this.oval(x, y, r, r, pot, lead) }
  /** A straight rod, in more than one length of glass when it is long. */
  bar(x0: number, y0: number, x1: number, y1: number, w: number, pot: Pot, lead = 2.6) {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * w / 2, ny = ((x1 - x0) / l) * w / 2, n = Math.max(1, Math.round(l / 48))
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, ax = x0 + (x1 - x0) * a, ay = y0 + (y1 - y0) * a, bx = x0 + (x1 - x0) * b, by = y0 + (y1 - y0) * b; this.pane([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]], pot, lead) }
  }

  /** One loaded brush stroke for each M: broad where it lands, thin where it leaves. */
  brush(d: string, w = 1.8, alpha = 0.92, shake = 0.35) {
    const c = this.c
    c.save(); c.fillStyle = PAINT; c.globalAlpha = alpha
    for (const one of d.split(/(?=M)/)) {
      const p = this.points(one, shake), a: P[] = [], b: P[] = []
      if (p.length < 2) continue
      p.forEach(([x, y], i) => {
        const [px, py] = p[Math.max(0, i - 1)], [qx, qy] = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(qx - px, qy - py) || 1, t = i / (p.length - 1)
        const h = (w / 2) * (0.22 + 0.78 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.8)
        a.push([x - ((qy - py) / l) * h, y + ((qx - px) / l) * h]); b.push([x + ((qy - py) / l) * h, y - ((qx - px) / l) * h])
      })
      this.trace([...a, ...b.reverse()]); c.fill()
    }
    c.restore()
  }
  /** Folds: the stroke, and a thin wash beside it. */
  fold(d: string, w = 1.9) { this.brush(d, w * 3.4, 0.17); this.brush(d, w) }
  wash(d: string, alpha = 0.25) { const c = this.c; c.save(); this.trace(this.points(d)); c.globalAlpha = alpha; c.fillStyle = PAINT; c.fill(); c.restore() }
  dot(x: number, y: number, r = 1.4) { const c = this.c; c.beginPath(); c.ellipse(x, y, r, r, 0, 0, TURN); c.fillStyle = PAINT; c.fill() }
  /** Lights scratched out of a painted band with a stick: the pearls of every 13th-century border. */
  pearls(d: string, w: number, gap = 1.35) {
    const c = this.c, p = this.points(d, 0.2)
    c.save(); this.trace(p, false); c.strokeStyle = PAINT; c.globalAlpha = 0.88; c.lineWidth = w; c.lineCap = 'butt'; c.stroke()
    c.globalAlpha = 1; c.fillStyle = '#d9d4b6'
    let run = 0
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay)
      while (run < l) { const t = run / (l || 1); c.beginPath(); const q = w * this.span(0.23, 0.33); c.ellipse(ax + (bx - ax) * t, ay + (by - ay) * t, q, q * this.span(0.85, 1.1), 0, 0, TURN); c.fill(); run += w * gap * this.span(0.85, 1.15) }
      run -= l
    }
    c.restore()
  }
  at(x: number, y: number, draw: () => void, turn = 0, sx = 1, sy = Math.abs(sx)) { const c = this.c; c.save(); c.translate(x, y); c.rotate(turn); c.scale(sx, sy); draw(); c.restore() }

  /** Border of three narrow strips, then a ground of shattered panes. */
  ground(pot: Pot, strips: [Pot, Pot] = ['ruby', 'blue']) {
    const c = this.c
    c.lineJoin = 'round'; c.lineCap = 'round'
    c.beginPath(); c.ellipse(0, 0, 100, 100, 0, 0, TURN); c.clip(); c.fillStyle = LEAD; c.fillRect(-100, -100, 200, 200)
    const ring = (r0: number, r1: number, n: number, p: Pot, lead: number) => {
      const at = Array.from({ length: n }, (_, i) => ((i + this.span(-0.28, 0.28)) / n) * TURN)
      at.forEach((a, i) => { const b = i + 1 < n ? at[i + 1] : at[0] + TURN, m = 5, arc = (r: number, f: number, t: number): P[] => Array.from({ length: m }, (_, j) => { const q = f + (t - f) * j / (m - 1); return [Math.cos(q) * r, Math.sin(q) * r] }); this.pane([...arc(r1, a, b), ...arc(r0, b, a)], p, lead, 0.24) })
    }
    ring(93.6, 98.6, 26, 'white', 1.6); this.pearlRing(96.1, 3.9)
    ring(87.4, 92.6, 24, strips[0], 1.8); ring(82, 86.4, 28, strips[1], 1.8)
    c.beginPath(); c.ellipse(0, 0, 81, 81, 0, 0, TURN); c.clip(); c.fillStyle = LEAD; c.fillRect(-90, -90, 180, 180)
    // A pane is what lies nearer to its own centre than to any other.
    const seeds: P[] = []
for (let i = 0; i < 260; i++) { const a = this.rnd() * TURN, q = Math.sqrt(this.rnd()) * 94, x = Math.cos(a) * q, y = Math.sin(a) * q, room = this.span(11, 22); if (seeds.every(o => Math.hypot(o[0] - x, (o[1] - y) * 0.8) > room)) seeds.push([x, y]) }
    for (const s of seeds) {
      let cell: P[] = [[-120, -120], [120, -120], [120, 120], [-120, 120]]
      for (const o of seeds) {
        if (o === s) continue
        const mx = (s[0] + o[0]) / 2, my = (s[1] + o[1]) / 2, dx = o[0] - s[0], dy = o[1] - s[1], side = ([x, y]: P) => (x - mx) * dx + (y - my) * dy, next: P[] = []
        cell.forEach((a, i) => { const b = cell[(i + 1) % cell.length], fa = side(a), fb = side(b); if (fa <= 0) next.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) } })
        cell = next
      }
      if (cell.length > 2) this.pane(cell, pot, 2.1, 0.3)
    }
  }
  private pearlRing(r: number, w: number) { let d = ''; for (let i = 0; i <= 90; i++) { const a = (i / 90) * TURN; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}` } this.pearls(d, w) }
  /** The lead that joins picture and border goes on last. */
  finish() { const c = this.c; c.beginPath(); c.ellipse(0, 0, 81, 81, 0, 0, TURN); c.strokeStyle = LEAD; c.lineWidth = 3 * this.came; c.stroke() }
}
