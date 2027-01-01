import type { BelfryDesign, Tower } from './design'
import { layout, type FrameLayout, type Truss } from './layout'
import { G } from './swing'

export type BelfryPart = 'fit' | 'frame' | 'knock' | 'tower' | 'sway' | 'wall' | 'rain'
export interface BelfryCheck {
  part: BelfryPart; label: string
  /** 1 is the edge and 1.5 is safe, as everywhere in the design. */
  safety: number
  /** Only what could bring something down can fail. Cracks, rain and crowding are risks. */
  status: 'stands' | 'risk' | 'fails'
  why: string; fix: string
}
/** What the bells do to one tower, for its own check: weight, and sideways pull with its beats, at a height. */
export interface BelfryLoad { tower: Tower['id']; y: number; /** N */ dead: number; /** N along x (north and south) and z (east and west), greatest at any moment. */ pull: { x: number; z: number }; /** Hz */ beat: number }
export interface TowerSway { hz: number; /** m per N at the bells. */ give: number; /** mm/s at the bells, along x and z. */ speed: { x: number; z: number }; /** The nearest beat to the tower's own sway, as beat / sway. */ near: number }
export interface BelfryAnalysis {
  checks: BelfryCheck[]; worst: BelfryCheck; safety: number; status: BelfryCheck['status']
  loads: BelfryLoad[]; frames: FrameLayout[]; sways: TowerSway[]
  /** kg of bronze, and the share of sound the louvres let out. */
  bronze: number; open: number
}

/** Green oak of common quality: class D30 of EN 338, and 0.7 for damp and for load that stays (EN 1995-1-1). N/m². */
export const OAK = { E: 11e9, E05: 9.2e9, crush: 24e6, across: 5.3e6, lasting: 0.7, density: 750 }
/** Swinging wears a joint or a wall as if it pulled 2.5 times as hard (DIN 4178). */
export const WEAR = 2.5
/** Masonry when it sways quickly, N/m², and how fast its sway dies: the middle of 3 to 7 GPa, and 1.5% (DIN 4178). */
export const WALLS = { E: 5e9, damping: 0.015, crush: 6e6 }
/** Speed of sway that DIN 4178 allows a historic tower before it wants a closer look, mm/s. */
export const GENTLE = 3

/** Depth of a louvre board, and what share of the opening it leaves for sound. */
export function openness(d: Pick<BelfryDesign, 'gap' | 'slope' | 'boardThick'>, clear = 1) { return clear * (d.gap < 0.02 ? 1 : Math.max(0, Math.cos((d.slope * Math.PI) / 180) - d.boardThick / d.gap)) }
/** Share of a wall's width that its openings take at a height. */
export const piercedAt = (t: Tower, y: number) => { const b = t.inside + 2 * t.wall, o = t.openings.find(o => y > o.sill && y < o.spring + o.rise * 0.6); return o ? Math.min(0.8, (o.at.length * o.width) / b) : 0 }

interface Slice { y: number; h: number; I: number; A: number; w: number }
/** The tower as a hollow mast. The church holds it below `base`; the mast is taken to be fast a quarter of the way further down. */
function mast(t: Tower): Slice[] {
  const from = t.base * 0.75, out: Slice[] = [], b = t.inside + 2 * t.wall, n = 40
  for (let i = 0; i < n; i++) {
    const h = (t.top - from) / n, y = from + (i + 0.5) * h, pierced = piercedAt(t, y)
    const A = (b * b - t.inside ** 2) * (1 - pierced), I = ((b ** 4 - t.inside ** 4) / 12) * (1 - pierced * 0.7)
    out.push({ y, h, I, A, w: A * h * t.density * G })
  }
  // A spire is a thin shell of stone, or oak under lead. Its weight is spread as the outline narrows.
  const c = t.crown, tall = c.drum + c.spire
  if (tall > 2) for (let i = 0, m = 12; i < m; i++) { const h = tall / m, w = Math.max(0.3, c.wide * (1 - (i + 0.5) / m)), s = c.shell || 0.08; out.push({ y: t.top + (i + 0.5) * h, h, I: Math.max(0.02, 0.055 * (w ** 4 - Math.max(0, w - 2 * s) ** 4)), A: 0.83 * (w * w - Math.max(0, w - 2 * s) ** 2), w: (c.weight * 2 * (1 - (i + 0.5) / m)) / m }) }
  return out
}
/** How far each slice moves under sideways loads, bending and shearing. */
function bend(s: Slice[], load: number[]) {
  const n = s.length, u = new Array<number>(n).fill(0); let turn = 0, x = 0
  const V = new Array<number>(n).fill(0), M = new Array<number>(n).fill(0)
  for (let i = n - 1, v = 0, m = 0; i >= 0; i--) { v += load[i]; V[i] = v; M[i] = m; m += v * s[i].h }
  for (let i = 0; i < n; i++) { const k = M[i] / (WALLS.E * s[i].I); x += turn * s[i].h + (k * s[i].h ** 2) / 2 + (V[i] * s[i].h) / (WALLS.E * 0.4 * s[i].A * 0.45); turn += k * s[i].h; u[i] = x }
  return u
}
/** The tower's own slow sway, with everything it carries, and how it answers a push at the bells. */
export function towerSway(t: Tower, at: number, carried: number) {
  const s = mast(t), top = s.filter(q => q.y < t.top), i = Math.max(0, top.findIndex(q => q.y >= at)), w = s.map((q, k) => q.w + (k === i ? carried : 0)), u = bend(s, w)
  const hz = Math.sqrt((G * w.reduce((a, v, k) => a + v * u[k], 0)) / w.reduce((a, v, k) => a + v * u[k] ** 2, 0)) / (2 * Math.PI)
  return { hz, give: bend(s, s.map((_, k) => (k === i ? 1 : 0)))[i], above: s.reduce((a, q) => a + (q.y > t.base ? q.w : 0), 0) }
}
/** How much a steady beat is magnified by a tower that sways at `hz`. */
export const answer = (beat: number, hz: number, z = WALLS.damping) => { const r = beat / hz; return 1 / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2) }

/** One truss of the frame, carrying one end of each bell that leans on it. */
function truss(d: BelfryDesign, q: Truss, tall: number) {
  const t = d.timber, half = Math.max(0.2, Math.min(q.mid - q.from, q.to - q.mid) - t / 2), a = Math.atan2(tall, half), long = Math.hypot(tall, half), pairs = d.bracing === 'crosses' ? 2 : 1
  const r = t * d.brace
  const sum = (f: (h: Truss['seats'][number]['hang']) => number) => q.seats.reduce((s, x) => s + f(x.hang) / 2, 0), most = sum(h => h.most)
  const weight = sum(h => h.weight), extra = sum(h => h.down - h.weight) * WEAR, pull = most * WEAR
  // Both rakers share the weight. The pull presses on one and draws on the other.
  const press = ((weight + extra) / (2 * Math.sin(a)) + pull / (2 * Math.cos(a))) / pairs, draw = (pull / (2 * Math.cos(a)) - weight / (2 * Math.sin(a))) / pairs
  const free = long / (d.bracing === 'crosses' ? 2 : 1), slim = (free / (r / Math.sqrt(12)) / Math.PI) * Math.sqrt(OAK.crush / OAK.E05), k = 0.5 * (1 + 0.2 * (slim - 0.3) + slim * slim), kc = Math.min(1, 1 / (k + Math.sqrt(Math.max(0, k * k - slim * slim))))
  // Crossed timbers are halved over each other. A raker bears on the sill through its shoulder; oak held all round takes half as much again.
  const area = r * r * (d.bracing === 'crosses' ? 0.6 : 1), strut = (kc * OAK.crush * OAK.lasting * area) / press, foot = (1.5 * OAK.across * OAK.lasting * (r * t * 0.75)) / (press * Math.sin(a))
  // Oak pegs hold a tenon by the wood behind them, about 1.1 N/mm² of its cheeks. My own estimate.
  // Iron straps bolted over the joints carry the draw past the pegs. Taken as twice as much.
  const strap = d.joints === 'strapped' ? 2 : 1, peg = draw > 0 ? (1.1e6 * OAK.lasting * r * t * strap * (d.bracing === 'crosses' ? 1.6 : 1)) / draw : 99
  // Joints give far more than the timber. Viollet-le-Duc saw the head of his four-storey frame for Emmanuel move
  // about 5 cm, and the share is set so that one storey of ours moves about a quarter of that under the same bell.
  const stiff = 2 * pairs * ((OAK.E * area * Math.cos(a) ** 2) / long) * 0.0085 * (strap > 1 ? 1.3 : 1)
  return { strut, foot, peg, sway: most / stiff }
}

const show = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`)
const mm = (m: number) => (m >= 0.0095 ? `${Math.round(m * 100)} cm` : `${(m * 1000).toFixed(m < 0.001 ? 1 : 0)} mm`)
/** Newtons as the weight that would press as hard. */
const push = (n: number) => show(n / G)

export function analyseBelfry(d: BelfryDesign, towers: Tower[]): BelfryAnalysis {
  const frames = layout(d, towers), checks: BelfryCheck[] = [], loads: BelfryLoad[] = [], sways: TowerSway[] = []
  const add = (part: BelfryPart, label: string, safety: number, why: string, fix: string, canFail: boolean, name: string) => {
    const s = Math.min(20, Math.max(0, Number.isFinite(safety) ? safety : 0)), old = checks.find(c => c.part === part), status = s >= 1.5 ? 'stands' : s >= 1 || !canFail ? 'risk' : 'fails'
    const c: BelfryCheck = { part, label, safety: s, status, why: frames.length > 1 ? `${name}: ${why}` : why, fix }
    if (!old) checks.push(c); else if (s < old.safety) Object.assign(old, c)
  }
  for (const f of frames) {
    const t = f.tower, moving = f.seats.filter(s => s.hang.most > 0), great = f.seats[0], dead = f.seats.reduce((s, q) => s + q.hang.weight, 0), oak = (f.head - f.foot) * d.timber ** 2 * (8 + 4 * d.brace ** 2 + 4 * d.post ** 2) * OAK.density * G
    if (!great) continue
    // ---- Room
    const room = t.floor + t.height, used = (f.head - t.floor + 0.3) / t.height, wide = Math.max(...f.seats.map(s => Math.max(...s.room))) / Math.max(0.1, f.side - d.timber)
    add('fit', 'Room to hang and swing', f.clash ? 0.6 : f.homeless || f.over > 0 ? Math.min(0.99, 1 / Math.max(used, wide)) : Math.min(1.5 / Math.max(used, wide * 0.98), 20),
      f.clash ? 'Two bells in one storey hang so close that they would strike each other.' : f.homeless && Math.max(...great.room) <= f.side - d.timber + 0.02 ? 'A bell stands so near the edge of the frame that it would strike the timber.' : f.homeless ? `The ${show(great.bell.mass)} bell needs ${Math.max(...great.room).toFixed(1)} m to swing, and the frame leaves ${(f.side - d.timber).toFixed(1)} m.` : f.over > 0 ? `The frame would stand ${f.over.toFixed(1)} m above the bell chamber, which ends at ${room.toFixed(0)} m.` : `The widest swing takes ${Math.max(...great.room).toFixed(1)} m of the ${(f.side - d.timber).toFixed(1)} m inside the frame.`,
      f.clash ? 'Move one of them, turn its swing, or lift it to another storey.' : f.over > 0 ? 'Use fewer or smaller bells, share them between the towers, or lower the frame.' : 'Use a smaller bell, a shorter swing, or balance the bells.', false, t.name)
    // ---- The oak frame. The hardest worked truss counts.
    let hold = 99, sway = 0, part = 'strut'
    for (const s of f.trusses) {
      const tier = f.tiers[s.tier], q = truss(d, s, Math.max(0.6, tier.axle - tier.foot - d.timber))
      for (const k of ['strut', 'foot', 'peg'] as const) if (q[k] < hold) { hold = q[k]; part = k }
      sway = Math.max(sway, q.sway * (1 + s.tier))
    }
    // Nothing but its weight keeps a free frame down on its ledge.
    const over = moving.reduce((s, q) => s + q.hang.pull[0] * (q.y - f.foot), 0), down = (dead + oak) * (f.side / 2)
    if (d.frame === 'free' && over > 0 && down / over < hold) { hold = down / over; part = 'tip' }
    add('frame', 'Oak frame', hold,
      part === 'peg' ? 'Each swing draws the braces out of their joints on one side and drives them in on the other, until the pegs work loose.' : part === 'tip' ? 'The bells pull hard enough to rock the frame on its ledge.' : part === 'foot' ? 'The braces press so hard that their feet would bruise the sill they stand on.' : hold < 1.5 ? 'The braces are too thin for what they carry, and would bow sideways.' : `The braces carry the bells with ease. The hardest pull is like ${push(Math.max(...f.seats.map(s => s.hang.most)))} laid sideways.`,
      part === 'tip' ? 'Widen the frame, seat fewer bells high up, or shorten the swing.' : 'Use thicker timber or St Andrew’s crosses, or shorten the swing.', true, t.name)
    if (d.frame === 'free') add('knock', 'Frame clear of the walls', sway > 0 ? (1.5 * d.clearance) / (2.5 * sway) : 20,
      `The top of the frame moves about ${mm(sway)} each way, and the walls are ${mm(d.clearance)} off.`, 'Leave more room, brace the frame with crosses, or use thicker timber.', false, t.name)
    // ---- The walls, when beams are built into them. Swinging shakes the mortar loose, so only the weight of stone above holds.
    else {
      const most = Math.max(0, ...f.seats.map(s => s.hang.most)), y = Math.max(...f.seats.map(s => s.y)), up = Math.max(0.3, Math.min(t.top - y, 2.5)), block = up * up * t.wall * t.density * G * (1 - piercedAt(t, y) * 0.8)
      add('wall', 'Walls around the beam ends', most > 0 ? (0.6 * block) / ((WEAR * most) / 2) : 20, most > 0 ? `Each swing shoves the beam ends against the masonry with the force of ${push(most / 2)}, and nothing softens it.` : 'Bells that hang still press straight down on the walls.', 'Stand the frame free on a ledge, as Gothic carpenters did, or balance the bells.', true, t.name)
    }
    // ---- The tower
    const y = f.seats.reduce((s, q) => s + q.y * q.hang.weight, 0) / dead, own = towerSway(t, y, dead + oak), pull = { x: 0, z: 0 }, speed = { x: 0, z: 0 }; let near = 0
    for (const s of moving) s.hang.pull.forEach((p, k) => {
      const beat = (2 * k + 1) / s.hang.period, a = answer(beat, own.hz)
      // Bells of different size drift in and out of step, so now and then all pull together.
      pull[s.way] += p * a; speed[s.way] += p * a * own.give * 2 * Math.PI * beat * 1000
      if (p > 0.02 * s.hang.weight && Math.abs(Math.log(beat / own.hz)) < Math.abs(Math.log((near || 1e-3)))) near = beat / own.hz
    })
    const hard = Math.max(pull.x, pull.z), fast = Math.max(speed.x, speed.z), b = t.inside + 2 * t.wall, N = own.above + dead + oak
    sways.push({ hz: own.hz, give: own.give, speed, near }); loads.push({ tower: t.id, y, dead: dead + oak, pull, beat: moving[0] ? 1 / moving[0].hang.period : 0 })
    const squash = N / ((b * b - t.inside ** 2) * WALLS.crush)
    add('tower', 'Tower under the bells', hard > 0 ? (N * (b / 2) * Math.max(0, 1 - squash)) / (WEAR * hard * Math.max(1, y - t.base)) : 20 * Math.max(0, 1 - squash), hard > 0 ? `When the bells pull together they push the tower with the force of ${push(hard)}. ${push(own.above)} of stone holds it down.` : `The bells add ${show(dead / G)} to the ${push(own.above)} of stone that the tower already carries.`, 'Hang the bells lower, make them lighter, or let half swing across the others.', true, t.name)
    const step = near > 0.8 && near < 1.25 && fast > GENTLE / 2
    add('sway', 'Sway of the tower', fast > 0 ? (1.5 * GENTLE) / fast : 20, fast <= 0 ? 'Bells that hang still do not move the tower.' : `The tower sways ${fast.toFixed(1)} mm a second at the bells. Old towers are thought safe from cracks up to ${GENTLE}.${step ? ` It sways ${own.hz.toFixed(1)} times a second by itself, and one beat of the bells falls almost in step with that.` : ''}`,
      step ? 'Change the size of the bells or how far they swing, so that they fall out of step.' : 'Shorten the swing, balance the bells, let half swing across the others, or choose lighter ones.', false, t.name)
    // ---- Rain blown at 20 m/s falls at about 1 in 3.
    const s = (d.slope * Math.PI) / 180, deep = d.board, cover = d.gap < 0.02 ? 0 : (deep * Math.sin(s) + deep * Math.cos(s) * 0.33) / d.gap
    if (t.openings.length) add('rain', 'Rain on the frame', d.gap < 0.02 ? 0.4 : 1.5 * Math.min(4, cover / 1.05), d.gap < 0.02 ? 'Nothing keeps driven rain off the oak, and wet oak rots at the joints.' : cover < 1.05 ? 'Driven rain passes between the boards and reaches the oak.' : 'Each board covers the gap below it, even when rain is blown hard.', d.gap < 0.02 ? 'Fit louvres.' : 'Set the boards closer, or steeper.', false, t.name)
  }
  const worst = checks.reduce((a, c) => (c.safety < a.safety ? c : a), checks[0] ?? { part: 'fit', label: 'No tower', safety: 0, status: 'risk', why: 'There is no tower to hang bells in.', fix: 'Raise a tower.' })
  return { checks, worst, safety: worst.safety, status: checks.some(c => c.status === 'fails') ? 'fails' : checks.some(c => c.status === 'risk') ? 'risk' : 'stands', loads, frames, sways, bronze: frames.reduce((s, f) => s + f.seats.reduce((a, q) => a + q.bell.mass, 0), 0), open: openness(d, towers[0]?.clear) }
}
