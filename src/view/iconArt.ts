/** Glazier's bench for the medallions: pieces of pot-metal glass, the lead between them, and brown paint on top. */
export type IconContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D

export const POT = {
  ruby: '#c4122a', blue: '#1648d8', deep: '#0b2f9c', gold: '#f2c230', amber: '#e08a1e', green: '#1f8f4d', white: '#f5efd8',
  sky: '#7fb8f5', murrey: '#8b2fa0', flesh: '#f1cda6', brown: '#8a4a22', steel: '#b9cadb',
} as const
export type Pot = keyof typeof POT

const LEAD = '#050507', PAINT = '#2b1408', LINE = 5.5
const HALF = Math.PI / 2, TURN = Math.PI * 2

/** Lighter or darker glass from the same pot. */
const tint = (hex: string, k: number) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')

interface Head { hair?: Pot; beard?: boolean; veil?: Pot; halo?: Pot; cross?: boolean; crown?: boolean }

/** Draws in a circle of radius 100, y downwards. Paths use absolute M, L, Q, C and Z. */
export class Bench {
  constructor(private readonly c: IconContext) {}

  private trace(d: string) {
    const c = this.c
    c.beginPath()
    for (const [, op, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number)
      if (op === 'M') c.moveTo(n[0], n[1])
      else if (op === 'L') for (let i = 0; i < n.length; i += 2) c.lineTo(n[i], n[i + 1])
      else if (op === 'Q') for (let i = 0; i < n.length; i += 4) c.quadraticCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3])
      else if (op === 'C') for (let i = 0; i < n.length; i += 6) c.bezierCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5])
      else c.closePath()
    }
  }
  private set(fill: string, w = LINE) {
    const c = this.c
    c.fillStyle = fill; c.fill()
    if (w) { c.strokeStyle = LEAD; c.lineWidth = w; c.stroke() }
  }
  /** One piece of glass, leaded round. */
  cut(d: string, pot: Pot, w = LINE) { this.trace(d); this.set(POT[pot], w) }
  disc(x: number, y: number, r: number, pot: Pot, w = LINE) { this.oval(x, y, r, r, pot, w) }
  oval(x: number, y: number, rx: number, ry: number, pot: Pot, w = LINE, turn = 0) { this.c.beginPath(); this.c.ellipse(x, y, rx, ry, turn, 0, TURN); this.set(POT[pot], w) }
  /** A straight rod. */
  bar(x0: number, y0: number, x1: number, y1: number, w: number, pot: Pot, lead = LINE) {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * w / 2, ny = ((x1 - x0) / l) * w / 2
    const c = this.c
    c.beginPath(); c.moveTo(x0 + nx, y0 + ny); c.lineTo(x1 + nx, y1 + ny); c.lineTo(x1 - nx, y1 - ny); c.lineTo(x0 - nx, y0 - ny); c.closePath()
    this.set(POT[pot], lead)
  }
  /** Fired brown paint: folds, features, feathers. */
  ink(d: string, w = 3) { this.trace(d); this.c.strokeStyle = PAINT; this.c.lineWidth = w; this.c.stroke() }
  /** A bent rod: lead first, glass over it. */
  cord(d: string, w: number, pot: Pot, lead = LINE) {
    this.trace(d)
    this.c.strokeStyle = LEAD; this.c.lineWidth = w + lead * 2 - 2; this.c.stroke()
    this.c.strokeStyle = POT[pot]; this.c.lineWidth = w; this.c.stroke()
  }
  dot(x: number, y: number, r = 2.6) { this.c.beginPath(); this.c.ellipse(x, y, r, r, 0, 0, TURN); this.c.fillStyle = PAINT; this.c.fill() }
  /** Draws again, moved, turned and scaled. */
  at(x: number, y: number, draw: () => void, turn = 0, sx = 1, sy = sx) { const c = this.c; c.save(); c.translate(x, y); c.rotate(turn); c.scale(sx, sy); draw(); c.restore() }
  /** Left and right alike. */
  both(draw: () => void) { draw(); this.at(0, 0, draw, 0, -1, 1) }
  star(x: number, y: number, r: number, n: number, pot: Pot, w = LINE, inner = 0.42) {
    let d = ''
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - HALF, q = i % 2 ? r * inner : r; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(2)} ${(y + Math.sin(a) * q).toFixed(2)}` }
    this.cut(d + 'Z', pot, w)
  }

  /** The round panel: a jewelled border and a ground cut into wedges so that no pane is too large to lead. */
  ground(pot: Pot, rim: Pot, bead: Pot = 'gold') {
    const c = this.c, n = 16
    c.lineJoin = 'round'; c.lineCap = 'round'
    c.beginPath(); c.ellipse(0, 0, 100, 100, 0, 0, TURN); c.clip()
    c.fillStyle = LEAD; c.fillRect(-100, -100, 200, 200)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TURN, b = ((k + 1) / n) * TURN
      c.beginPath(); c.arc(0, 0, 98, a, b); c.arc(0, 0, 87, b, a, true); c.closePath()
      this.set(k % 2 ? POT[bead] : POT[rim], 3)
    }
    for (let k = 0; k < 8; k++) {
      const a = ((k - 0.5) / 8) * TURN, b = ((k + 0.5) / 8) * TURN
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 85, a, b); c.closePath()
      this.set(tint(POT[pot], [1, 0.8, 1.12, 0.88][k % 4]), 2.6)
    }
    c.beginPath(); c.ellipse(0, 0, 86, 86, 0, 0, TURN); c.clip()
  }

  halo(x: number, y: number, r: number, pot: Pot = 'gold', cross = false) {
    this.disc(x, y, r, pot)
    if (cross) for (const a of [-HALF, 0, Math.PI]) this.bar(x, y, x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1), r * 0.36, 'ruby', 3)
  }
  /** A face about 2s tall. */
  head(x: number, y: number, s: number, o: Head = {}) {
    if (o.halo) this.halo(x, y - s * 0.1, s * 1.75, o.halo, o.cross)
    this.at(x, y, () => {
      const hair = o.veil ?? o.hair ?? 'brown'
      if (o.veil) this.cut('M-20 34 C-30 10 -26 -24 0 -25 C26 -24 30 10 20 34 Z', hair, LINE * 20 / s)
      else this.cut('M-19 14 C-25 -8 -18 -25 0 -25 C18 -25 25 -8 19 14 Z', hair, LINE * 20 / s)
      this.oval(0, 1, 13.5, 18, 'flesh', LINE * 0.7 * 20 / s)
      if (o.beard) this.cut('M-14 5 C-13 24 -5 30 0 32 C5 30 13 24 14 5 C9 13 5 11 0 11 C-5 11 -9 13 -14 5 Z', hair, 3)
      this.dot(-5.5, -2, 2.4); this.dot(5.5, -2, 2.4)
      this.ink('M-10 -7 Q-5.5 -10 -1.5 -7 L-1.5 6 L1.5 6 M10 -7 Q5.5 -10 1.5 -7 M-4 12 Q0 14 4 12', 2)
      if (o.crown) this.cut('M-20 -16 L-23 -38 L-11 -28 L0 -42 L11 -28 L23 -38 L20 -16 Z', 'gold', LINE * 20 / s)
    }, 0, s / 20)
  }
  /** A raised wing, root at the origin, tip up and to the right. */
  wing(pot: Pot = 'white', tip: Pot = 'ruby') {
    this.cut('M0 0 C2 -30 18 -58 42 -66 C48 -44 48 -18 40 4 C32 22 14 26 0 18 Z', pot)
    this.cut('M0 0 C2 -22 12 -42 28 -56 C30 -36 24 -10 0 18 Z', tip, 4)
    this.ink('M27 -28 L44 -40 M24 -12 L45 -18 M17 3 L42 0', 3)
  }
  book(x: number, y: number, w: number, h: number, pot: Pot = 'ruby') {
    this.cut(`M${x - w} ${y - h} L${x + w} ${y - h} L${x + w} ${y + h} L${x - w} ${y + h} Z`, pot)
    this.star(x, y, Math.min(w, h) * 0.72, 4, 'gold', 3)
  }
  openBook(x: number, y: number, s: number) {
    this.at(x, y, () => {
      this.cut('M0 -10 C-10 -18 -24 -18 -32 -14 L-32 14 C-24 10 -10 10 0 18 Z', 'white', LINE / s)
      this.cut('M0 -10 C10 -18 24 -18 32 -14 L32 14 C24 10 10 10 0 18 Z', 'white', LINE / s)
      this.ink('M-26 -7 L-7 -4 M-26 1 L-7 4 M26 -7 L7 -4 M26 1 L7 4', 3)
    }, 0, s)
  }
  cross(x: number, y: number, h: number, w: number, t: number, pot: Pot, up = 0.32) {
    const a = t / 2, top = y - h * up, bot = y + h * (1 - up)
    this.cut(`M${x - a} ${top} L${x + a} ${top} L${x + a} ${y - a} L${x + w} ${y - a} L${x + w} ${y + a} L${x + a} ${y + a} L${x + a} ${bot} L${x - a} ${bot} L${x - a} ${y + a} L${x - w} ${y + a} L${x - w} ${y - a} L${x - a} ${y - a} Z`, pot)
  }
  leaf(x: number, y: number, s: number, turn: number, pot: Pot = 'green') { this.at(x, y, () => { this.cut('M0 0 C-16 -8 -15 -26 0 -38 C15 -26 16 -8 0 0 Z', pot, LINE / s); this.ink('M0 -4 L0 -26', 2.5) }, turn, s) }
  /** A white lily, foot at the origin. */
  lily(s: number, pot: Pot = 'white') {
    this.cut('M0 0 C-8 -10 -13 -22 -30 -34 C-14 -38 -6 -32 0 -20 C6 -32 14 -38 30 -34 C13 -22 8 -10 0 0 Z', pot, LINE / s)
    this.cut('M0 -4 C-14 -20 -10 -38 0 -52 C10 -38 14 -20 0 -4 Z', pot, LINE / s)
  }
}

type Art = (g: Bench) => void
const deg = Math.PI / 180

const rosary = (g: Bench, r: number, n: number, pot: Pot, size: number, from = 0) => { for (let k = 0; k < n; k++) { const a = from + (k / n) * TURN - HALF; g.star(Math.cos(a) * r, Math.sin(a) * r, size, 5, pot, 3.5, 0.5) } }
const loaf = (g: Bench, x: number, y: number) => { g.oval(x, y, 20, 14, 'amber'); g.ink(`M${x - 9} ${y} L${x + 9} ${y} M${x} ${y - 7} L${x} ${y + 7}`, 3.5) }
const sword = (g: Bench) => {
  g.cut('M-7 -28 L-7 58 L0 72 L7 58 L7 -28 Z', 'steel'); g.ink('M0 -20 L0 56', 3)
  g.bar(-24, -30, 24, -30, 10, 'gold'); g.bar(0, -35, 0, -56, 9, 'ruby'); g.disc(0, -62, 9, 'gold')
}
const nail = (g: Bench) => { g.cut('M-7 -40 L7 -40 L4 26 L0 44 L-4 26 Z', 'steel'); g.cut('M-17 -52 L17 -52 L12 -38 L-12 -38 Z', 'steel') }
const chalice = (g: Bench, y: number, s: number) => g.at(0, y, () => {
  g.cut('M-7 14 L7 14 L9 36 C16 40 26 42 28 50 L-28 50 C-26 42 -16 40 -9 36 Z', 'gold', LINE / s)
  g.oval(0, 24, 13, 8, 'ruby', 4)
  g.cut('M-34 -26 L34 -26 C34 2 20 17 0 17 C-20 17 -34 2 -34 -26 Z', 'gold', LINE / s)
  g.ink('M-26 -13 L26 -13', 3)
}, 0, s)
const robe = (g: Bench, pot: Pot, mantle: Pot) => {
  g.cut('M-20 -22 C-34 -10 -36 40 -40 78 L40 78 C36 40 34 -10 20 -22 Z', pot)
  g.cut('M-20 -22 C-40 -12 -44 36 -48 74 L-24 78 C-22 40 -14 14 12 -22 Z', mantle); g.ink('M-32 66 C-31 30 -24 6 -12 -10 M8 70 L6 20 M22 70 L18 24', 3)
}

const ART = {
  'chi-rho': g => {
    g.ground('blue', 'ruby'); g.both(() => g.bar(-46, -44, 46, 50, 15, 'white')); g.cut('M-8 -70 L8 -70 C40 -72 42 -22 8 -24 L8 70 L-8 70 Z', 'gold'); g.cut('M8 -57 C24 -58 24 -37 8 -38 Z', 'blue', 5)
  },
  'alpha-omega': g => {
    g.ground('ruby', 'blue'); g.cross(0, -20, 142, 44, 14, 'gold', 0.36)
    g.cut('M-62 48 L-44 -2 L-32 -2 L-14 48 L-27 48 L-31 36 L-46 36 L-50 48 Z', 'white', 5); g.cut('M-42 25 L-38 11 L-34 25 Z', 'ruby', 3.5)
    g.cut('M14 48 L14 37 L24 37 C8 22 16 -4 38 -4 C60 -4 68 22 52 37 L62 37 L62 48 L42 48 L42 36 C54 24 50 8 38 8 C26 8 22 24 34 36 L34 48 Z', 'white', 5)
  },
  lamb: g => {
    g.ground('blue', 'ruby')
    g.bar(30, 62, 30, -72, 7, 'gold'); g.bar(18, -58, 42, -58, 7, 'gold')
    g.cut('M34 -48 L74 -42 L62 -30 L74 -16 L34 -16 Z', 'white'); g.bar(46, -45, 46, -18, 5, 'ruby', 0); g.bar(35, -32, 62, -31, 5, 'ruby', 0)
    for (const x of [-30, -14, 24, 40]) g.cut(`M${x - 6} 24 L${x + 6} 24 L${x + 4} 62 L${x - 5} 62 Z`, 'white')
    g.cut('M-44 6 C-44 -16 -14 -14 10 -13 C36 -16 56 -8 54 12 C54 32 36 38 6 36 C-24 38 -42 30 -44 6 Z', 'white')
    g.cut('M50 -2 C62 -2 64 16 58 26 C52 20 50 12 50 -2 Z', 'white')
    g.ink('M-20 4 Q-14 12 -8 4 M2 -2 Q8 6 14 -2 M22 6 Q28 14 34 6 M-6 20 Q0 28 6 20 M14 20 Q20 28 26 20 M-28 18 Q-22 26 -16 18', 3)
    g.halo(-38, -28, 27, 'gold', true)
    g.cut('M-24 -10 C-20 -34 -30 -44 -42 -42 C-54 -38 -66 -24 -68 -16 C-64 -8 -52 -12 -44 -14 C-42 -4 -40 2 -36 8 Z', 'white'); g.cut('M-32 -36 C-20 -40 -14 -30 -14 -20 C-24 -20 -30 -26 -32 -36 Z', 'white', 4); g.dot(-46, -28, 3.4)
  },
  pelican: g => {
    g.ground('ruby', 'blue')
    g.both(() => { g.cut('M8 -8 C22 -40 44 -58 72 -46 C72 -16 60 18 26 32 Z', 'white'); g.ink('M30 -20 L66 -34 M30 -4 L64 -16 M28 12 L54 4', 3) })
    g.cut('M0 -30 C26 -24 30 12 20 40 L-20 40 C-30 12 -26 -24 0 -30 Z', 'white')
    g.cut('M-6 -18 C-14 -34 -20 -66 6 -70 C30 -70 34 -44 20 -34 C28 -20 18 -4 6 0 C12 -14 10 -24 6 -32 C16 -42 16 -54 6 -54 C-2 -52 2 -34 10 -22 Z', 'white')
    g.cut('M24 -52 C28 -40 20 -20 4 -4 C4 -22 8 -36 16 -46 Z', 'gold', 4); g.dot(14, -59, 3.4)
    g.cut('M0 -4 C-8 8 -9 16 0 18 C9 16 8 8 0 -4 Z', 'ruby', 3.5); g.cut('M-10 14 C-14 22 -14 27 -10 28 C-5 27 -6 22 -10 14 Z', 'ruby', 2.5); g.cut('M10 14 C6 22 6 27 10 28 C15 27 14 22 10 14 Z', 'ruby', 2.5)
    for (const x of [-38, 0, 38]) { g.cut(`M${x - 11} 58 C${x - 14} 30 ${x + 14} 30 ${x + 11} 58 Z`, 'white', 4.5); g.cut(`M${x - 6} 36 L${x} 21 L${x + 6} 36 Z`, 'gold', 3.5); g.dot(x - 4, 43, 2.2); g.dot(x + 4, 43, 2.2) }
    g.cut('M-58 50 L58 50 C52 70 30 78 0 78 C-30 78 -52 70 -58 50 Z', 'amber'); g.ink('M-46 58 L-18 68 M-24 56 L8 70 M46 58 L18 68 M24 56 L-6 70', 3.5)
  },
  'lion-judah': g => {
    g.ground('green', 'ruby')
    g.at(0, 3, () => {
    g.cord('M46 20 C76 14 74 -18 56 -28 C48 -32 46 -44 58 -50', 8, 'gold'); g.star(60, -52, 12, 4, 'gold', 4)
    g.cut('M28 20 L50 14 L56 40 L52 60 L68 60 L68 70 L38 70 L40 46 Z', 'gold'); g.cut('M-16 20 L6 20 L2 60 L10 60 L10 70 L-18 70 Z', 'gold')
    g.cut('M-34 -6 C-10 -16 34 -14 52 0 C58 14 54 30 44 32 C16 28 -4 38 -24 34 Z', 'gold')
    g.cut('M-34 12 L-16 26 L-42 52 L-52 62 L-66 54 L-58 42 L-50 42 Z', 'gold')
    g.star(-30, -18, 42, 11, 'amber', LINE, 0.74)
    g.cut('M-46 -40 C-34 -46 -18 -44 -14 -30 C-10 -14 -20 0 -34 2 C-46 4 -58 0 -60 -10 C-60 -18 -52 -20 -50 -26 Z', 'gold'); g.dot(-38, -25, 3.8); g.dot(-56, -13, 3.6); g.ink('M-56 -4 C-48 -2 -44 -6 -40 -8', 3)
    g.cut('M-50 -46 L-54 -72 L-42 -60 L-30 -76 L-20 -60 L-6 -70 L-12 -44 C-24 -50 -38 -50 -50 -46 Z', 'white')
    }, 0, 0.9)
  },
  vine: g => {
    g.ground('blue', 'green')
    g.cord('M0 76 C-6 50 8 40 0 14 C-6 -8 4 -34 0 -62 M0 34 C-24 34 -42 24 -46 4 M0 10 C24 12 42 0 46 -18', 7, 'brown')
    for (const [x, y, a] of [[0, -46, 0], [-44, 2, -40], [46, -18, 35], [-6, -20, -75]]) g.at(x, y, () => { g.cut('M0 4 C-10 6 -20 0 -20 -8 L-28 -14 L-18 -20 L-16 -32 L-6 -26 L0 -38 L6 -26 L16 -32 L18 -20 L28 -14 L20 -8 C20 0 10 6 0 4 Z', 'green'); g.ink('M0 0 L0 -26 M0 -6 L-14 -16 M0 -6 L14 -16', 3) }, a * deg, 0.95)
    for (const [x, y] of [[-38, 30], [38, 14]]) for (const [dx, dy] of [[0, 32], [-7, 21], [8, 21], [-14, 9], [1, 9], [15, 9], [-7, -2], [8, -2]]) g.disc(x + dx, y + dy, 8.5, 'murrey', 3.5)
  },
  chalice: g => {
    g.ground('ruby', 'gold', 'white')
    g.star(0, -34, 50, 12, 'gold', 4, 0.66)
    g.disc(0, -34, 29, 'white'); g.bar(0, -52, 0, -16, 8, 'ruby', 0); g.bar(-18, -34, 18, -34, 8, 'ruby', 0); chalice(g, 26, 1)
  },
  dove: g => {
    g.ground('blue', 'white', 'ruby')
    for (const [a, l] of [[0, 72], [26, 64], [-26, 64]]) g.at(0, 8, () => g.cut(`M-3 26 L-9 ${l} L9 ${l} L3 26 Z`, 'gold', 4), a * deg)
    g.halo(0, 26, 21, 'gold', false)
    g.both(() => { g.cut('M6 0 C10 -34 36 -58 74 -42 C70 -34 74 -30 68 -24 C70 -16 64 -12 58 -10 C56 0 46 4 40 4 C32 14 16 16 6 14 Z', 'white'); g.ink('M22 -12 L66 -30 M22 -2 L56 -14 M20 6 L40 0', 3.4) })
    g.cut('M-6 -36 L-20 -70 L-7 -62 L0 -74 L7 -62 L20 -70 L6 -36 Z', 'white')
    g.cut('M0 -42 C16 -34 18 -2 10 14 C14 26 8 36 0 40 C-8 36 -14 26 -10 14 C-18 -2 -16 -34 0 -42 Z', 'white')
    g.cut('M-5 36 L5 36 L0 50 Z', 'ruby', 4); g.dot(-5, 26, 2.8); g.dot(5, 26, 2.8)
  },
  'hand-of-god': g => {
    g.ground('blue', 'gold', 'white'); g.halo(0, 4, 56, 'gold', true); g.bar(0, 4, 0, 58, 19, 'ruby', 3)
    g.cut('M-64 -84 C-34 -62 34 -62 64 -84 L46 -50 C20 -40 -20 -40 -46 -50 Z', 'white'); g.ink('M-40 -62 Q-28 -48 -14 -56 Q0 -44 14 -56 Q28 -48 40 -62', 3)
    g.cut('M-20 -48 L20 -48 L17 -22 L-17 -22 Z', 'ruby')
    g.cut('M-18 -26 L18 -26 C26 -12 25 0 24 10 L22 26 C20 32 12 32 11 26 L10 14 L9 52 C8 59 -2 59 -3 52 L-4 14 L-6 50 C-8 57 -17 56 -17 48 L-18 14 C-24 16 -36 20 -40 28 C-46 32 -52 24 -48 18 C-42 4 -28 -8 -18 -26 Z', 'flesh'); g.ink('M10 12 L10 2 M-3 14 L-3 4 M-17 14 L-14 4 M14 24 C18 26 20 24 22 20', 3)
  },
  'seven-lamps': g => {
    g.ground('deep', 'ruby')
    for (let k = -3; k <= 3; k++) { const x = k * 20, y = Math.abs(k) * 9 - 10; g.bar(x, y + 14, x, 52, 5, 'gold', 4); g.cut(`M${x - 9} ${y} L${x + 9} ${y} L${x + 6} ${y + 16} L${x - 6} ${y + 16} Z`, 'gold', 4); g.cut(`M${x} ${y - 38} C${x + 12} ${y - 18} ${x + 9} ${y - 2} ${x} ${y - 2} C${x - 9} ${y - 2} ${x - 12} ${y - 18} ${x} ${y - 38} Z`, k % 2 ? 'ruby' : 'amber', 4.5) }
    g.cut('M-62 42 L62 42 L50 58 L-50 58 Z', 'gold'); g.bar(-34, 68, 34, 68, 10, 'gold')
  },
  matthew: g => {
    g.ground('ruby', 'blue'); g.both(() => g.at(18, 12, () => g.wing('white', 'sky')))
    g.cut('M-24 4 C-44 14 -46 50 -46 78 L46 78 C46 50 44 14 24 4 Z', 'green'); g.head(0, -20, 23, { halo: 'gold', hair: 'amber' }); g.book(0, 50, 22, 19, 'blue')
  },
  mark: g => {
    g.ground('blue', 'ruby'); g.both(() => g.at(24, 14, () => g.wing('white', 'ruby'))); g.halo(0, -20, 48, 'gold')
    g.star(0, -12, 43, 13, 'amber', LINE, 0.76); g.both(() => g.disc(23, -36, 8, 'gold', 4.5))
    g.cut('M-22 -30 C-14 -42 14 -42 22 -30 C26 -14 20 -2 17 8 C12 18 -12 18 -17 8 C-20 -2 -26 -14 -22 -30 Z', 'gold')
    g.dot(-10, -20, 4); g.dot(10, -20, 4); g.cut('M-8 -6 L8 -6 L0 3 Z', 'brown', 3); g.ink('M0 2 L0 8 M-11 10 Q-4 13 0 8 Q4 13 11 10 M-18 -29 L-5 -26 L-5 -8 M18 -29 L5 -26 L5 -8', 3); g.book(0, 53, 24, 18, 'ruby')
  },
  luke: g => {
    g.ground('green', 'ruby'); g.both(() => g.at(24, 18, () => g.wing('white', 'blue'))); g.halo(0, -16, 46, 'gold')
    g.both(() => { g.cut('M12 -34 C34 -36 40 -52 32 -72 C54 -58 52 -24 16 -20 Z', 'white'); g.cut('M18 -22 C34 -30 46 -22 46 -14 C36 -6 24 -8 18 -12 Z', 'brown') })
    g.cut('M-20 -34 C-8 -40 8 -40 20 -34 C24 -14 16 0 16 14 C16 28 -16 28 -16 14 C-16 0 -24 -14 -20 -34 Z', 'brown'); g.oval(0, 14, 18, 12, 'flesh', 4.5)
    g.dot(-7, 13, 3); g.dot(7, 13, 3); g.disc(-11, -14, 5, 'white', 2.5); g.disc(11, -14, 5, 'white', 2.5); g.dot(-11, -14, 2.6); g.dot(11, -14, 2.6); g.book(0, 54, 24, 18, 'blue')
  },
  john: g => {
    g.ground('ruby', 'green'); g.halo(0, -44, 31, 'gold')
    g.both(() => { g.cut('M10 -16 C24 -44 48 -58 70 -48 C74 -26 70 4 62 30 L52 20 L46 38 L36 24 L26 36 L14 20 Z', 'amber'); g.ink('M34 -18 L62 -30 M34 -4 L64 -12 M36 12 L60 8', 3.4) })
    g.cut('M-14 24 L-22 58 L-8 50 L0 62 L8 50 L22 58 L14 24 Z', 'amber'); g.cut('M0 -26 C24 -22 26 14 14 34 L-14 34 C-26 14 -24 -22 0 -26 Z', 'gold'); g.ink('M-8 -4 Q-4 2 0 -4 Q4 2 8 -4 M-8 10 Q-4 16 0 10 Q4 16 8 10', 3)
    g.cut('M-12 -16 C-18 -46 -10 -62 6 -62 C18 -61 22 -54 24 -48 C34 -46 36 -36 30 -30 C26 -38 20 -38 14 -36 C10 -28 12 -22 14 -16 Z', 'gold'); g.cut('M20 -52 C34 -52 40 -38 32 -28 C30 -36 24 -38 16 -38 Z', 'white', 4); g.dot(9, -49, 4); g.book(0, 60, 26, 14, 'blue')
  },
  keys: g => {
    g.ground('ruby', 'blue')
    const key = (pot: Pot) => { g.bar(0, -30, 0, 58, 10, pot); g.cut('M4 30 L28 30 L28 40 L20 40 L20 46 L28 46 L28 58 L4 58 Z', pot); g.disc(0, -46, 21, pot); g.disc(0, -46, 9, 'ruby', 4.5); g.bar(-10, -22, 10, -22, 8, pot, 4) }
    g.at(0, 4, () => key('white'), -38 * deg); g.at(0, 4, () => key('gold'), 38 * deg, -1, 1)
  },
  ark: g => {
    g.ground('sky', 'blue')
    g.cut('M-34 -12 L34 -12 L34 24 L-34 24 Z', 'amber'); g.cut('M-46 -10 L-26 -38 L26 -38 L46 -10 Z', 'ruby'); g.ink('M-26 -20 L26 -20 M-20 -29 L20 -29', 3); g.cut('M-8 22 L-8 4 C-6 -4 6 -4 8 4 L8 22 Z', 'deep', 4.5); g.disc(-22, 6, 5.5, 'deep', 4); g.disc(22, 6, 5.5, 'deep', 4)
    g.cut('M-72 8 C-60 18 -44 22 0 22 C44 22 60 18 72 8 C68 40 52 56 30 58 L-30 58 C-52 56 -68 40 -72 8 Z', 'brown'); g.ink('M-62 30 C-40 36 40 36 62 30 M-52 44 C-30 48 30 48 52 44', 3)
    g.cut('M-84 50 Q-70 36 -56 50 Q-42 36 -28 50 Q-14 36 0 50 Q14 36 28 50 Q42 36 56 50 Q70 36 84 50 L60 86 L-60 86 Z', 'blue'); g.ink('M-56 66 Q-42 54 -28 66 Q-14 54 0 66 Q14 54 28 66 Q42 54 56 66', 3.5)
    g.at(8, -56, () => { g.cut('M-26 -2 C-18 -12 -8 -8 0 -4 L22 -8 L16 6 C6 14 -10 12 -16 4 Z', 'white', 4.5); g.cut('M-2 -4 C2 -18 14 -22 22 -20 C20 -8 12 0 4 2 Z', 'white', 4); g.dot(-16, -3, 2.4); g.leaf(-24, 2, 0.5, -100 * deg) })
  },
  'star-of-jacob': g => {
    g.ground('deep', 'gold', 'white'); g.star(0, -10, 62, 8, 'gold', LINE, 0.36); g.star(0, -10, 32, 8, 'white', 4, 0.5); g.disc(0, -10, 9, 'ruby', 4)
    g.cut('M-84 60 C-50 44 -20 56 0 52 C24 48 54 44 84 60 L60 90 L-60 90 Z', 'green')
  },
  lily: g => {
    g.ground('blue', 'white', 'ruby'); g.cord('M0 80 C4 50 -4 20 0 -10 M0 40 C-20 30 -34 18 -38 2 M0 26 C20 20 34 6 38 -10', 6, 'green')
    g.leaf(-2, 66, 1, -65 * deg); g.leaf(2, 66, 1, 65 * deg); g.at(0, -6, () => g.lily(1.25), 0, 1.25); g.at(-38, 8, () => g.lily(0.85), -22 * deg, 0.85); g.at(38, -4, () => g.lily(0.85), 22 * deg, 0.85)
    g.cut('M-4 -26 L0 -48 L4 -26 Z', 'gold', 3)
  },
  garden: g => {
    g.ground('sky', 'ruby'); g.oval(0, 14, 62, 44, 'green')
    g.cord('M0 28 L0 -34', 7, 'brown'); g.disc(0, -40, 26, 'green'); for (const [x, y] of [[0, -54], [-14, -42], [14, -42], [0, -30]]) g.disc(x, y, 6.5, 'ruby', 3)
    for (const [x, y] of [[-38, 6], [38, 6], [-22, 22], [22, 22]]) { g.disc(x, y, 9, 'white', 4); g.dot(x, y, 3) }
    g.cut('M-76 16 L-64 16 L-64 26 L-52 26 L-52 18 L-40 18 L-40 30 L-28 30 L-28 22 L-18 22 L-18 66 L-50 66 C-64 56 -76 40 -76 16 Z', 'white'); g.cut('M76 16 L64 16 L64 26 L52 26 L52 18 L40 18 L40 30 L28 30 L28 22 L18 22 L18 66 L50 66 C64 56 76 40 76 16 Z', 'white')
    g.ink('M-66 40 L-22 40 M-58 53 L-22 53 M66 40 L22 40 M58 53 L22 53', 3); g.cut('M-22 72 L-22 26 C-18 6 18 6 22 26 L22 72 Z', 'gold'); g.cut('M-12 72 L-12 34 C-8 22 8 22 12 34 L12 72 Z', 'brown', 5); g.ink('M0 28 L0 70', 3)
  },
  'twelve-stars': g => {
    g.ground('blue', 'gold', 'white'); g.star(0, 2, 54, 16, 'ruby', 4, 0.8); g.head(0, 6, 23, { veil: 'white', crown: true })
    rosary(g, 69, 12, 'gold', 14)
  },
  maria: g => {
    g.ground('blue', 'ruby', 'white'); g.cut('M-52 58 L-52 -14 L-34 -14 L0 28 L34 -14 L52 -14 L52 58 L34 58 L34 14 L0 54 L-34 14 L-34 58 Z', 'white')
    g.cut('M-38 -24 L-46 -62 L-22 -46 L0 -72 L22 -46 L46 -62 L38 -24 Z', 'gold'); g.disc(0, -36, 6, 'ruby', 3); g.disc(-22, -34, 5, 'green', 3); g.disc(22, -34, 5, 'green', 3); g.star(0, 68, 11, 5, 'gold', 4)
  },
  thorns: g => {
    g.ground('blue', 'ruby', 'white')
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TURN, out = k % 3 !== 2, r0 = out ? 50 : 42, r1 = out ? 80 : 16, t = a + (k % 3 === 0 ? -0.14 : 0.14), h = 0.1
      g.cut(`M${Math.cos(a - h) * r0} ${Math.sin(a - h) * r0} L${Math.cos(t) * r1} ${Math.sin(t) * r1} L${Math.cos(a + h) * r0} ${Math.sin(a + h) * r0} Z`, 'gold', 3)
    }
    const plait = (from: number) => { let d = ''; for (let i = 0; i <= 144; i++) { const a = (i / 144) * TURN, r = 47 + Math.sin(a * 9 + from) * 6; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}` } return d }
    g.cord(plait(0), 11, 'green', 4); g.cord(plait(Math.PI), 9, 'amber', 3.5)
  },
  scourges: g => {
    g.ground('green', 'ruby'); g.cut('M-15 -58 L15 -58 L13 56 L-13 56 Z', 'white'); g.cut('M-24 -72 L24 -72 L17 -56 L-17 -56 Z', 'gold'); g.cut('M-19 54 L19 54 L28 72 L-28 72 Z', 'gold')
    g.both(() => { for (const [x, y] of [[72, -10], [68, -34], [52, -54]]) { g.cord(`M34 6 Q${x - 22} ${y - 8} ${x} ${y}`, 4, 'ruby', 4); g.disc(x, y, 5, 'gold', 3.5) } })
    g.bar(-44, 56, 34, 2, 12, 'ruby', 4.5); g.bar(44, 56, -34, 2, 12, 'ruby', 4.5); g.cut('M-17 14 L17 26 L16 36 L-16 24 Z', 'amber', 4.5)
  },
  nails: g => { g.ground('ruby', 'blue'); g.at(-34, 4, () => nail(g), -24 * deg, 1.2); g.at(34, 4, () => nail(g), 24 * deg, 1.2); g.at(0, 4, () => nail(g), 0, 1.25) },
  'lance-sponge': g => {
    g.ground('blue', 'ruby', 'white'); g.cross(0, -26, 150, 48, 17, 'amber', 0.28)
    g.bar(-50, 62, 46, -46, 10, 'ruby', 4.5); g.cut('M36 -46 L46 -34 L66 -66 Z', 'steel'); g.bar(50, 62, -40, -40, 10, 'ruby', 4.5); g.disc(-46, -46, 16, 'gold'); g.dot(-50, -50, 2.8); g.dot(-42, -44, 2.8); g.dot(-48, -39, 2.8)
    g.disc(0, -26, 17, 'green', 5); g.disc(0, -26, 8, 'amber', 4)
  },
  andrew: g => { g.ground('blue', 'gold', 'white'); g.bar(-50, -56, 50, 56, 19, 'ruby'); g.bar(50, -56, -50, 56, 19, 'ruby'); g.at(0, 0, () => { g.cut('M-28 0 C-14 -14 10 -14 22 0 L36 -11 L36 11 L22 0 C10 14 -14 14 -28 0 Z', 'white'); g.dot(-16, -2, 3.2); g.ink('M-7 -8 Q-3 0 -7 8', 3) }) },
  'james-great': g => {
    g.ground('ruby', 'blue'); g.bar(-46, 62, 46, -58, 8, 'amber'); g.disc(48, -60, 9, 'gold')
    g.cut('M-16 46 L16 46 L22 60 L-22 60 Z', 'white'); let d = 'M-14 50 L-56 8'
    for (let k = 0; k < 7; k++) { const a = Math.PI + ((k + 0.5) / 7) * Math.PI, b = Math.PI + ((k + 1) / 7) * Math.PI; d += ` Q${(Math.cos(a) * 70).toFixed(1)} ${(8 + Math.sin(a) * 66).toFixed(1)} ${(Math.cos(b) * 56).toFixed(1)} ${(8 + Math.sin(b) * 54).toFixed(1)}` }
    g.cut(d + ' L14 50 Z', 'white'); for (let k = 1; k < 7; k++) { const a = Math.PI + (k / 7) * Math.PI; g.ink(`M${Math.cos(a) * 8} 44 L${Math.cos(a) * 52} ${8 + Math.sin(a) * 50}`, 4) }
  },
  'john-apostle': g => { g.ground('green', 'gold', 'white'); chalice(g, 14, 1.25); g.cord('M0 -20 C-26 -26 -22 -44 0 -44 C22 -44 24 -62 4 -64', 9, 'murrey'); g.cut('M12 -74 C-4 -78 -16 -70 -20 -60 C-10 -54 4 -54 12 -56 Z', 'murrey'); g.dot(-4, -66, 2.8); g.ink('M-20 -60 L-32 -58', 3) },
  philip: g => { g.ground('ruby', 'green'); g.cross(0, -34, 150, 34, 13, 'gold', 0.22); loaf(g, -42, 14); loaf(g, 42, 14); loaf(g, -32, 46); loaf(g, 32, 46); loaf(g, 0, 32) },
  bartholomew: g => {
    g.ground('blue', 'ruby')
    const knife = () => { g.cut('M-9 14 L-9 -48 C-6 -62 6 -70 13 -72 C19 -40 17 -8 11 14 Z', 'steel'); g.ink('M8 -54 L6 6', 3); g.bar(-13, 17, 15, 17, 9, 'gold'); g.cut('M-8 22 L10 22 L12 62 C6 68 -6 68 -10 62 Z', 'ruby') }
    g.at(-10, 6, knife, -32 * deg); g.at(10, 6, knife, 32 * deg, -1, 1)
  },
  thomas: g => { g.ground('ruby', 'blue'); g.cut('M-50 -46 L-32 -46 L-32 40 L50 40 L50 58 L-50 58 Z', 'gold'); g.ink('M-42 -30 L-34 -30 M-42 -12 L-34 -12 M-42 6 L-34 6 M-42 24 L-34 24 M-14 48 L-14 42 M4 48 L4 42 M22 48 L22 42 M38 48 L38 42', 3); g.bar(-44, 70, 38, -34, 8, 'brown'); g.cut('M26 -36 L46 -20 L62 -66 Z', 'steel'); g.ink('M37 -29 L55 -56', 3) },
  'matthew-apostle': g => {
    g.ground('green', 'ruby'); g.cord('M-22 -22 C-44 -66 44 -66 22 -22', 7, 'gold'); g.cut('M-24 -26 L24 -26 C30 -8 54 8 52 34 C50 58 28 64 0 64 C-28 64 -50 58 -52 34 C-54 8 -30 -8 -24 -26 Z', 'brown'); g.bar(-27, -20, 27, -20, 11, 'ruby')
    for (const [x, y] of [[0, 14], [-20, 36], [20, 36]]) { g.disc(x, y, 12.5, 'gold', 4.5); g.ink(`M${x - 6} ${y} L${x + 6} ${y} M${x} ${y - 6} L${x} ${y + 6}`, 3) }
  },
  'james-less': g => { g.ground('blue', 'green', 'white'); g.at(0, 0, () => { g.cut('M-6 -10 L6 -10 L7 64 L-7 64 Z', 'amber'); g.cut('M-8 -6 C-20 -20 -24 -52 -16 -68 C-8 -76 8 -76 16 -68 C24 -52 20 -20 8 -6 Z', 'amber'); g.ink('M-6 -24 L-9 -56 M6 -24 L9 -56', 3) }, 34 * deg); g.openBook(-16, 24, 1.15) },
  simon: g => {
    g.ground('ruby', 'gold', 'white'); g.at(0, 0, () => {
      let d = 'M-46 -13 L62 -8 L62 6'; for (let k = 0; k < 9; k++) d += ` L${56 - k * 12} ${19 + k * 0.5} L${50 - k * 12} 8`
      g.cut(d + ' L-46 16 Z', 'steel'); g.cut('M-42 -20 C-62 -26 -76 -14 -74 4 C-72 20 -58 26 -42 22 Z', 'amber'); g.oval(-58, 1, 7, 9, 'ruby', 4.5)
    }, -42 * deg); g.at(-30, -36, () => { g.cut('M-28 0 C-14 -15 10 -15 22 0 L36 -11 L36 11 L22 0 C10 15 -14 15 -28 0 Z', 'white'); g.dot(-15, -2, 3) }, 0, 0.9)
  },
  jude: g => { g.ground('green', 'blue'); g.bar(0, 76, 0, -40, 9, 'brown'); g.cut('M-6 -42 L0 -78 L6 -42 Z', 'steel'); g.cut('M4 -40 L18 -40 C28 -50 40 -50 46 -48 C40 -30 40 -14 48 4 C36 2 26 0 18 -10 L4 -10 Z', 'steel'); g.cut('M-4 -36 L-34 -28 L-4 -16 Z', 'steel'); g.openBook(0, 34, 1.2) },
  matthias: g => {
    g.ground('blue', 'gold', 'white')
    const axe = () => { g.bar(0, 66, 0, -58, 10, 'amber'); g.cut('M-8 -46 L14 -46 C26 -48 38 -58 46 -64 C54 -42 54 -18 46 2 C38 -8 26 -18 14 -20 L-8 -20 Z', 'steel'); g.ink('M40 -50 C45 -36 45 -22 40 -10', 3) }
    g.at(-14, 2, axe, 20 * deg, 1.15)
  },
  paul: g => { g.ground('ruby', 'green'); g.openBook(0, 26, 1.6); g.at(0, 2, () => sword(g), 0, 1.05) },
  majesty: g => {
    g.ground('ruby', 'gold', 'white')
    g.at(0, 0, () => {
    g.cut('M0 -86 C62 -50 62 50 0 86 C-62 50 -62 -50 0 -86 Z', 'blue')
    g.both(() => g.star(62, -34, 11, 6, 'gold', 4)); g.both(() => g.star(62, 34, 11, 6, 'gold', 4))
    g.cord('M-42 34 Q0 22 42 34', 9, 'gold')
    g.cut('M-20 -16 C-36 -4 -34 22 -38 40 L-22 74 L22 74 L38 40 C34 22 36 -4 20 -16 Z', 'murrey'); g.cut('M-20 -16 C-34 -4 -34 24 -38 42 L38 42 C24 20 6 6 -4 -16 Z', 'gold', 4.5); g.ink('M-26 32 C-22 14 -18 4 -14 -6 M-12 70 L-12 48 M12 70 L12 48', 3)
    g.cut('M-26 6 L-46 -14 L-46 -34 L-38 -34 L-34 -18 L-20 -6 Z', 'flesh', 4.5); g.book(28, 12, 12, 15, 'ruby'); g.head(0, -38, 18, { halo: 'gold', cross: true, beard: true })
    }, 0, 0.95)
  },
  crucifixion: g => {
    g.ground('blue', 'ruby')
    g.at(0, 1, () => {
    g.cross(0, -34, 160, 66, 15, 'green', 0.28)
    g.cut('M-8 -34 C-24 -28 -48 -42 -64 -42 L-64 -32 C-46 -30 -26 -14 -16 -8 L-14 18 L-10 58 L10 58 L14 18 L16 -8 C26 -14 46 -30 64 -32 L64 -42 C48 -42 24 -28 8 -34 Z', 'flesh', 4.5); g.ink('M-9 -12 Q0 -6 9 -12 M-8 0 L8 0 M0 34 L0 56', 3); for (const [x, y] of [[-58, -37], [58, -37], [0, 52], [-9, 1]]) g.disc(x, y, 3.4, 'ruby', 1.5); g.cut('M-17 10 L17 10 L20 34 C8 30 -4 36 -16 32 Z', 'white', 4.5); g.head(-4, -44, 14, { halo: 'gold', cross: true, beard: true })
    g.at(-46, 34, () => { robe(g, 'blue', 'white'); g.head(0, -34, 20, { halo: 'gold', veil: 'white' }) }, 6 * deg, 0.56); g.at(46, 34, () => { robe(g, 'ruby', 'gold'); g.head(0, -34, 20, { halo: 'gold', hair: 'amber' }) }, -6 * deg, -0.56, 0.56)
    }, 0, 0.95)
  },
  'virgin-child': g => {
    g.ground('ruby', 'blue')
    g.at(0, 3, () => {
    g.cut('M-54 74 L-54 -6 L-42 -18 L42 -18 L54 -6 L54 74 Z', 'gold'); g.cut('M-28 -14 C-50 6 -46 50 -48 80 L48 80 C46 50 50 6 28 -14 Z', 'sky'); g.ink('M-36 70 C-34 40 -32 26 -24 10 M36 70 C34 40 32 26 24 10', 3.4)
    g.cut('M-18 8 L18 8 C24 30 22 56 20 74 L-20 74 C-22 56 -24 30 -18 8 Z', 'green', 4.5); g.head(0, 14, 13, { halo: 'white', cross: true, hair: 'amber' }); g.ink('M0 40 L0 66 M-9 44 L-10 66 M9 44 L10 66', 3); g.cut('M-34 44 L-16 38 L-14 48 L-32 56 Z', 'flesh', 4); g.cut('M34 44 L16 38 L14 48 L32 56 Z', 'flesh', 4); g.head(0, -40, 20, { halo: 'gold', veil: 'sky', crown: true })
    }, 0, 0.93)
  },
  annunciation: g => {
    g.ground('blue', 'ruby', 'white'); g.at(-24, 6, () => g.wing('white', 'green'), -12 * deg, -0.95, 0.95)
    g.at(-32, 20, () => { robe(g, 'white', 'ruby'); g.cut('M16 -6 L48 -24 L52 -15 L20 10 Z', 'ruby', 6); g.disc(54, -23, 7, 'flesh', 5); g.head(2, -38, 22, { halo: 'gold', hair: 'amber' }) }, 0, 0.72)
    g.at(38, 20, () => { robe(g, 'gold', 'green'); g.head(-2, -38, 22, { halo: 'gold', veil: 'white' }) }, 0, -0.72, 0.72)
    g.cut('M-4 78 L-9 56 L13 56 L8 78 Z', 'gold', 4.5); g.cord('M2 56 L2 30', 4, 'green', 4); g.at(2, 36, () => g.lily(0.62), 0, 0.62); g.bar(1, -46, 1, -14, 6, 'gold', 3.5)
    g.at(1, -58, () => { g.both(() => g.cut('M3 2 C8 -14 22 -20 36 -12 C32 -2 20 8 3 8 Z', 'white', 4.5)); g.cut('M0 -18 C10 -8 8 8 0 18 C-8 8 -10 -8 0 -18 Z', 'white', 4.5) })
  },
  jesse: g => {
    g.ground('blue', 'ruby'); g.cord('M0 48 L0 -20', 8, 'green'); g.both(() => { g.cord('M0 34 C34 38 60 22 58 -2 C56 -22 32 -22 32 -4', 6, 'green'); g.leaf(56, 4, 0.75, 60 * deg); g.leaf(44, -18, 0.75, 15 * deg); g.disc(32, 0, 10, 'ruby', 4.5) })
    g.cut('M-24 26 C-34 6 -26 -12 -12 -20 L12 -20 C26 -12 34 6 24 26 Z', 'murrey'); g.ink('M-10 22 L-7 -2 M10 22 L7 -2', 3); g.head(0, -38, 18, { halo: 'gold', cross: true, beard: true })
    g.cut('M-74 64 L-66 44 C-30 38 30 40 72 58 L70 74 L-64 76 Z', 'gold'); g.cut('M-34 46 C-10 36 40 40 68 58 L62 68 C30 62 -10 66 -36 66 Z', 'ruby', 4.5); g.head(-50, 50, 14, { hair: 'white', beard: true })
  },
  michael: g => {
    g.ground('sky', 'ruby'); g.both(() => g.at(14, -4, () => g.wing('gold', 'ruby')))
    g.cut('M-34 40 C-14 62 10 60 26 48 C44 36 62 44 60 26 C76 40 68 68 40 70 C10 84 -24 78 -40 62 Z', 'green'); g.ink('M-14 62 Q-6 56 2 64 M16 66 Q24 58 32 62', 3)
    g.cut('M-26 48 C-30 30 -50 24 -60 34 L-80 40 L-66 48 L-80 58 C-66 66 -46 66 -34 62 Z', 'green'); g.cut('M-46 32 L-40 14 L-32 38 Z', 'green', 4); g.dot(-54, 40, 3.8)
    g.cut('M-18 -20 C-28 -4 -22 24 -28 50 L28 50 C22 24 28 -4 18 -20 Z', 'white'); g.cut('M-19 -16 L19 -16 L18 14 L-18 14 Z', 'blue', 4.5); g.ink('M-10 46 L-8 20 M8 46 L7 20', 3)
    g.bar(40, -64, -54, 46, 7, 'gold', 4.5); g.cut('M12 -10 L34 -10 L34 8 C32 18 26 24 23 26 C18 22 12 18 12 8 Z', 'ruby', 4.5); g.bar(23, -7, 23, 20, 5, 'white', 0); g.bar(14, 3, 32, 3, 5, 'white', 0); g.disc(2, -18, 6, 'flesh', 4); g.head(0, -42, 17, { halo: 'gold', hair: 'amber' })
  },
  'censing-angel': g => {
    g.ground('ruby', 'blue'); g.at(-24, 8, () => g.wing('white', 'sky'), -8 * deg, -1.1, 1.1)
    g.at(-20, 22, () => { robe(g, 'white', 'green'); g.cut('M14 -8 L46 -34 L54 -26 L20 14 Z', 'green', 6); g.disc(56, -34, 8, 'flesh', 5); g.head(0, -40, 23, { halo: 'gold', hair: 'amber' }) }, 0, 0.85)
    g.cord('M28 -8 L44 24', 2.5, 'gold', 3); g.at(46, 38, () => { g.cut('M-15 -4 C-13 -20 13 -20 15 -4 Z', 'gold', 5); g.cut('M-15 -2 L15 -2 C13 16 -13 16 -15 -2 Z', 'amber', 5); g.bar(-9, 17, 9, 17, 5, 'gold', 4) }, -16 * deg)
    g.cord('M54 14 C70 2 46 -8 60 -22 C68 -32 54 -40 58 -48', 6, 'white', 4)
  },
} satisfies Record<string, Art>

export type IconId = keyof typeof ART

/** Paints one medallion, centred on 0,0 in radius r. Leaves the context as it found it. */
export function paintIcon(ctx: IconContext, id: IconId, r: number) {
  ctx.save()
  ctx.scale(r / 100, r / 100)
  ART[id](new Bench(ctx))
  // The lead that joins the picture to its border goes on last.
  ctx.beginPath(); ctx.ellipse(0, 0, 86, 86, 0, 0, TURN); ctx.strokeStyle = LEAD; ctx.lineWidth = 5; ctx.stroke()
  ctx.restore()
}

export const ICON_IDS = Object.keys(ART) as IconId[]
