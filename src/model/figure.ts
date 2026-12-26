import { derive, PIED, type BayDesign, type Dims } from './params'
import { withDrawn } from './compass'
import { clamp } from './store'

/** The three heights of the figure, as shares of the vault height. */
export type Knot = 'figureLow' | 'figureMid' | 'figureHigh'
const KNOTS: Knot[] = ['figureLow', 'figureMid', 'figureHigh']
const GAP = 0.06
const tidy = (v: number) => Math.round(v * 1e4) / 1e4

/** The diagonals always leave a little room between the lines, whatever a file says. */
export function knots(d: BayDesign) {
  const mid = Math.min(1 - 2 * GAP, Math.max(2 * GAP, d.figureMid))
  return { low: Math.min(mid - GAP, Math.max(GAP, d.figureLow)), mid, high: Math.max(mid + GAP, Math.min(1 - GAP, d.figureHigh)) }
}

/**
 * Moves one line of the figure. The storeys hang from the lines, so each keeps its place between its neighbours: the
 * wall below the line stretches as the wall above it is squeezed.
 */
export function moveKnot(d: BayDesign, knot: Knot, share: number): Partial<BayDesign> {
  const k = knots(d), from = [0, k.low, k.mid, k.high, 1], to = [...from], i = KNOTS.indexOf(knot) + 1
  if (knot === 'figureMid') {
    to[2] = Math.min(0.78, Math.max(0.22, share))
    // The inner figure is hung from the middle line and travels with it.
    to[1] = (k.low / k.mid) * to[2]; to[3] = 1 - ((1 - k.high) / (1 - k.mid)) * (1 - to[2])
  } else to[i] = Math.min(from[i + 1] - GAP, Math.max(from[i - 1] + GAP, share))
  // The triangle has no inner figure, so only its middle line carries the storeys.
  const use = d.scheme === 'triangulum' ? [0, 2, 4] : [0, 1, 2, 3, 4], a = use.map(n => from[n]), b = use.map(n => to[n])
  const carry = (y: number) => { for (let n = 1; n < a.length; n++) if (y <= a[n]) return b[n - 1] + ((y - a[n - 1]) / (a[n] - a[n - 1])) * (b[n] - b[n - 1]); return y }
  const g = derive(d), arcade = clamp('arcadeShare', carry(d.arcadeShare))
  return {
    figureLow: tidy(to[1]), figureMid: tidy(to[2]), figureHigh: tidy(to[3]), arcadeShare: tidy(arcade),
    triforiumShare: tidy(clamp('triforiumShare', carry(d.arcadeShare + d.triforiumShare) - arcade)),
    vaultRise: tidy(clamp('vaultRise', ((1 - carry(g.spring / g.H)) * g.H) / g.va)),
  }
}

export type P3 = [number, number, number]
export type FigureView = 'section' | 'elevation' | 'plan' | 'other'
/** One line that can be taken hold of. `at` is where it stands, in metres along `axis`. */
export interface Guide {
  id: string; name: string; axis: 'x' | 'y' | 'z'; at: number
  segments: [P3, P3][]
  /** Drawn faintly, because it belongs to the building and not to the figure. */
  faint?: boolean
  /** Sloping lines give way to level ones where they cross. */
  sloping?: [P3, P3][]
  snaps: { at: number; label: string }[]
  /** What a position is called when it falls on no snap. */
  say: (at: number) => string
  /** `exact` keeps a proportion true where a mason's half foot would blur it. */
  move: (at: number, exact?: boolean) => Partial<BayDesign>
  /** The length to read out, in metres. */
  size: (at: number) => number
}

const R3 = Math.sqrt(3) / 2, PHI = (Math.sqrt(5) - 1) / 2
const SHARES: [number, string][] = [[1 / 4, '1 : 4'], [1 / 3, '1 : 3'], [1 - PHI, 'golden section'], [1 / 2, '1 : 2'], [3 / 5, '3 : 5'], [PHI, 'golden section'], [2 / 3, '2 : 3'], [Math.SQRT1_2, '1 : √2'], [3 / 4, '3 : 4']]
const TO_NAVE: [number, string][] = [[1 / 3, '1 : 3'], [2 / 5, '2 : 5'], [1 / 2, '1 : 2'], [PHI, 'golden section'], [2 / 3, '2 : 3'], [Math.SQRT1_2, '1 : √2'], [3 / 4, '3 : 4'], [1, 'square']]
const feet = (v: number, exact = false) => (exact ? Math.round((v / PIED) * 100) / 100 : Math.round((v / PIED) * 2) / 2)

/** The corners of the figure in the cross section, in metres. */
export function figure(d: BayDesign, g: Dims) {
  const k = knots(d), T = g.total / 2, y = (s: number) => s * g.H
  return { T, low: y(k.low), mid: y(k.mid), high: y(k.high), xl: (T * k.low) / k.mid, xh: (T * (1 - k.high)) / (1 - k.mid), xm: T * (1 - k.mid) }
}

/** The lines that can be moved, each with the places it likes to rest. */
export const guides = (d: BayDesign, g: Dims, view: FigureView, z: number, reach = g.L): Guide[] => { const l = own(d, g, view, z, reach); return view === 'other' ? l : withDrawn(l, d.drawn, view) }
function own(d: BayDesign, g: Dims, view: FigureView, z: number, reach = g.L): Guide[] {
  const f = figure(d, g), T = f.T, out: Guide[] = []
  const share = (v: number) => `${((v / g.H) * 100).toFixed(0)}% of the height`
  if (view === 'plan') {
    const y = g.H + 60, h = g.L / 2
    const across = (id: string, name: string, at: number, base: number, size: Guide['size'], move: Guide['move']): Guide => ({
      id, name, axis: 'x', at, move, size, segments: [1, -1].map(s => [[s * at, y, -h], [s * at, y, h]]), say: v => `${((v - base) / g.N).toFixed(2)} of the nave`,
      snaps: id === 'aisle' ? TO_NAVE.map(([r, label]) => ({ at: base + r * g.N, label: `${label} to the nave` })) : [{ at: g.A, label: 'aisle half the nave' }],
    })
    out.push({ ...across('nave', 'Nave span', g.a, 0, v => v * 2, (v, e) => ({ naveSpan: clamp('naveSpan', feet(v * 2, e)) })), say: v => `${((v * 2) / g.L).toFixed(2)} bays wide`, snaps: [[1, 'square'], [1.5, '3 : 2'], [2, '2 : 1']].map(([r, l]) => ({ at: (g.L * (r as number)) / 2, label: `${l as string} to the bay` })) })
    out.push(across('aisle', 'Aisle span', g.outer, g.a, v => v - g.a, (v, e) => ({ aisleSpan: clamp('aisleSpan', feet(v - g.a, e)) })))
    out.push({
      id: 'bay', name: 'Bay length', axis: 'z', at: h, segments: [1, -1].map(s => [[-g.outer, y, s * h], [g.outer, y, s * h]]), say: v => `${((v * 2) / g.N).toFixed(2)} of the nave`,
      snaps: TO_NAVE.map(([r, label]) => ({ at: (r * g.N) / 2, label: `${label} to the nave` })), move: (v, e) => ({ bayLength: clamp('bayLength', feet(v * 2, e)) }), size: v => v * 2,
    })
    return out
  }
  const flat = view === 'elevation', level = (yy: number, x = T): [P3, P3] => (flat ? [[0, yy, -reach], [0, yy, reach]] : [[-x, yy, z], [x, yy, z]])
  const simple = SHARES.map(([r, label]) => ({ at: r * g.H, label }))
  const line = (id: Knot, name: string, at: number, x: number, sloping?: [P3, P3][]): Guide => ({ id, name, axis: 'y', at, segments: [level(at, x)], sloping, snaps: simple, say: share, size: v => v, move: v => moveKnot(d, id, v / g.H) })
  const tri = d.scheme === 'triangulum', P = (x: number, yy: number): P3 => [x, yy, z]
  const legs: [P3, P3][] = flat ? [] : tri ? [[P(-f.xm, f.mid), P(0, 0)], [P(f.xm, f.mid), P(0, 0)]] : [1, -1].flatMap(s => [[P(0, 0), P(s * T, f.mid)], [P(s * T, f.mid), P(0, g.H)]] as [P3, P3][])
  out.push(line('figureMid', 'Middle line', f.mid, tri ? f.xm : T, legs))
  if (!tri) out.push(line('figureLow', 'Lower line', f.low, f.xl), line('figureHigh', 'Upper line', f.high, f.xh))

  out.push({
    id: 'crown', name: 'Vault height', axis: 'y', at: g.H, segments: [tri && !flat ? [P(-T * 0.08, g.H), P(T * 0.08, g.H)] : level(g.H)],
    snaps: [{ at: g.total, label: 'the square, height equals width' }, { at: g.total * R3, label: 'the equilateral triangle' }, ...[2, 2.5, 3].map(r => ({ at: r * g.N, label: `${r} times the nave` }))],
    say: v => `${(v / g.total).toFixed(2)} of the full width`,
    size: v => v,
    move: (v, e) => (Math.abs(v - g.total) < 1e-6 ? { scheme: 'quadratum' } : Math.abs(v - g.total * R3) < 1e-6 ? { scheme: 'triangulum' } : { scheme: 'free', vaultHeight: clamp('vaultHeight', feet(v, e)) }),
  })
  // The storeys themselves, which can be set on a line of the figure.
  const onFigure = [{ at: f.mid, label: 'on the middle line' }, ...(tri ? [] : [{ at: f.low, label: 'on the lower line' }, { at: f.high, label: 'on the upper line' }]), ...simple], top = d.arcadeShare + d.triforiumShare
  const storey = (id: string, name: string, at: number, move: Guide['move']): Guide => ({ id, name, axis: 'y', at, segments: [level(at, g.a)], faint: true, snaps: onFigure, say: share, size: v => v, move })
  out.push(
    storey('arcadeTop', 'Top of the arcade', g.arcadeTop, v => { const a = clamp('arcadeShare', Math.min(top - 0.03, v / g.H)); return { arcadeShare: tidy(a), triforiumShare: tidy(clamp('triforiumShare', top - a)) } }),
    storey('triforiumTop', 'Top of the triforium', g.triTop, v => ({ triforiumShare: tidy(clamp('triforiumShare', v / g.H - d.arcadeShare)) })),
    storey('spring', 'Springing of the vault', g.spring, v => ({ vaultRise: tidy(clamp('vaultRise', (g.H - v) / g.va)) })),
  )
  if (!flat && !tri) {
    out.push({
      id: 'aisle', name: 'Aisle span', axis: 'x', at: T, segments: [1, -1].map(s => [P(s * T, 0), P(s * T, g.H)]), size: v => v - g.a, snaps: TO_NAVE.map(([r, label]) => ({ at: g.a + r * g.N, label: `${label} to the nave` })), 
      say: v => `${((v - g.a) / g.N).toFixed(2)} of the nave`, move: (v, e) => ({ aisleSpan: clamp('aisleSpan', feet(v - g.a, e)) }),
    })
  }
  return out
}
