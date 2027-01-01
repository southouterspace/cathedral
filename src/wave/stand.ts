import { graded } from '../masonry/strength'
import { derive, type BayDesign, type Dims } from '../model/params'
import { holds, pressed, quick } from '../structure/core'
import { rockAt } from '../masonry/quarries'
import { shareAt, sizeAt, waveOf, type Wave } from './wave'

const G = 9.81
/** Steps along a bay when its plan is added up. */
const N = 240
/** The crest is judged as an upright strip one metre wide with no help from its neighbours, so this errs on the safe side. */
export interface Stand { safety: number; /** What decides it. */ by: 'lean' | 'crush' | 'tendons'; /** How far out over the foot the head of a crest stands, m. */ lean: number }

/** `roof` is what the roof of the aisle lays on a metre of the wall, N. */
export function standing(d: BayDesign, g: Dims, w: Wave, roof: number): Stand {
  const mat = graded(rockAt(d, 'wall'), d.masonry, g.outerWall), t = g.outerWall, lean = Math.abs(w.top - w.foot)
  // Straight uprights put the middle of the wall's weight half as far out as its head, and the roof lies on the head itself.
  const wall = t * w.high * mat.density * G, load = wall + roof, off = (wall * lean * 0.5 + roof * lean) / load
  if (d.waveCore === 'tendons') return { safety: holds(quick(pressed(d, 'wall', t, 1)), load, load * off), by: 'tendons', lean }
  const tip = t / 2 / Math.max(off, t * 0.025), grip = 2 * Math.max(0, t / 2 - off), crush = grip > 0 ? (mat.strength * 1e6 * grip) / load : 0
  return { safety: Math.min(tip, crush), by: tip <= crush ? 'lean' : 'crush', lean }
}

/** How much stiffer one bay of the wall is at a height than a straight wall of the same thickness, when it is bent outwards as one piece. */
export function stiffer(w: Wave, t: number, y: number) {
  const s = sizeAt(w, y), xs = Array.from({ length: N }, (_, i) => s * shareAt(w, ((i + 0.5) / N - 0.5) * w.bay)), mid = xs.reduce((a, b) => a + b, 0) / N
  return 1 + (12 * xs.reduce((a, x) => a + (x - mid) ** 2, 0)) / N / t ** 2
}
/** What a mason needs to know of the wave. */
export function measures(d: BayDesign, g = derive(d)) {
  const w = waveOf(d, g); if (!w) return null
  const turn = (Math.PI * w.count) / (w.bay - 2 * w.rest), most = Math.max(Math.abs(w.foot), Math.abs(w.top)), high = d.masonry?.course ?? 0.36, long = high * (d.masonry?.long ?? 1.8)
  return {
    wave: w,
    /** How far out of flat one corner of the longest stone lies, m: the face of each is a little twisted. */
    twist: (Math.abs(w.top - w.foot) / w.high) * turn * high * long,
    /** The wall is as deep as ever across the church, so where the wave runs steepest it is thinner, m. */
    thin: g.outerWall / Math.hypot(1, most * turn),
    stiff: [stiffer(w, g.outerWall, 0), stiffer(w, g.outerWall, w.high)] as [foot: number, top: number],
  }
}
