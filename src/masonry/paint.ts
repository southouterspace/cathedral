import type { SurfaceId } from '../build/stone'
import { bake, grain, hash, noise, smooth, type Surface } from '../view/surfaces'
import { courses, finder, type Coursing } from './courses'
import type { MasonryDesign } from './design'
import { ROW } from './stones'

const PAINTED = ['ashlar', 'dressed', 'web', 'voussoir', 'whole'] as const
export type Painted = (typeof PAINTED)[number]
export const isMasonry = (id: SurfaceId): id is Painted => (PAINTED as readonly string[]).includes(id)

/** How the stones of each surface are laid, or null where there are none to see. */
export function coursing(id: Painted, m: MasonryDesign): Coursing | null {
  if (id === 'ashlar') return courses(m)
  if (id === 'dressed') return courses({ course: m.drum, vary: m.vary * 0.3, long: 1.6, bond: 'running' }, 23)
  if (id === 'web') return courses({ course: m.webCourse, vary: m.vary * 0.5, long: 2, bond: 'random' }, 37)
  return null
}
export const tileOf = (id: Painted, m: MasonryDesign) => coursing(id, m)?.tile ?? 3.2

/** Against stone at about 0.8, before the colour of the quarry is laid over both. */
const MORTAR = { white: [1, 1, 0.99], cream: [0.95, 0.92, 0.84], grey: [0.66, 0.66, 0.65], rose: [0.9, 0.74, 0.66] } as const
const PROUD = { flush: 0.0032, recessed: -0.005, proud: 0.0062 } as const

/** The mark a tool leaves, from 0 to 1, and how deep. Marks are drawn a little coarser than life, or no one would see them. */
function tooled(tool: MasonryDesign['tool'], x: number, y: number, u: number, v: number, t: number, t2: number): number {
  const wave = (a: number, step: number) => Math.sin((a / step) * Math.PI * 2) * 0.5 + 0.5, lean = (t - 0.5) * 1.1
  if (tool === 'axed') { const d = t > 0.5 ? 1 : -1, c = 0.72 + lean * 0.3, a = x * d * c + y * (1.4 - c); return wave(a + noise(u, v, 46, 9) * 0.02, 0.019) * (0.5 + noise(u, v, 90, 8) * 0.9) * 0.0011 }
  if (tool === 'claw') {
    // The toothed blade goes over the face in strokes, each a band of fine lines that does not quite meet the last.
    const a = lean + (t2 > 0.5 ? 0.9 : -0.6), c = Math.cos(a), s = Math.sin(a), along = x * c + y * s, over = -x * s + y * c, band = Math.floor(along / 0.05 + t * 7), cut = hash(band, Math.floor(over / 0.16 + hash(band, 3, 5) * 4), 4)
    return wave(over + cut * 0.006, 0.0105) * (0.35 + cut * 0.65) * 0.0009 + cut * 0.0006
  }
  if (tool === 'drove') { const a = lean * 0.12, along = x * Math.cos(a) + y * Math.sin(a), band = Math.floor(y / 0.055 + t * 5); return wave(along + hash(band, 1, 6) * 0.004, 0.013) * 0.0011 + hash(band, 2, 6) * 0.0004 }
  if (tool === 'pecked') return smooth(0.35, 0.75, noise(u, v, 210, 12)) * 0.0018
  return 0
}

/** The face of the work as it was cut, laid and pointed. */
export function paintMasonry(id: Painted, m: MasonryDesign): Surface {
  const laid = coursing(id, m), tile = laid?.tile ?? 3.2, at = laid && finder(laid), half = m.joint / 2000, seed = { ashlar: 11, dressed: 23, web: 37, voussoir: 53, whole: 67 }[id], lime = MORTAR[m.mortar], proud = PROUD[m.pointing]
  // Webs are seen from far below and were left rougher; the finest stones are whole ones, which a carver worked.
  const wear = id === 'web' ? 0.0025 : id === 'whole' ? 0.0014 : m.tool === 'rubbed' ? 0.0012 : 0.003, tool = id === 'whole' ? 0.45 : 1, px = tile / 1024, dry = m.tool === 'rubbed' ? 0.74 : 0.84
  return bake(tile, (u, v, o) => {
    const x = u * tile, y = v * tile; let d = 9, n = 0
    if (at) { const q = at(x, y); d = q.d; n = q.id } else if (id === 'voussoir') { const r = Math.floor(y / ROW); d = Math.min(y - r * ROW, (r + 1) * ROW - y); n = r }
    const t = hash(n, 3, seed), t2 = hash(n, 5, seed), g = grain(u, v, seed), wob = (noise(u, v, 48, seed + 11) - 0.5) * Math.min(0.006, 0.0015 + half * 0.5)
    const face = smooth(half, half + Math.max(px * 1.1, 0.0025), d + wob), pit = smooth(0.72, 0.86, noise(u, v, 150, seed + 5)) * smooth(0.45, 0.7, noise(u, v, 12, seed + 6))
    const edge = m.draft === 'yes' && id === 'ashlar' ? smooth(half + 0.028, half + 0.034, d) : 1, mark = tooled(m.tool, x, y, u, v, t, t2) * tool * edge
    // A smooth border lies a little lower than the field it frames.
    o.h = face * (0.0035 + (t - 0.5) * 0.0016 + mark + (edge - 1) * 0.002 - pit * 0.0008) + (1 - face) * proud + (g - 0.5) * wear
    const c = 0.8 + (at || id === 'voussoir' ? (t - 0.5) * 0.09 : 0) + (g - 0.5) * 0.18 - pit * 0.06 + (mark - 0.0006) * 30 * face, k = Math.min(1, c * (m.pointing === 'recessed' ? 0.84 + 0.16 * face : 1)), gone = 1 - face, sand = 0.93 + (noise(u, v, 256, seed + 21) - 0.5) * 0.14
    o.r = Math.min(1, k * (1.02 + (t2 - 0.5) * 0.03) * face + lime[0] * sand * gone); o.g = Math.min(1, k * face + lime[1] * sand * gone); o.b = Math.min(1, k * (0.965 - (t2 - 0.5) * 0.045) * face + lime[2] * sand * gone)
    o.rough = dry + g * 0.14; o.block = face * (0.2 + 0.8 * hash(n, 9, seed))
  })
}
