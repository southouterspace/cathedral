import { pipesOf, temperOf, windOf, type Division, type OrganDesign } from './design'
import { pipe, rankHz, type Pipe } from './pipes'
import { COMPOUND, KINDS, type Kind, type Stop } from './stops'

/** One key's valve in the chest. Lengths are metres, areas square millimetres. */
export interface Pallet {
  key: number
  /** Openings that the pipes of this key take their wind through, all stops drawn, and the way that must be opened for them. */
  load: number; need: number
  /** How many pallets the key pulls, and the opening and fall of each. */
  count: number; length: number; width: number; fall: number
  /** Weight of air that the finger must break as the pallet leaves its seat, in grams. */
  pluck: number
}
const AIR = 1.22, WATER = 9.80665, KEYFALL = 0.01
/** The way for the wind into a pipe: its toe hole or the slit at its mouth, whichever is less. Reeds are counted by the wind they use. */
const way = (p: Pipe, wind: number) => (p.toe ? Math.min((Math.PI / 4) * p.toe ** 2, p.mouth * p.slit) : p.flow / 1000 / Math.sqrt((2 * wind * WATER) / AIR)) * 1e6

/**
 * Sizes the pallet of a key after Colin Pykett: the wind needs three and a half times the openings of the pipes it feeds, a pallet lets
 * through its fall times the length and width of its opening together, and the opening is no narrower than twice the fall.
 * Where one would be heavier than a finger likes, the key opens two or three smaller ones, one after another.
 */
export function palletFor(key: number, load: number, wind: number): Pallet {
  const need = 3.5 * load, longest = 0.3, heavy = 200
  for (let count = 1; ; count++) for (let f = 6; f <= 10; f += 0.5) {
    const fall = f / 1000, width = Math.max(0.014, 2.2 * fall), length = need / 1e6 / count / fall - width
    if (length <= longest || (count >= 4 && f === 10)) {
      const l = Math.max(0.08, length), pluck = wind * l * width * 1000 * (fall / KEYFALL)
      if (pluck > heavy && count < 3) break
      return { key, load, need, count, length: l, width, fall, pluck }
    }
  }
}
/** A division is never changed in place, so what was worked out for it holds while pitch, tuning and wind are the same. */
function kept<T>(make: (o: OrganDesign, d: Division) => T) {
  const all = new WeakMap<Division, { on: string; v: T }>()
  return (o: OrganDesign, d: Division): T => { const on = `${o.a}|${temperOf(o).cents.join()}|${windOf(o, d)}`, had = all.get(d); if (had?.on === on) return had.v; const v = make(o, d); all.set(d, { on, v }); return v }
}
export const palletsOf = kept((o, d): Pallet[] => {
  const wind = windOf(o, d), out: Pallet[] = []
  for (let key = d.from; key <= d.to; key++) {
    let load = 0; for (const s of d.stops) for (const r of pipesOf(d, s, key)) load += way(pipe(s, rankHz(o, key, r.feet), wind, key), wind) * r.count * ((KINDS[s.kind] as Kind).beat ? 2 : 1)
    if (load) out.push(palletFor(key, load, wind))
  }
  return out
})

/** What the small bellows of a lever action leave for the finger, in grams. */
const LEVER = 60
/** Weight to break at a key of each keyboard, alone and with every coupler that is fitted to it. */
export interface Touch { division: Division; pallets: Pallet[]; at: (key: number) => number; coupled: (key: number) => number; joined: string[] }
export function touchOf(o: OrganDesign): Touch[] {
  const made = new Map(o.divisions.map(d => [d.id, palletsOf(o, d)]))
  const own = (id: string, key: number) => { const p = made.get(id as Division['id'])?.find(q => q.key === key); return !p ? 0 : o.action === 'lever' && id !== 'pedal' ? Math.min(LEVER, p.pluck) : p.pluck }
  return o.divisions.map(d => {
    const with_ = o.couplers.filter(c => c.on === d.id)
    // A lever stands between the keys and the couplers, so they add nothing to it.
    return { division: d, pallets: made.get(d.id)!, at: key => own(d.id, key), coupled: key => own(d.id, key) + (o.action === 'lever' ? 0 : with_.reduce((t, c) => t + own(c.adds, key + (c.up ?? 0)), 0)), joined: with_.map(c => o.divisions.find(x => x.id === c.adds)?.name ?? '') }
  })
}

/** Width, in metres, that a stop's slide and the pipes over it take on a chest. Pipes longer than four feet stand off it, on wind led to them. */
const ON_CHEST = 1.35
export function strip(o: OrganDesign, d: Division, s: Stop) {
  let widest = 0, most = 1, tall = 0
  for (let key = d.from; key <= d.to; key++) { const ranks = pipesOf(d, s, key); most = Math.max(most, ranks.reduce((t, r) => t + r.count, 0)); for (const r of ranks) { const p = pipe(s, rankHz(o, key, r.feet), windOf(o, d), key); if (p.length + p.foot <= 2.9) tall = Math.max(tall, p.length + p.foot); if (p.length <= ON_CHEST) widest = Math.max(widest, p.width) } }
  const many = COMPOUND.includes(s.kind) ? most : (KINDS[s.kind] as Kind).beat ? 2 : 1
  // The pipes of one rank stand in two rows, each in the gaps of the other. Those of a mixture are small, and stand close.
  return { wide: many > 1 ? Math.min(1.5, 0.04 + Math.min(widest, 0.05) * 0.85 * many) : 0.035 + Math.max(0.03, widest) * 1.25, tall, widest }
}
/** A wind chest: one channel for each key, and one slide for each stop. */
export interface Chest { length: number; depth: number; tall: number; channels: number; strips: { stop: Stop; wide: number }[] }
export const chestOf = kept((o, d): Chest => {
  const pallets = palletsOf(o, d), strips = d.stops.map(s => ({ stop: s, ...strip(o, d, s) })); let length = 0.1
  for (const p of pallets) {
    let pipeWide = 0; for (const s of d.stops) for (const r of pipesOf(d, s, p.key)) { const q = pipe(s, rankHz(o, p.key, r.feet), windOf(o, d), p.key); if (q.length <= ON_CHEST) pipeWide = Math.max(pipeWide, q.width * 0.6) }
    length += Math.max(p.width + 0.009, pipeWide + 0.006)
  }
  return { length, depth: strips.reduce((t, s) => t + s.wide, 0.08), tall: Math.max(0.3, ...strips.map(s => s.tall)), channels: pallets.length, strips: strips.map(({ stop, wide }) => ({ stop, wide })) }
})

/** The trunk that feeds a keyboard: wide enough that the wind in it loses no more than a fortieth of its pressure to its own speed. */
export function trunkFor(flow: number, wind: number) { const speed = Math.sqrt((2 * (wind * WATER) / 40) / AIR), area = flow / 1000 / speed; return { speed, area, side: Math.sqrt(area) } }
