import { openness } from './analyse'
import type { BelfryDesign, Opening, Tower } from './design'
import { layout, type Seat } from './layout'

/**
 * How far the bells are heard. Sources and estimates are in sources.md, under "How far bells carry".
 * The sound fills the bell chamber, leaves through what is open, spreads out, and is worn down by air and ground.
 */
export interface Carry {
  /** Sound made by the bells, and what leaves the towers, dB(A) against a picowatt. */
  made: number; out: number
  /** Share of the sound that finds its way out of the towers. */
  escapes: number
  /** Lowest note of the ring, Hz, and the height of the bells above the ground, m. */
  deepest: number; high: number
  /** dB(A) for someone in the square, 50 m away. */
  near: number
  /** How far it calls over an ordinary day, and how far it can be made out on a still evening, m. */
  calls: number; reaches: number
  /** dB(A) at a distance. */
  at: (d: number, still: boolean) => number
}

/** What one kilogram of ringing bronze gives, dB(A). Set by bells measured in Sydney and agrees with those in Valencia. */
const VOICE = 86
/** A bell is heard over an ordinary day's work above this, and made out on a still evening above that, dB(A). */
export const DAY = 45, EVENING = 20
/** What air swallows, dB a kilometre at 10 °C and 70% damp (ISO 9613-2, table 2). */
const AIR: [number, number][] = [[63, 0.1], [125, 0.4], [250, 1], [500, 1.9], [1000, 3.7], [2000, 9.7], [4000, 32.8]]
export function swallowed(hz: number) { const x = Math.log2(Math.min(4000, Math.max(63, hz)) / 63), i = Math.min(5, Math.floor(x)), t = Math.min(1, x - i); return Math.exp(Math.log(AIR[i][1]) * (1 - t) + Math.log(AIR[i + 1][1]) * t) }
/** How much less the ear makes of a low note, dB (the A curve of IEC 61672). */
const ear = (f: number) => { const q = f * f; return 20 * Math.log10((12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2))) + 2 }
/** The tones in one stroke, against the note that is heard, and how strong each is, dB. Our own estimate. */
const TONES: [number, number][] = [[0.5, -6], [1, -3], [1.2, -3], [1.5, -12], [2, 0], [3, -3], [4, -5], [5.3, -9]]

const pow = (db: number) => 10 ** (db / 10), db = (p: number) => 10 * Math.log10(Math.max(1e-12, p))
/** How hard the clapper strikes. A wide swing throws it harder, and a hammer strikes more softly than either. Our own estimate. */
export const stroke = (s: Pick<Seat, 'how' | 'hang'>) => (s.how === 'still' ? -3 : s.how === 'full' ? 2 : db((1 - Math.cos(Math.min(1.9, s.hang.angle))) / (1 - Math.cos((55 * Math.PI) / 180))) - (s.how === 'balanced' ? 1 : 0))
/** Open area of a row of openings on one face, m². */
const area = (o: Opening) => o.at.length * o.width * (o.spring - o.sill + 0.7 * o.rise)
/** Boards turn the sound. Flat ones send it out to the fields and steep ones down to the square. dB, our own estimate. */
export const aim = (d: Pick<BelfryDesign, 'gap' | 'slope'>, down: number) => { if (d.gap < 0.02) return 0; const s = (d.slope * Math.PI) / 180, near = Math.min(1, down / 0.6); return db(0.5 + Math.cos(s) ** 2) * (1 - near) + db(0.5 + Math.sin(s) ** 2) * near }

/** Share of the sound that leaves a tower. Bare stone swallows little, so what is open takes most of it. */
export function escape(d: BelfryDesign, t: Tower) {
  const open = 4 * t.openings.reduce((s, o) => s + area(o), 0) * openness(d, t.clear), stone = 4 * t.inside * t.height * 0.03 + 2 * t.inside ** 2 * 0.1 + d.count * 0.4
  return { share: open / (open + stone), open, stone }
}

export function carry(d: BelfryDesign, towers: Tower[]): Carry {
  const parts: { hz: number; level: number; y: number }[] = []; let made = 0, out = 0, deepest = Infinity, weight = 0, high = 0
  for (const f of layout(d, towers)) {
    if (!f.seats.length) continue
    const share = escape(d, f.tower).share
    for (const s of f.seats) {
      const p = pow(VOICE + db(s.bell.mass) + stroke(s)), all = TONES.reduce((a, [k, v]) => a + pow(v + ear(k * s.bell.hz)), 0), y = f.tower.openings.length ? f.tower.openings.reduce((a, o) => a + (o.sill + o.spring) / 2, 0) / f.tower.openings.length : s.y
      made += p; out += p * share; weight += s.bell.mass; high += y * s.bell.mass; deepest = Math.min(deepest, s.bell.hz)
      for (const [k, v] of TONES) parts.push({ hz: k * s.bell.hz, level: db((p * share * pow(v + ear(k * s.bell.hz))) / all), y })
    }
  }
  const at = (x: number, still: boolean) => db(parts.reduce((sum, q) => {
    const up = Math.max(1, q.y - 1.7), r = Math.hypot(x, up), ground = Math.max(0, 4.8 - ((q.y + 1.7) / r) * (17 + 300 / r))
    // By day the air is warmest near the ground and bends sound up over the listener. Height puts that off.
    const lost = Math.sqrt(2 * 8000) * (Math.sqrt(q.y) + Math.sqrt(1.7)), shade = still || x <= lost ? 0 : 20 * Math.min(1, (x / lost - 1) / 0.6)
    return sum + pow(q.level + 3 - 11 - 20 * Math.log10(r) - ground - shade - (swallowed(q.hz) * r) / 1000 + aim(d, Math.atan2(up, x)))
  }, 0))
  const far = (least: number, still: boolean) => { if (!parts.length) return 0; let x = 20, best = 0; for (; x < 40000; x *= 1.02) { if (at(x, still) >= least) best = x; else if (x > 200) break } return best }
  return { made: db(made), out: db(out), escapes: made ? out / made : 0, deepest, high: weight ? high / weight : 0, near: at(50, true), calls: far(DAY, false), reaches: far(EVENING, true), at }
}
