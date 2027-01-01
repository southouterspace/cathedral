import { graded } from '../masonry/strength'
import { derive, type BayDesign, type Dims } from '../model/params'
import { holds, pressed, quick } from '../structure/core'
import { rockAt } from '../masonry/quarries'
import { strain, swell, waveOf, type Wave } from './wave'

const G = 9.81
/** Steps along a bay when its plan is added up. */
const N = 240
/** Strips and heights at which the wall is judged. */
const STRIPS = 48, LIFTS = 12
/** The crest is judged as an upright strip one metre wide with no help from its neighbours, so this errs on the safe side. */
export interface Stand { safety: number; /** What decides it. */ by: 'lean' | 'crush' | 'tendons'; /** The furthest that any part of the wall stands out of plumb with its foot, m. */ lean: number }

/** `roof` is what the roof of the aisle lays on a metre of the wall, N. */
export function standing(d: BayDesign, g: Dims, w: Wave, roof: number): Stand {
  const mat = graded(rockAt(d, 'wall'), d.masonry, g.outerWall), t = g.outerWall, lift = (t * (w.high / LIFTS) * mat.density * G), hold = d.waveCore === 'tendons' ? quick(pressed(d, 'wall', t, 1)) : null
  let worst: Stand = { safety: Infinity, by: hold ? 'tendons' : 'crush', lean: 0 }, lean = 0
  for (let i = 0; i <= STRIPS; i++) {
    const z = (i / STRIPS - 0.5) * w.bay, x = Array.from({ length: LIFTS + 1 }, (_, k) => swell(w, (k / LIFTS) * w.high, z)), head = x[LIFTS]; lean = Math.max(lean, ...x.map(v => Math.abs(v - x[0])))
    // Down from the head, each bed carries the roof and all the wall above it, which may stand out beyond it.
    let load = roof, moment = roof * head
    for (let k = LIFTS - 1; k >= 0; k--) {
      load += lift; moment += (lift * (x[k] + x[k + 1])) / 2
      const off = Math.abs(moment / load - x[k]), tip = t / 2 / Math.max(off, t * 0.025), grip = 2 * Math.max(0, t / 2 - off), crush = grip > 0 ? (mat.strength * 1e6 * grip) / load : 0, safety = hold ? holds(hold, load, load * off) : Math.min(tip, crush)
      if (safety < worst.safety) worst = { safety, by: hold ? 'tendons' : tip <= crush ? 'lean' : 'crush', lean: 0 }
    }
  }
  return { ...worst, lean }
}

/** How much stiffer one bay of the wall is at a height than a straight wall of the same thickness, when it is bent outwards as one piece. */
export function stiffer(w: Wave, t: number, y: number) {
  const xs = Array.from({ length: N }, (_, i) => swell(w, y, ((i + 0.5) / N - 0.5) * w.bay)), mid = xs.reduce((a, b) => a + b, 0) / N
  return 1 + (12 * xs.reduce((a, x) => a + (x - mid) ** 2, 0)) / N / t ** 2
}
/** What a mason needs to know of the wave. */
export function measures(d: BayDesign, g = derive(d)) {
  const w = waveOf(d, g); if (!w) return null
  const { run, twist } = strain(w), high = d.masonry?.course ?? 0.36, long = high * (d.masonry?.long ?? 1.8)
  return {
    wave: w,
    /** The furthest that any part stands out of plumb with the foot below it, m. */
    out: Math.max(...Array.from({ length: 97 }, (_, i) => (i / 96 - 0.5) * w.bay).flatMap(z => [0.25, 0.5, 0.75, 1].map(h => Math.abs(swell(w, w.high * h, z) - swell(w, 0, z))))),
    /** How far out of flat one corner of the longest stone lies, m: the face of each is a little twisted. */
    twist: twist * high * long,
    /** The wall is as deep as ever across the church, so where the wave runs steepest it is thinner, m. */
    thin: g.outerWall / Math.hypot(1, run),
    stiff: [stiffer(w, g.outerWall, 0), stiffer(w, g.outerWall, w.high)] as [foot: number, top: number],
  }
}
