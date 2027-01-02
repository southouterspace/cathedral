import type { BayDesign } from '../model/params'
import type { P2 } from '../build/mesh'
import type { TraceryPlan } from '../build/shapes'
import { climb, hubOf, LEAF, petal, SHEET } from '../model/glazing'
import { Bench, POT, type Pot } from './iconBench'
import { iconById } from './icons'
import { clearOf, evenly, inside, pointsOf, raysOf, roundIn, roundsOf, type Disc } from './leading'

export const GW = SHEET, GH = SHEET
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
  // One leaf alone, for the lobes of the stone. What lies round it is the ground it is set in.
  const leaves = C.leaf.map((pot, i) => tile(`leaf${i}`, b => b.at(0, 92, () => leaf(b, pot, 184, 84))))
  return { quarries, bosses, edges, leaves }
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
  // The bench is laid out in points of the sheet, so that a lead is as thick across as along.
  const U = Math.sqrt(sx * sy), bench = new Bench(g, `${kind}${seed}`), C = COLOURS[kind], grey = kind === 'grisaille'
  const onBench = (draw: () => void) => { g.save(); g.translate(X(0), Y(0)); g.scale(sx / U, sy / U); g.lineJoin = 'round'; g.lineCap = 'round'; draw(); g.restore() }, at = (x: number, y: number): P2 => [x * U, -y * U]
  const trace = (p: readonly P2[], shut = true) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * U, -y * U) : g.moveTo(x * U, -y * U))); if (shut) g.closePath() }
  /** Lead is under a centimetre wide and iron about three. Neither may be lost between two points of the sheet. */
  const CAME = Math.max(1.25, 0.009 * U), IRON = Math.max(2.2, 0.032 * U)
  let shown = 0
  /** The next picture, in a round panel. `legible` is the room the stone gives it, by which pictures are counted. */
  const picture = (x: number, y: number, r: number, legible = r) => {
    if (legible * Math.min(sx, sy) < 16) return false
    const id = pictures[shown], icon = id === LEAF ? undefined : iconById(id), size = Math.min(512, 2 * r * Math.max(sx, sy)); if (!icon) { if (id === LEAF) shown++; return false }
    const px = size <= 128 ? 128 : size <= 256 ? 256 : 512, came = Math.min(1, Math.max(0.5, (CAME * 1.15 * 100) / (r * U) / 2.8)), key = `${id} ${px} ${came.toFixed(1)}`; shown++
    let c = PAINTED.get(key)
    if (!c) { c = new OffscreenCanvas(px, px); const q = c.getContext('2d')!; q.translate(px / 2, px / 2); icon.paint(q, px / 2, came); if (PAINTED.size > 60) PAINTED.delete(PAINTED.keys().next().value!); PAINTED.set(key, c) }
    put(c, x, y, r); return true
  }
  const rosette = (x: number, y: number, r: number, i = 0) => put(S.bosses[i % S.bosses.length], x, y, r)
  const ring = (d: Disc, wide: number) => onBench(() => { g.beginPath(); g.arc(d.x * U, -d.y * U, d.r * U, 0, Math.PI * 2); g.strokeStyle = LEAD; g.lineWidth = wide; g.stroke() })
  const rod = (x0: number, y0: number, x1: number, y1: number, wide = IRON) => onBench(() => { trace([[x0, y0], [x1, y1]], false); g.strokeStyle = LEAD; g.lineWidth = wide; g.stroke() })

  /** A net of quarries over one opening, square with its own axis. */
  const net = (h: readonly P2[], turn: number, cx: number, d: number) => {
    const c = Math.cos(turn), q = Math.sin(turn), p = h.map(([x, y]): P2 => [(x - cx) * c - (y - plan.spring) * q, (x - cx) * q + (y - plan.spring) * c]), y0 = Math.min(...p.map(a => a[1])), y1 = Math.max(...p.map(a => a[1])), w = Math.max(...p.map(a => Math.abs(a[0]))), n = Math.max(1, Math.round(w / d)), dx = w / n, dy = dx * 1.25
    g.save(); g.translate(X(cx), Y(plan.spring)); g.scale(sx, sy); g.rotate(turn)
    for (let j = -1; j * dy * 0.5 < y1 - y0 + dy; j++) for (let i = -n - 1; i <= n; i++) g.drawImage(pick(S.quarries), (i + (j % 2 ? 0.5 : 0)) * dx, -(y0 + (j + 1) * dy * 0.5), dx, dy)
    g.restore()
  }
  /** The ground of an opening in the tracery: panes about the middle, with a lead to every point of the stone. */
  const ground = (o: P2[], c: Disc, tips: number[], pots: Pot[], wide: number) => onBench(() => {
    const far = Math.max(...o.map(p => Math.hypot(p[0] - c.x, p[1] - c.y))) * 1.05, rays = raysOf(c, o, tips, wide), held = tips.length ? new Set(tips.map(i => ((Math.atan2(o[i][1] - c.y, o[i][0] - c.x) + Math.PI * 2) % (Math.PI * 2)).toFixed(2))) : new Set<string>()
    let r = c.r * 0.96; for (let k = 0; r < far && k < 14; k++) {
      const to = k > 12 ? far : r + wide * (1 + k * 0.1)
      // Leads that only part two panes do not run on into the next round, as no glazier wants four to meet.
      const turn = rays.map(a => (held.has((a % (Math.PI * 2)).toFixed(2)) ? a : a + ((rnd() - 0.5) * 0.35 + (k % 2 ? 0.5 : 0)) * (wide / Math.max(r, wide))))
      turn.forEach((a, i) => { const b = i + 1 < turn.length ? turn[i + 1] : turn[0] + Math.PI * 2, n = 5, arc = (q: number, back: boolean) => Array.from({ length: n + 1 }, (_, j) => { const t = a + ((b - a) * (back ? n - j : j)) / n; return at(c.x + Math.cos(t) * q, c.y + Math.sin(t) * q) }); bench.pane([...arc(to, false), ...arc(r, true)], pick(pots), CAME, 0.28) })
      r = to
    }
  })
  /** A border that follows the stone: a fillet of colour within a fillet of pearls, each cut in short lengths. */
  const border = (o: P2[], tips: number[], deep: number) => onBench(() => {
    const [colour, pale] = [grey ? 'green' : pick(C.field), 'white'] as Pot[], n = o.length, outer = deep * 0.46, stroke = (w: number, hue: string) => { trace(o); g.strokeStyle = hue; g.lineWidth = w; g.stroke() }
    // What is drawn on the edge shows only its inner half, so each fillet keeps its width round every lobe.
    stroke(deep * 2 * U + CAME, LEAD); stroke(deep * 2 * U - CAME, POT[colour]); stroke(outer * 2 * U + CAME, LEAD); stroke(outer * 2 * U - CAME, POT[pale])
    const inward = (i: number): P2 => { const a = o[(i + n - 1) % n], b = o[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
    const long = [0]; for (let i = 0; i < n; i++) long.push(long[i] + Math.hypot(o[(i + 1) % n][0] - o[i][0], o[(i + 1) % n][1] - o[i][1]))
    const marks = tips.length ? [...tips] : [0], cuts = marks.flatMap((a, i) => { const from = long[a], to = i + 1 < marks.length ? long[marks[i + 1]] : long[marks[0]] + long[n], k = Math.max(1, Math.round((to - from) / (deep * 2.6))); return Array.from({ length: k }, (_, j) => from + ((to - from) * (j + (j ? (rnd() - 0.5) * 0.3 : 0))) / k) }), place = (v: number) => { const q = v % long[n]; let i = long.findIndex(x => x > q) - 1; if (i < 0) i = 0; return i % n }
    cuts.forEach((v, i) => {
      const a = place(v), to = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + long[n], b = place(to - 1e-6), p: P2[] = [], q: P2[] = []; for (let k = a, c = 0; c <= n; k = (k + 1) % n, c++) { const u = inward(k); p.push(at(...o[k])); q.push(at(o[k][0] + u[0] * deep, o[k][1] + u[1] * deep)); if (k === b) break }
      // No two lengths are quite of one tone.
      const t = rnd(); g.beginPath(); [...p, ...q.reverse()].forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.globalAlpha = Math.abs(t - 0.5) * (t < 0.5 ? 0.6 : 0.2); g.fillStyle = t < 0.5 ? LEAD : '#ffe9c4'; g.fill(); g.globalAlpha = 1
      const u = inward(a), [x0, y0] = at(...o[a]), [x1, y1] = at(o[a][0] + u[0] * deep, o[a][1] + u[1] * deep); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = LEAD; g.lineWidth = CAME; g.stroke()
    })
    // Pearls, scratched out of a band of brown paint. They are left out where they would be less than a point across.
    const bead = outer * 0.24 * U; if (bead > 0.7) for (let v = 0; v < long[n] - outer * 0.3; v += outer * 0.72) { const i = place(v), u = inward(i), x = o[i][0] + u[0] * outer * 0.56, y = o[i][1] + u[1] * outer * 0.56; if (clearOf(x, y, o) < outer * 0.45) continue; const [a, b] = at(x, y); bench.dot(a, b, bead * 1.5); g.beginPath(); g.arc(a, b, bead, 0, Math.PI * 2); g.fillStyle = '#e4dfc4'; g.fill() }
  })
  /** One opening, glazed as a panel of its own. `glaze` sets what stands within the border. */
  const panel = (h: P2[], glaze: (o: P2[], tips: number[]) => void) => {
    const around = h.reduce((l, a, i) => l + Math.hypot(a[0] - h[(i + 1) % h.length][0], a[1] - h[(i + 1) % h.length][1]), 0), o = evenly(h, Math.max(0.012, around / 260)), tips = pointsOf(o, Math.max(0.03, around * 0.012))
    g.save(); onBench(() => trace(o)); g.clip(); glaze(o, tips)
    // The lead that holds the panel in the groove of the stone is the broadest.
    onBench(() => { trace(o); g.strokeStyle = LEAD; g.lineWidth = CAME * 2.6; g.stroke() }); g.restore()
  }
  /** A light of the tracery: a picture or a boss as large as the stone allows, and leaves in the lobes. */
  const light = (h: P2[], i: number, legible: number, asks: boolean) => panel(h, (o, tips) => {
    const whole = roundIn(h), deep = Math.min(0.13, whole.r * 0.17), edged = deep * U > CAME * 3.2, off = edged ? deep * 1.12 : 0.012, { middle: c, lobes } = roundsOf(h, off, [0, plan.spring], c => Math.max(0.035, c.r * 0.13, 3.4 / U)), wide = Math.min(0.34, Math.max(0.09, c.r * 0.5)), on: Pot[] = i % 2 || grey ? C.ground : [...C.ground, 'deep']
    ground(o, c, tips, on, wide)
    if (edged) border(o, tips, deep)
    // A great panel hangs in iron that is bent to its round and let into the stone. The bars pass behind the bosses.
    if (c.r > 0.55) for (const k of [0, 1, 2, 3]) { const a = (k * Math.PI) / 2, far = c.r * 4; rod(c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r, c.x + Math.cos(a) * far, c.y + Math.sin(a) * far, IRON * 0.8) }
    let size = c.r, rank = 1
    for (const [k, d] of lobes.entries()) {
      if (d.r < size * 0.88) { size = d.r; rank++ }
      // A large lobe has a boss of its own, for no glazier cuts a leaf as broad as a hand is long.
      if (d.r > 0.17) { rosette(d.x, d.y, d.r * 0.97, i + rank); ring({ ...d, r: d.r * 0.97 }, CAME * 1.4); continue }
      g.save(); g.translate(X(d.x), Y(d.y)); g.scale(sx, sy); g.rotate(Math.atan2(d.x - c.x, d.y - c.y)); const r = d.r * 0.96; g.drawImage(S.leaves[(Math.floor(k / 2) + i) % S.leaves.length], -r, -r, r * 2, r * 2); g.restore() }
    if (!(asks && picture(c.x, c.y, c.r, legible))) { if (c.r * U > 6) rosette(c.x, c.y, c.r, i) }
    if (c.r > 0.55) ring(c, IRON * 0.8); else ring(c, CAME * 1.5)
  })

  // Behind the stone the glass is only a colour, so that no dark edge creeps out from under it at a distance.
  g.fillStyle = POT[C.ground[0]]; g.fillRect(0, 0, GW, GH)
  const holding = (x: number, y: number) => plan.holes.find(h => inside(x, y, h)), done = new Set<P2[]>()
  for (const l of plan.lancets) {
    const h = holding(l.c, plan.sill + (l.spring - plan.sill) * 0.5); if (!h) continue
    done.add(h); const { top, r, n, gap } = climb(plan, l), b = l.half * 0.17
    panel(h, o => {
      net(o, 0, l.c, Math.max(0.16, l.half * 0.28))
      // Leaves climb the border, which bends with the arch.
      const from = o.reduce((m, p, i) => (p[1] < o[m][1] - 1e-6 || (Math.abs(p[1] - o[m][1]) < 1e-6 && p[0] > o[m][0]) ? i : m), 0), run = [...o.slice(from), ...o.slice(0, from)].filter((p, i, a) => i === 0 || p[1] > a[0][1] + 1e-4), long = [0]; for (let i = 1; i < run.length; i++) long.push(long[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]))
      onBench(() => { trace(run, false); g.strokeStyle = LEAD; g.lineWidth = b * 2 * U + CAME * 2; g.lineCap = 'butt'; g.stroke() })
      const all = long.at(-1)!, m = Math.max(6, 2 * Math.round(all / (b * 3))), step = all / m, where = (v: number): P2 => { const i = Math.max(1, long.findIndex(q => q >= v)), t = (v - long[i - 1]) / (long[i] - long[i - 1] || 1); return [run[i - 1][0] + (run[i][0] - run[i - 1][0]) * t, run[i - 1][1] + (run[i][1] - run[i - 1][1]) * t] }
      for (let k = 0; k < m; k++) {
        const a = where(k * step), c = where((k + 1) * step), t = Math.atan2(c[0] - a[0], c[1] - a[1]), x = (a[0] + c[0]) / 2 - Math.cos(t) * (b / 2), y = (a[1] + c[1]) / 2 + Math.sin(t) * (b / 2), up = k < m / 2
        // The two sides meet in a mitre at the head.
        g.save(); g.beginPath(); g.rect(a[0] + c[0] > 2 * l.c ? X(l.c) : X(l.c) - GW, 0, GW, GH); g.clip(); g.translate(X(x), Y(y)); g.scale(sx, sy); g.rotate(up ? t : t + Math.PI); g.drawImage(S.edges[(up ? k : m - 1 - k) % S.edges.length], -b / 2, -step / 2, b, step); g.restore()
      }
      const bold = l.half > 0.45 ? IRON : IRON * 0.7
      for (let y = plan.sill + gap; y < top - 0.1; y += gap) rod(l.c - l.half * 1.1, y, l.c + l.half * 1.1, y, bold)
      // Pictures climb the light, with a boss of leaves between each and the next. Each keeps clear of the border.
      const fit = (x: number, y: number, want: number) => Math.min(want, clearOf(x, y, o) - b * 1.08), held: Disc[] = []
      for (let k = 0; k < n; k++) {
        const y = plan.sill + gap * (k + 0.5), q = Math.max(r * 0.5, fit(l.c, y, r))
        if (!picture(l.c, y, q, r)) rosette(l.c, y, q, k); held.push({ x: l.c, y, r: q })
        if (k < n - 1) { const q = Math.min(r * 0.42, Math.max(0.05, gap / 2 - r * 0.62)), z = y + gap / 2; rosette(l.c, z, q, 1 + k * 2); ring({ x: l.c, y: z, r: q }, CAME * 1.4); for (const e of [-1, 1]) { const s = fit(l.c + e * l.half * 0.62, z, l.half * 0.21); if (s > 0.04) rosette(l.c + e * l.half * 0.62, z, s, 2) } }
      }
      // The iron is bent round each medallion, and bars run from it to the stone.
      for (const d of held) { ring(d, bold); for (const e of [-1, 1]) rod(d.x + e * d.r, d.y, d.x + e * l.half * 1.1, d.y, bold) }
    })
  }
  const hub = hubOf(plan)
  // The Lord first, at the hub.
  if (hub) { const h = holding(hub.x, hub.y); if (h) { done.add(h); light(h, 2, hub.r * 1.06, true) } }
  // The petals of a wheel: a border, medallions growing outwards, and leaves between them.
  for (const [i, p] of (plan.petals ?? []).entries()) {
    const discs = petal(plan, p), m = (p.r0 + p.r1) / 2, h = holding(Math.sin(p.a) * m, plan.spring + Math.cos(p.a) * m); if (!h) continue
    done.add(h); panel(h, (o, tips) => {
      const deep = Math.min(0.1, p.w1 * 0.13); net(o, p.a, 0, 0.15); if (deep * U > CAME * 3.2) border(o, tips, deep)
      discs.forEach(([x, y, q], k) => { const r = Math.max(q * 0.6, Math.min(q, clearOf(x, y, o) - deep * 1.1)); if (k < discs.length - 1 || q < 0.34 || !picture(x, y, r, q)) rosette(x, y, r, (i % 2) + k * 2); ring({ x, y, r }, k === discs.length - 1 && r > 0.45 ? IRON * 0.8 : CAME * 1.4) })
    })
  }
  for (const r of plan.roses) if (r !== hub) { const h = holding(r.x, r.y); if (!h || done.has(h)) continue; done.add(h); light(h, 2 + (Math.round(Math.abs(r.x) * 10) % 2) * 2, r.r, !!plan.petals && r.r >= 0.3) }
  // Whatever is too small to hold anything is glazed in a few plain pieces.
  for (const h of plan.holes) if (!done.has(h)) panel(h, (o, tips) => { const c = roundIn(h); ground(o, { ...c, r: 0 }, tips, grey ? C.ground : C.field, Math.max(0.06, c.r * 1.3)) })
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
