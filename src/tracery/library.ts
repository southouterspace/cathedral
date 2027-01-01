import type { P2 } from '../build/mesh'
import { PLAIN, ringOf, type Stroke, type Tracery } from './design'

/** A wheel to begin from. */
export interface Start { id: string; name: string; note: string; group: 'wheel' | 'billings'; design: Tracery }
/** A point so many degrees round from the top, and so far out. */
export const at = (deg: number, r: number): P2 => [Math.sin((deg * Math.PI) / 180) * r, Math.cos((deg * Math.PI) / 180) * r]
const round = (c: P2, r: number, light = false): Stroke => ({ kind: 'circle', c, r, ...(light ? { light } : {}) })
/** The same line, set forward or back. */
const set = (s: Stroke, rise: number): Stroke => ({ ...s, rise })
const curve = (a: P2, b: P2, bend = 0, flow = false): Stroke => ({ kind: 'curve', a, b, bend, ...(flow ? { flow } : {}) })
const made = (p: Partial<Tracery>): Tracery => ({ ...PLAIN, eye: false, ...p })
const { d: D, q: Q } = ringOf(3), SPREAD = (2 * Math.asin(Q / 2) * 180) / Math.PI
const INNER = ringOf(12), EYE = INNER.d - INNER.q
/** The round that touches the rim and both its neighbours in the ring, for any number of them. */
export const nook = (n: number) => { const { d, q } = ringOf(n), c = Math.cos(Math.PI / n), r = (1 + d * d - 2 * d * c - q * q) / (2 * (1 + q - d * c)); return { d: 1 - r, r } }

const NOOK = nook(3).r

export const STARTS: Start[] = [
  { id: 'six', name: 'Six about one', note: 'Seven equal circles in contact, the figure every compass finds first.', group: 'wheel', design: made({ n: 6, eye: true }) },
  { id: 'eight', name: 'Crossed petals', note: 'One curve, mirrored and turned, weaves eight petals through each other.', group: 'wheel', design: made({ n: 8, ring: false, strokes: [curve([0, 0], [0, 1], 0.5), round([0, 0], 0.2)] }) },
  { id: 'twelve', name: 'Wheel of twelve', note: 'Spokes and arches round a middle light, with a ring of circles against the rim.', group: 'wheel', design: made({ n: 12, strokes: [round([0, 0], 0.17), curve(at(15, 0.17), at(15, 0.53)), curve(at(15, 0.53), at(0, EYE), 0.32)] }) },
  { id: 'twelve-double', name: 'Two rings of twelve', note: 'Twelve lights within and twelve circles without, parted by a ring.', group: 'wheel', design: made({ n: 12, eye: true, strokes: [round([0, 0], 0.16), round(at(0, INNER.d * EYE), INNER.q * EYE), curve(at(15, 0.16), at(15, INNER.d * EYE * Math.cos(Math.PI / 12)))] }) },
  { id: 'sixteen', name: 'Sixteen rays', note: 'Straight rays close under round arches, and the arches carry the ring.', group: 'wheel', design: made({ n: 16, strokes: [round([0, 0], 0.2), set(curve(at(11.25, 0.2), at(11.25, 0.64)), -0.4), curve(at(11.25, 0.64), at(0, 0.674), 0.4)] }) },
  { id: 'diagram', name: 'The diagram itself', note: 'Three equal circles in contact in a fourth. All hundred of Billings’ designs grow from it.', group: 'billings', design: made({ n: 3 }) },
  { id: 'xi', name: 'Curves of plate XI', note: 'Three great circles, each through the middles of the other two, woven with the first three.', group: 'billings', design: made({ n: 3, strokes: [round(at(60, 2 - Math.sqrt(3) + 0.0981), 1 - (2 - Math.sqrt(3) + 0.0981))] }) },
  { id: 'xiii', name: 'Curves of plate XIII', note: 'The three circles, turned and drawn again between themselves, and lights set in the corners.', group: 'billings', design: made({ n: 3, strokes: [round(at(60, D), Q), round([0, 0], D)] }) },
  { id: 'xvi', name: 'Curves of plate XVI', note: 'A circle through the three middles, and curves from the rim that turn the whole wheel.', group: 'billings', design: made({ n: 3, way: 'whirl', strokes: [round([0, 0], D), round(at(60 - SPREAD, 1), Q), round(at(-60, 1 - NOOK), NOOK)] }) },
  { id: 'xxi', name: 'Curves of plate XXI', note: 'Circles of the one radius, struck from the rim, and straight lines from middle to middle.', group: 'billings', design: made({ n: 3, strokes: [set(curve([0, D], at(120, D)), -0.6), round(at(60, 1), Q)] }) },
  { id: 'lvii', name: 'Curves of plate LVII', note: 'Six rays, and one curve repeated from the foot of each.', group: 'billings', design: made({ n: 3, ring: false, strokes: [set(curve([0, 0], [0, 1]), -0.5), set(curve(at(60, D), at(60, 1)), -0.5), set(round(at(60, D / 2), D / 2), 0.4), round(at(60 - SPREAD, 1), Q), round(at(SPREAD, 1), Q)] }) },
  { id: 'flow', name: 'Three flames', note: 'One curve that turns over halfway parts each circle in two flames. Only turned, never mirrored.', group: 'billings', design: made({ n: 3, way: 'whirl', strokes: [curve(at(0, D - Q), at(0, 1), 0.8, true), round(at(60, 1 - NOOK), NOOK)] }) },
]
