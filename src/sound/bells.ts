import type { Chance } from './dsp'

/** A bell as its founder and its frame leave it. */
export interface Bell {
  /** Metres across the mouth, and kilograms. */
  diameter: number; mass: number
  /** The note the ear hears when it is struck, in hertz: half the strong partial that founders call the nominal. */
  hz: number
  /** Its name in letters, for the interface. The sound does not use it. */
  note?: string
  /** Seconds between strokes when it swings freely. 0 hangs still and is struck. */
  period: number
  /** Where it hangs, in metres as the viewer counts them. */
  x: number; y: number; z: number
}
/** A tower's bells, biggest first, and how open its sound-holes are: 0 walled up, 1 open to the air. */
export interface Ring { bells: Bell[]; open: number }

/** Four bells tuned D, F, G and A, the first notes of the Te Deum chant, until the tower has its own. */
export const FOUR = [
  { diameter: 1.52, mass: 2300, hz: 293.7, note: 'D4', period: 2.13 }, { diameter: 1.28, mass: 1370, hz: 348.8, note: 'F4', period: 1.87 },
  { diameter: 1.15, mass: 1000, hz: 392, note: 'G4', period: 1.71 }, { diameter: 1.03, mass: 720, hz: 440, note: 'A4', period: 1.57 },
]

/**
 * What the bells are ringing for. Unless another source is named, these follow William Durandus, Rationale I.4.9-14
 * (about 1286), the fullest account of the custom.
 */
export type Occasion = 'hours' | 'mass' | 'elevation' | 'feast' | 'angelus' | 'tolling'
export const OCCASIONS: Record<Occasion, { title: string; about: string; source: string }> = {
  hours: { title: 'The hours of prayer', about: 'At tierce, sext and none one bell rings three times: to call to prayer, to gather, and to begin.', source: 'Durandus, Rationale I.4' },
  mass: { title: 'The call to Mass', about: 'On an ordinary day two bells call the people to Mass or to vespers.', source: 'Durandus, Rationale I.4' },
  elevation: { title: 'The elevation', about: 'A great bell sounds as the Host is lifted up, so that those in the fields may kneel. The custom spread in the thirteenth century. Three strokes are our choice.', source: 'Catholic Encyclopedia, “Altar-Bell”' },
  feast: { title: 'A great feast', about: 'Every bell rings together, the smallest first and the greatest last.', source: 'Catholic Encyclopedia, “Bells”; Durandus, Rationale I.4' },
  angelus: { title: 'The evening Ave', about: 'Three strokes, three times, on the great bell. With each the faithful greet Our Lady in the angel’s words.', source: 'Catholic Encyclopedia, “Angelus Bell” (Wells, 1331)' },
  tolling: { title: 'The passing bell', about: 'It rings three times for a dying man, that all who hear may pray for him: twice for a woman. The bells then chime together.', source: 'Durandus, Rationale I.4.13' },
}

/** One blow of a clapper: when, on which bell, and how hard from 0 to 1. */
export interface Stroke { at: number; bell: number; hit: number }

/** How often a bell sounds when it is rung: its own swing, or a ringer's steady arm if it hangs still. */
export const beat = (b: Bell) => (b.period > 0 ? b.period : Math.max(1.1, 1.75 * Math.sqrt(b.diameter)))

/** One bell swung from rest: the first strokes are light, while it is brought up to its full swing. */
function* swing(bells: Bell[], bell: number, from: number, until: number, c: Chance): Generator<Stroke> {
  let t = from; const every = beat(bells[bell]), swung = bells[bell].period > 0
  for (let n = 0; t < until; n++) {
    const up = swung ? Math.min(1, 0.3 + n * 0.1) : 0.85
    // A clapper never strikes both sides quite alike.
    yield { at: t, bell, hit: Math.min(1, up * (0.9 + c.next() * 0.1) * (n % 2 && swung ? 0.93 : 1)) }
    t += every * (0.93 + 0.07 * up) + c.spread() * 0.015
  }
}
/** Several bells at once, told in the order they are heard. */
function* together(parts: Generator<Stroke>[]): Generator<Stroke> {
  const next = parts.map(p => p.next())
  for (;;) {
    let i = -1; next.forEach((n, k) => { if (!n.done && (i < 0 || n.value.at < (next[i].value as Stroke).at)) i = k })
    if (i < 0) return
    yield next[i].value as Stroke; next[i] = parts[i].next()
  }
}

/** Every stroke that belongs to an occasion, from 0 seconds and without end: after a silence it begins again. */
export function* strokes(bells: Bell[], why: Occasion, c: Chance): Generator<Stroke> {
  const n = bells.length, great = 0; if (!n) return
  // Middling bells call to the daily office. The great one is kept for solemn things.
  const daily = Math.min(n - 1, Math.ceil(n / 2)), single = (bell: number, at: number): Stroke => ({ at, bell, hit: 0.86 + c.next() * 0.1 })
  if (why === 'feast') { yield* together(bells.map((_, i) => swing(bells, i, (n - 1 - i) * (n > 6 ? 2.6 : 4.3), Infinity, c))); return }
  const slow = Math.max(3.2, 3.4 * Math.sqrt(bells[great].diameter))
  for (let t = 0; ;) {
    if (why === 'hours') { const long = beat(bells[daily]) * 9; for (let k = 0; k < 3; k++) { yield* swing(bells, daily, t, t + long, c); t += long + 7 } t += 35 }
    else if (why === 'mass') { const pair = [...new Set([daily, Math.min(n - 1, daily + 1), Math.max(0, daily - 1)])].slice(0, 2); yield* together(pair.sort((a, b) => b - a).map((b, i) => swing(bells, b, t + i * 3, t + 55, c))); t += 95 }
    else if (why === 'elevation') { for (let k = 0; k < 3; k++) yield single(great, t + k * slow); t += 3 * slow + 40 }
    else if (why === 'angelus') { for (let g = 0; g < 3; g++) { for (let k = 0; k < 3; k++) yield single(great, t + k * slow * 0.85); t += 3 * slow * 0.85 + 11 } t += 35 }
    else {
      for (let k = 0; k < 3; k++) { yield single(great, t); t += slow * 1.9 }
      t += 6; yield* together(bells.map((_, i) => swing(bells, i, t + (n - 1 - i) * 0.7, t + 24, c))); t += 70
    }
  }
}

/** A short hearing of bells for someone choosing them: one struck three times, each in turn from the smallest, or all together. */
export function* sample(bells: Bell[], how: 'one' | 'peal' | 'each', c: Chance): Generator<Stroke> {
  if (!bells.length) return
  if (how === 'one') { const w = Math.max(1.8, beat(bells[0])); for (let k = 0; k < 3; k++) yield { at: k * w, bell: 0, hit: 0.9 - k * 0.04 } }
  else if (how === 'each') { const gap = Math.min(1.6, 8 / bells.length); for (let i = bells.length - 1, t = 0; i >= 0; i--, t += gap) yield { at: t, bell: i, hit: 0.88 } }
  else yield* together(bells.map((_, i) => swing(bells, i, ((bells.length - 1 - i) / bells.length) * 2.5, 9, c)))
}
