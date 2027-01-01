import { LOW, pipesOf, temperOf, windOf, type Division, type OrganDesign } from './design'
import { bend, KINDS, stopName, type Kind, type Stop } from './stops'
import { keyHz } from './tuning'

/** Speed of sound in a church at about 15 °C, and the weight of its air. */
const SPEED = 340, AIR = 1.22, WATER = 9.80665
/** The Normalmensur: 155.5 mm at the C of eight feet, half as wide sixteen semitones up. A deviation of one half tone is a sixteenth of that. */
export const normal = (up: number, off = 0) => 0.1555 * 2 ** ((off - up) / 16)

export interface Pipe {
  hz: number
  /** Sounding length and width of the body, and the length of the foot under it, in metres. */
  length: number; width: number; foot: number
  mouth: number; cut: number; toe: number
  /** Depth of the slit at the mouth, and thickness of the wall. */
  slit: number; skin: number
  /** Kilograms of metal or wood, and litres of wind each second. */
  mass: number; flow: number
  /** Loudness beside a normal principal of the same note, in decibels. */
  loud: number
}
/** How a stop is made, over all or at one key. */
export const settings = (s: Stop, key?: number): Pick<Kind, 'scale' | 'voice' | 'loud' | 'mouth'> => { const k = KINDS[s.kind], c = key === undefined ? undefined : s.curve, at = (m: 'scale' | 'voice' | 'loud' | 'mouth') => (c ? bend(c[m], key!) : 0); return { scale: (s.scale ?? k.scale) + at('scale'), voice: k.voice ? Math.max(0.3, (s.voice ?? k.voice) + at('voice')) : 0, loud: (s.loud ?? 0) + k.loud + at('loud'), mouth: k.mouth ? Math.min(0.45, Math.max(0.08, (s.mouth ?? k.mouth) + at('mouth'))) : 0 } }
export const metalOf = (s: Stop) => (s.tin === undefined ? (KINDS[s.kind] as Kind).tin : s.tin)

/** Works out one pipe, for a note `hz`, from how its stop is made and blown. */
export function pipe(s: Stop, hz: number, wind: number, key?: number): Pipe {
  const k = KINDS[s.kind] as Kind, { scale, voice, loud, mouth: share } = settings(s, key), tin = metalOf(s), up = 12 * Math.log2(hz / 65.41), p = wind * WATER
  if (k.family === 'reed') {
    const body = { full: 0.92, half: 0.47, short: 0.12 }[k.body as 'full' | 'half' | 'short'] ?? 0.9, length = Math.max(0.05, (SPEED / 2 / hz) * body), width = normal(up, scale) * (k.body === 'half' ? 0.36 : k.body === 'short' ? 0.4 : 0.8)
    const skin = 0.0004 + width * 0.004, mass = tin === null ? length * width * 1.7 * 0.018 * 620 : ((Math.PI * width * length) / (k.body === 'full' ? 1.8 : 1)) * skin * metal(tin) + 0.15 + width * 6
    return { hz, length, width, foot: 0.24 + width * 0.6, mouth: 0, cut: 0, toe: 0, slit: 0, skin, mass, flow: 2.6 * 2 ** (-up / 22) * Math.sqrt(wind / 90), loud }
  }
  const width = normal(up, scale), free = k.body === 'stopped' || k.body === 'chimney', whole = k.body === 'harmonic' && up > 21 ? 2 : 1
  // An open pipe is shorter than half a wave by about five thirds of its width (Cavaillé-Coll's rule). A stopped one is half as long.
  const length = Math.max(0.012, free ? SPEED / 4 / hz - 1.37 * width : (SPEED * whole) / 2 / hz - (5 / 3) * width), foot = Math.min(0.75, 0.15 + width * 1.6)
  // The slit is about a millimetre deep at eight feet, and closes as the pipes grow smaller.
  const mouth = Math.PI * width * share, slit = 0.0013 * 2 ** (-up / 36), blown = p * foot0(1.2)
  // Ising's equation turned round: how high the mouth must be cut for the voice that is wanted.
  const cut = ((2 * blown * slit) / (AIR * (voice * hz) ** 2)) ** (1 / 3), flow = mouth * slit * 0.95 * Math.sqrt((2 * blown) / AIR) * 1000, toe = Math.sqrt(1.2 * width * 1000 * 4 * share) / 1000
  const skin = 0.00035 + width * 0.0055, around = Math.PI * width * (k.body === 'taper' ? 0.82 : 1), mass = tin === null ? (length + 0.05) * (width * 3.6 + 0.08) * (0.008 + width * 0.09) * 680 : (around * length + (Math.PI * width * foot) / 2) * skin * metal(tin)
  // One half tone of width is half a decibel. A wider mouth gives as much more as it is wider.
  return { hz, length, width, foot, mouth, cut, toe, slit, skin: tin === null ? 0.008 + width * 0.09 : skin, mass, flow, loud: loud + (scale - k.scale) * 0.5 + 10 * Math.log10(share / k.mouth) }
}
/** How much of the wind in the chest is left in the foot of the pipe, for a toe hole of a given constant. After McNeil, for 85 mm. */
const foot0 = (toe: number) => Math.max(0.2, 1 - ((6 - toe) ** 2 * 23.1666) / 834)
/** Kilograms in a cubic metre of tin and lead run together. */
const metal = (tin: number) => 1 / (tin / 7290 + (1 - tin) / 11340)

/** The note of a rank of so many feet, on a key. Every rank is tuned pure to the unison of its key. */
export const rankHz = (o: OrganDesign, key: number, feet: number) => keyHz(key, o.a, temperOf(o)) * (8 / feet)

/** How loud the pipes of one rank on a key are played, in decibels beside a principal on 75 mm of wind, and how bright: what lies well above the note is multiplied by so much. */
export function spoken(o: OrganDesign, d: Division, s: Stop, key: number, r: { feet: number; count: number }) {
  const k = KINDS[s.kind] as Kind, set = settings(s, key), wind = windOf(o, d), p = pipe(s, rankHz(o, key, r.feet), wind, key)
  const db = p.loud + 3 * Math.log2(wind / 75) + (r.count > 1 ? 10 * Math.log10(r.count) - 3 : 0) + (k.beat ? -3 : 0)
  // Narrow and low-cut pipes are brighter: what lies above the note grows or shrinks by about three quarters of a decibel for each half tone of width.
  const bright = k.family !== 'reed' ? 10 ** ((-(set.scale - k.scale) * 0.75 + (set.voice - k.voice) * 9 + 3 * Math.log2(wind / 75)) / 20) : 10 ** ((3 * Math.log2(wind / 80)) / 20)
  return { pipe: p, db, bright: Math.min(3, Math.max(0.2, bright)) }
}

export interface StopSheet { stop: Stop; division: Division; pipes: number; keys: number; mass: number; longest: Pipe | null; flow: number; tallest: number }
export function sheet(o: OrganDesign, d: Division, s: Stop): StopSheet {
  let pipes = 0, mass = 0, keys = 0, flow = 0; let longest: Pipe | null = null
  const pair = KINDS[s.kind] as Kind, twice = pair.beat ? 2 : 1
  for (let key = d.from; key <= d.to; key++) {
    const ranks = pipesOf(d, s, key); if (!ranks.length) continue
    keys++
    for (const r of ranks) { const p = pipe(s, rankHz(o, key, r.feet), windOf(o, d), key), n = r.count * twice; pipes += n; mass += p.mass * n; flow += p.flow * n; if (!longest || p.length > longest.length) longest = p }
  }
  return { stop: s, division: d, pipes, keys, mass, longest, flow, tallest: longest ? longest.length + longest.foot : 0 }
}

/** Litres of wind each second for a number of keys held in every division with everything drawn: ten fingers and two feet. */
export function demand(o: OrganDesign, only: (d: Division, s: Stop) => boolean = () => true) {
  let q = 0
  for (const d of o.divisions) {
    const keys = d.id === 'pedal' ? [LOW, LOW + 7] : [48, 52, 55, 60, 64, 67, 72, 76], hands = d.id === 'pedal' ? 1 : 1 / Math.max(1, Math.min(2, o.divisions.filter(x => x.id !== 'pedal').length)) + (o.couplers.some(c => c.adds === d.id) ? 0.5 : 0)
    for (const s of d.stops) if (only(d, s)) for (const key of keys) for (const r of pipesOf(d, s, key)) q += pipe(s, rankHz(o, key, r.feet), windOf(o, d), key).flow * r.count * Math.min(1, hands)
  }
  // A quarter more is lost in the trunks, the chests and the joints of old leather.
  return q * 1.25
}
/** What the bellows give, in litres each second: each wedge opens a quarter of a metre on average, is trodden again every ten seconds, and a third of its wind is lost in filling and through the joints. */
export const supply = (o: Pick<OrganDesign, 'bellows' | 'bellowsArea'>) => (o.bellows * o.bellowsArea * 0.25 * 1000 * (2 / 3)) / 10

export interface Reckoning { stops: StopSheet[]; pipes: number; ranks: number; metal: number; weight: number; demand: number; supply: number; count: number }
export function reckon(o: OrganDesign): Reckoning {
  const stops = o.divisions.flatMap(d => d.stops.map(s => sheet(o, d, s))), pipes = stops.reduce((t, s) => t + s.pipes, 0), mass = stops.reduce((t, s) => t + s.mass, 0)
  return { stops, pipes, ranks: Math.round(stops.reduce((t, s) => t + (s.keys ? s.pipes / s.keys : 0), 0)), metal: mass, weight: mass * 2.6 + pipes * 1.1 + 900, demand: demand(o), supply: supply(o), count: stops.length }
}
export { stopName }
