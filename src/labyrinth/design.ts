/** Which rings meet beside the way in. `mate[i]` is the ring that ring i is joined to, where 0 is the floor outside and one more than the last ring is the middle. -1 is never used on that side. */
export type Mates = number[]
export type Outline = 'round' | 'octagon' | 'square'
export type Stone = 'dark' | 'marble' | 'bronze'
export type Ground = 'limestone' | 'marble' | 'dark'
/**
 * A labyrinth of rings cut by axes. Between two axes every ring is walked once from end to end, so that the whole
 * pattern is said by what happens where the rings meet an axis.
 */
export interface Maze {
  rings: number
  /** Axes, with the one of the way in. */
  arms: number
  /** For each axis but the way in: r is there if the way turns from ring r to the next one, on both sides of the axis. All other rings pass through. */
  turns: number[][]
  /** The two sides of the way in: where the first quarter begins, and where the last one ends. */
  first: Mates; last: Mates
  /** To which hand one first turns. */
  hand: 'left' | 'right'
  outline: Outline
  /** Metres across, or as wide as the nave allows. */
  size: number | null
  /** The middle and the line, as parts of the whole width and of one way. */
  core: number; line: number
  /** Whether the dark stone is the line between the ways, or the way itself. */
  lay: 'line' | 'way'
  heart: 'bare' | 'petals' | 'cross'; petals: number
  /** The ring of cusps round the outside. */
  teeth: boolean
  stone: Stone; ground: Ground
  place: 'nave' | 'crossing'
  /** How far down the nave, from the crossing to the west door, or where it has always lain. */
  along: number | null
}
export const LEAST = { rings: 3, arms: 1 } as const, MOST = { rings: 15, arms: 8, size: 20 } as const
/** The middle may grow to this part of the width to make room for the walks beside the way in. */
export const WIDEST_CORE = 0.45

/** What may stand on each side of the way in. With an odd number of rings the way out to the middle lies on the far side, and with an even one on the near side. */
export const sidesOf = (rings: number): { first: [number, number]; last: [number, number] } => (rings % 2 ? { first: [0, rings], last: [1, rings + 1] } : { first: [0, rings + 1], last: [1, rings] })
/** Turns a list of pairs into mates. */
export const mates = (rings: number, pairs: [number, number][]): Mates => { const m = Array<number>(rings + 2).fill(-1); for (const [a, b] of pairs) { m[a] = b; m[b] = a } return m }
export const pairsOf = (m: Mates) => m.flatMap((b, a): [number, number][] => (b > a ? [[a, b]] : []))
/** How many walks beside the way in lie before the line outside ring i + 1. */
export const before = (m: Mates, i: number) => pairsOf(m).filter(([a, b]) => a <= i && b > i).length
/** How many walks pass ring r on their way to another. */
export const passing = (m: Mates, r: number) => pairsOf(m).filter(([a, b]) => a < r && b > r).length

/** The pairs must nest, or two walks would cross. */
export function sound(m: unknown, rings: number, [from, to]: [number, number]): m is Mates {
  if (!Array.isArray(m) || m.length !== rings + 2) return false
  for (let i = 0; i < m.length; i++) if (i < from || i > to ? m[i] !== -1 : !Number.isInteger(m[i]) || m[i] < from || m[i] > to || m[i] === i || m[m[i]] !== i) return false
  const open: number[] = []; for (let i = from; i <= to; i++) { if (m[i] > i) open.push(m[i]); else if (open.pop() !== i) return false }
  return true
}
/** The least part of the width that the middle needs, so that the walks beside the way in and every turn find room. */
export function coreLeast(z: Pick<Maze, 'rings' | 'arms' | 'first' | 'last'>): number {
  for (let c = 0.1; c <= 0.7; c += 0.01) {
    const w = (1 - c) / z.rings, ok = Array.from({ length: z.rings }, (_, i) => i + 1).every(r => { const at = 1 - r * w, n = Math.max(passing(z.first, r), passing(z.last, r)) + 1; return (n + 0.2) * w <= at * 0.97 && (z.arms < 2 || (n + 1.15) * w <= (at * 2 * Math.PI) / z.arms) })
    if (ok) return Math.round(c * 100) / 100
  }
  return 1
}
export const coreOf = (z: Maze) => Math.max(z.core, coreLeast(z))

const num = (v: unknown, a: number, b: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or)
const one = <T extends string>(v: unknown, list: readonly T[], or: T): T => (list.includes(v as T) ? (v as T) : or)
/** Turns that can lie together on one axis: no ring can turn two ways at once. */
export const spaced = (list: number[], rings: number) => [...new Set(list)].filter(r => Number.isInteger(r) && r > 0 && r < rings).sort((a, b) => a - b).reduce<number[]>((s, r) => (s.at(-1) === r - 1 ? s : [...s, r]), [])

/** Reads a labyrinth from a saved design. An empty string is that of Chartres, and a broken pattern gives null. */
export function readMaze(s: string): Maze | null {
  if (!s) return null
  let x: Record<string, unknown>; try { x = JSON.parse(s.slice(0, 4000)) } catch { return null }
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null
  const rings = Math.round(num(x.rings, LEAST.rings, MOST.rings, 0)), arms = Math.round(num(x.arms, LEAST.arms, MOST.arms, 0)), sides = sidesOf(rings)
  if (!rings || !arms || !Array.isArray(x.turns) || x.turns.length !== arms - 1 || !x.turns.every(Array.isArray) || !sound(x.first, rings, sides.first) || !sound(x.last, rings, sides.last)) return null
  const z: Maze = {
    rings, arms, turns: (x.turns as number[][]).map(t => spaced(t, rings)), first: x.first, last: x.last, hand: one(x.hand, ['left', 'right'], 'left'), outline: one(x.outline, ['round', 'octagon', 'square'], 'round'),
    size: typeof x.size === 'number' && Number.isFinite(x.size) ? num(x.size, 2, MOST.size, 12) : null, core: num(x.core, 0.1, WIDEST_CORE, 0.245), line: num(x.line, 0.08, 0.6, 0.194), lay: one(x.lay, ['line', 'way'], 'line'),
    heart: one(x.heart, ['bare', 'petals', 'cross'], 'bare'), petals: Math.round(num(x.petals, 3, 12, 6)), teeth: x.teeth === true, stone: one(x.stone, ['dark', 'marble', 'bronze'], 'dark'), ground: one(x.ground, ['limestone', 'marble', 'dark'], 'limestone'),
    place: one(x.place, ['nave', 'crossing'], 'nave'), along: typeof x.along === 'number' && Number.isFinite(x.along) ? num(x.along, 0, 1, 0.5) : null,
  }
  return coreLeast(z) <= WIDEST_CORE ? z : null
}
const ORDER = ['rings', 'arms', 'turns', 'first', 'last', 'hand', 'outline', 'size', 'core', 'line', 'lay', 'heart', 'petals', 'teeth', 'stone', 'ground', 'place', 'along'] as const satisfies (keyof Maze)[]
/** Always in the same order, so that two that are alike are written alike. */
export const writeMaze = (z: Maze | null) => (z ? JSON.stringify(Object.fromEntries(ORDER.map(k => [k, z[k]]))) : '')
/** Two labyrinths with the same way, whatever their size and stone. */
export const sameWay = (a: Maze, b: Maze) => JSON.stringify([a.rings, a.arms, a.turns, a.first, a.last]) === JSON.stringify([b.rings, b.arms, b.turns, b.first, b.last])
