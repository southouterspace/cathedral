import { coreIn, meanArea } from '../model/shaft'
import { barOf, highWindow } from '../build/bay'
import type { P2 } from '../build/mesh'
import { planTracery } from '../build/shapes'
import { derive, m as metres, type BayDesign, type Dims } from '../model/params'
import { MATERIALS } from '../structure/materials'
import { courses } from './courses'
import type { MasonryDesign } from './design'
import { countStones, curveOf } from './stones'

/** An arch taken apart, drawn about the middle of its springing. */
export interface CutArch { stones: P2[][]; /** Stones of the tas-de-charge come first. */ level: number; courses: number; size: number; R: number; centres: P2[]; top: number }
export function cutArch(half: number, rise: number, depth: number, m: MasonryDesign, tas: boolean): CutArch {
  const c = curveOf(half, rise), out = c.R + depth, rows = tas ? Math.floor(Math.min(m.tas * m.course, rise * 0.6) / m.course + 1e-6) : 0, level = rows * m.course, right: P2[][] = []
  const on = (r: number, a: number): P2 => [c.cx + r * Math.cos(a), c.cy + r * Math.sin(a)], foot = (r: number, y: number) => Math.asin(Math.min(1, Math.max(-1, (y - c.cy) / r))), arc = (r: number, a: number, b: number): P2[] => Array.from({ length: 5 }, (_, i) => on(r, a + ((b - a) * i) / 4))
  // A level stone reaches back into the wall, as far as the rib above it is deep.
  for (let k = 0; k < rows; k++) { const y0 = k * m.course, y1 = y0 + m.course, back = half + depth * 1.35; right.push([...arc(c.R, foot(c.R, y0), foot(c.R, y1)), [back, y1], [back, y0]]) }
  const a0 = foot(c.R, level), end = c.cx === 0 ? Math.PI / 2 : c.from, b1 = c.cx === 0 ? Math.PI / 2 : Math.acos(-c.cx / out), { n, size } = countStones((end - a0) * c.R, m.voussoir, m.crown), whole = Math.floor(n), at = (j: number) => a0 + ((end - a0) * j) / n
  const edge = (j: number): [inner: number, outer: number] => [at(j), j === 0 ? foot(out, level) : Math.min(at(j), b1)]
  for (let j = 0; j < whole; j++) { const [i0, o0] = edge(j), last = j + 1 === n, [i1, o1] = last ? [end, b1] : edge(j + 1); right.push([...arc(c.R, i0, i1), ...arc(out, o1, o0)]) }
  const flip = (s: P2[]) => s.map(([x, y]) => [-x, y] as P2), stones = [...right, ...right.map(flip)]
  if (m.crown === 'key') { const [i, o] = edge(whole), key = [...arc(c.R, i, end), ...arc(out, b1, o)], inner = key.slice(0, 5), outer = key.slice(5); stones.push([...inner, ...flip(inner).reverse(), ...flip(outer).reverse(), ...outer]) }
  return { stones, level, courses: rows, size, R: c.R, centres: c.cx === 0 ? [[0, c.cy]] : [[c.cx, 0], [-c.cx, 0]], top: c.cy + Math.sqrt(out * out - c.cx * c.cx) }
}

export const ARCHES = { arcade: 'Arcade', diagonal: 'Diagonal rib', transverse: 'Transverse rib', aisle: 'Aisle rib' } as const
export type ArchId = keyof typeof ARCHES
export function archIn(d: BayDesign, id: ArchId, g: Dims = derive(d)) {
  if (id === 'arcade') return { half: g.arcHalf, rise: g.arcadeRise, depth: Math.min(0.22, g.arcHalf * 0.09) * Math.max(1, Math.round(d.mouldings)), wide: g.tw, tas: false }
  if (id === 'diagonal') return { half: Math.hypot(g.va, g.vb), rise: g.vaultRise, depth: g.rib * 0.85, wide: g.rib * 0.84, tas: true }
  if (id === 'transverse') return { half: g.va, rise: g.vaultRise, depth: g.rib * 1.05, wide: g.rib * 1.13, tas: true }
  const r = Math.min(0.26, g.rib * 0.75); return { half: Math.hypot(g.aisleHalf, g.vb), rise: g.aisleRise, depth: r, wide: r * 0.9, tas: true }
}

/** One course of a round pier. Small piers are single drums; greater ones have a ring of facing stones round a heart. */
export function pierCourse(D: number, m: MasonryDesign): { n: number; ring: number } {
  if (D <= 1) return { n: 1, ring: D / 2 }
  return { n: Math.max(4, Math.round((Math.PI * D) / 0.95)), ring: Math.min(D / 2 - 0.15, Math.max(0.3, m.bed)) }
}

/** The high window, and one good way to cut it into stones: each joint crosses the bar where the bar is thick and the force runs along it. */
export function cutWindow(d: BayDesign, g: Dims = derive(d)) {
  const w = highWindow(d, g), bar = barOf(d), plan = planTracery(w.wh, w.sill, w.wspring, w.ratio, Math.round(d.lights), Math.round(d.foils), bar), joints: [P2, P2][] = [], half = bar * 0.75
  const over = (x: number, y: number, a: number) => joints.push([[x - Math.cos(a) * half, y - Math.sin(a) * half], [x + Math.cos(a) * half, y + Math.sin(a) * half]])
  const small = Math.min(...plan.lancets.map(l => l.half)), lights = plan.lancets.filter(l => l.half < small * 1.2).sort((a, b) => a.c - b.c), posts = lights.slice(1).map((l, i) => ({ x: (l.c - l.half + lights[i].c + lights[i].half) / 2, top: Math.min(l.spring, lights[i].spring) }))
  // Mullions: as tall a stone as two men can set, with joints level across all the lights so that iron bars can lie in them.
  const tall = (Math.min(...posts.map(p => p.top), plan.spring) - plan.sill) || 1, n = Math.max(1, Math.round(tall / 1.5))
  for (const p of posts) for (let i = 1; i <= n; i++) over(p.x, plan.sill + (tall * i) / n, 0)
  for (const l of plan.lancets) over(l.c, l.spring + l.rise + bar * 0.45, Math.PI / 2)
  for (const r of plan.roses) if (r.r > 0.3) for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) over(r.x + Math.cos(a) * (r.r + bar * 0.1), r.y + Math.sin(a) * (r.r + bar * 0.1), a)
  return { plan, bar, joints, stones: joints.length + 1, mullion: tall / n }
}

export interface Lot { id: string; name: string; stones: number; /** Metres: along, high or deep, and through. */ size: [number, number, number]; /** Of the greatest stone, kg. */ heaviest: number; volume: number }
/** The stones of one bay on one side, with its pier and its flyers. Counted from the measures, not stone by stone, and for solid parts without waste. */
export function billOf(d: BayDesign, m: MasonryDesign): { lots: Lot[]; stones: number; volume: number; tonnes: number; heaviest: Lot; courses: number } {
  const g = derive(d), lots: Lot[] = [], kg = (s: keyof typeof MATERIALS) => MATERIALS[s].density, pier = kg(d.pierStone), add = (id: string, name: string, stones: number, size: [number, number, number], density: number, volume = stones * size[0] * size[1] * size[2]) => { if (stones > 0) lots.push({ id, name, stones: Math.round(stones), size, heaviest: size[0] * size[1] * size[2] * density, volume }) }
  // A pier that tapers keeps the same number of stones in each course. The greatest is measured where it is widest.
  const shape = coreIn(d), D = 2 * Math.max(shape.foot, shape.top), rows = Math.max(1, Math.round(g.capital / m.drum)), c = pierCourse(D, m), disc = meanArea(shape), faced = c.n === 1 ? disc : disc - Math.PI * ((shape.foot + shape.top) / 2 - c.ring) ** 2
  const along = c.n === 1 ? D : (Math.PI * D) / c.n
  add('pier', c.n === 1 ? 'Pier drums' : 'Pier, facing stones', rows * c.n, [along, g.capital / rows, c.n === 1 ? D : c.ring], pier, faced * g.capital)
  if (c.n > 1 && m.heart === 'solid') add('core', 'Pier, heart stones', rows * Math.max(1, Math.round((disc - faced) / 0.5)), [0.7, g.capital / rows, 0.7], pier, (disc - faced) * g.capital)
  const ns = Math.round(d.pierShafts), sd = Math.min(metres(d.shaftDiameter), g.D * 0.45)
  if (ns) { const one = m.shafts === 'monolith' ? Math.max(1, Math.round(g.capital / 3)) : rows; add('shafts', m.shafts === 'monolith' ? 'Shafts set on end' : 'Shafts, in courses', ns * one, [sd, g.capital / one, sd], pier, ns * (Math.PI / 4) * sd * sd * g.capital) }
  const orders = Math.max(1, Math.round(d.mouldings)), step = Math.min(0.22, g.arcHalf * 0.09), ring = curveOf(g.arcHalf, g.arcadeRise), each = countStones(ring.R * ring.turn, m.voussoir, m.crown)
  add('arcade', 'Arcade voussoirs', each.n * 2 * orders, [each.size, step, g.tw * 0.55], pier)
  const arches: [ArchId, string, number][] = [['diagonal', 'Diagonal ribs', 1], ['transverse', 'Transverse rib', 0.5], ['aisle', 'Aisle ribs', 2]]
  for (const [id, name, times] of arches) { const a = archIn(d, id, g), k = curveOf(a.half, a.rise), q = countStones(k.R * k.turn, m.voussoir, m.crown); add(id, name, q.n * 2 * times, [q.size, a.depth, a.wide], kg(d.vaultStone)) }
  const web = g.va * g.L * 1.45; add('web', 'Vault webs', web / (m.webCourse ** 2 * 2), [m.webCourse * 2, m.webCourse, g.web], kg(d.vaultStone), web * g.web)
  for (const [i, t] of g.tiers.entries()) { const span = g.flyX1 - g.flyX0, n = Math.max(3, Math.round((span * 1.12) / m.voussoir)); add(`flyer${i}`, g.tiers.length > 1 ? `Flyer ${i + 1}, ring` : 'Flyer, ring', n, [(span * 1.12) / n, Math.min(0.5, t.depth * 0.6), g.fw], kg(d.buttressStone)) }
  const win = highWindow(d, g), glass = 2 * win.wh * (win.wspring - win.sill + win.wh * win.ratio * 0.7), face = 2 * Math.max(1, g.L * (g.wallTop - g.capital) - glass - 2 * g.arcHalf * g.arcadeRise * 0.72 - g.L * (g.triTop - g.arcadeTop) * 0.5), deep = m.heart === 'solid' ? g.tw / 2 : m.bed
  const w = d.pierStone === 'oak' ? MATERIALS.limestone.density : pier; add('wall', 'Nave wall, both faces', face / (m.course ** 2 * m.long), [m.course * m.long, m.course, deep], w, face * deep)
  const by = 2 * (g.bd + g.bw) * g.buttressTop * 0.72, bdeep = m.heart === 'solid' ? Math.min(0.5, g.bw / 2) : m.bed; add('buttress', 'Buttress, facing', by / (m.course ** 2 * m.long), [m.course * m.long, m.course, bdeep], kg(d.buttressStone), by * bdeep)
  const volume = lots.reduce((s, l) => s + l.volume, 0)
  return { lots, stones: lots.reduce((s, l) => s + l.stones, 0), volume, tonnes: lots.reduce((s, l) => s + (l.volume * (l.heaviest / (l.size[0] * l.size[1] * l.size[2]))) / 1000, 0), heaviest: lots.reduce((a, b) => (b.heaviest > a.heaviest ? b : a)), courses: rows }
}
export const toCsv = (d: BayDesign, m: MasonryDesign) => ['Part,Stones,Length mm,Height mm,Depth mm,Greatest stone kg,Cut stone m3', ...billOf(d, m).lots.map(l => [`"${l.name}"`, l.stones, ...l.size.map(s => Math.round(s * 1000)), Math.round(l.heaviest), l.volume.toFixed(2)].join(','))].join('\n') + '\n'

/** What a master mason would want to look at again. */
export function advise(d: BayDesign, m: MasonryDesign): { id: string; text: string; fix?: { say: string; to: Partial<MasonryDesign> } }[] {
  const out: ReturnType<typeof advise> = [], lap = courses(m).lap, g = derive(d), bill = billOf(d, m)
  if (lap < m.course * 0.25) out.push({ id: 'lap', text: `Some upright joints stand only ${Math.round(lap * 100)} cm from the joint below. A crack can climb there.`, fix: { say: 'Use longer stones', to: { long: Math.min(3.5, Math.max(2, m.long + 0.4)), bond: 'running' } } })
  if (m.joint < 4) out.push({ id: 'dry', text: 'Joints this thin leave no bed to spread the load or to give as the church settles. Stone then splits at its edges.', fix: { say: 'Make them 8 mm', to: { joint: 8 } } })
  if (m.pointing === 'proud') out.push({ id: 'proud', text: 'Mortar that stands out from the stone holds rain on its upper edge.', fix: { say: 'Make it flush', to: { pointing: 'flush' } } })
  if (m.heart === 'rubble' && m.through === 'no') out.push({ id: 'through', text: 'Nothing ties the two faces of the wall to each other. They can part from the rubble and bulge.', fix: { say: 'Add through-stones', to: { through: 'yes' } } })
  if (m.tas * m.course < g.vaultRise * 0.08) out.push({ id: 'tas', text: 'The ribs start to lean almost at once, and crowd each other where they spring from the wall.', fix: { say: 'Lay more level courses', to: { tas: Math.min(10, Math.ceil((g.vaultRise * 0.16) / m.course)) } } })
  if (m.voussoir > g.rib * 1.8) out.push({ id: 'long', text: 'The rib stones are much longer than they are deep. They must be cut to a stronger curve, and waste more of the block.' })
  if (bill.heaviest.heaviest > 2500) out.push({ id: 'heavy', text: `The greatest stone weighs ${(bill.heaviest.heaviest / 1000).toFixed(1)} tonnes (${bill.heaviest.name.toLowerCase()}). Medieval treadwheel cranes on the quays lifted two or three.` })
  return out
}
