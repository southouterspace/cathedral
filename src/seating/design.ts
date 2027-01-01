/** How the people take their places: standing and kneeling on the open floor, on oak benches, or on loose chairs of wood and rush. */
export type Kind = 'open' | 'benches' | 'chairs'
/** Where people can be. Each block of the plan belongs to one of these. */
export interface SeatingDesign {
  people: Kind
  /** A bench of stone along the foot of the aisle walls, for the old and the sick. */
  ledge: 'yes' | 'no'
  /** Whether rows also stand in the aisles, in the arms of the cross and under the crossing. */
  aisles: 'yes' | 'no'
  arms: 'yes' | 'no'
  crossing: 'yes' | 'no'
  /** Width for one person, and from the back of one row to the back of the next. Lengths are metres. */
  each: number
  pitch: number
  kneel: 'yes' | 'no'
  /** The way down the middle, and those beside the piers. */
  middle: number
  side: number
  /** Bays from one cross way to the next. */
  cross: number
  /** Whether rows may stand over the labyrinth. */
  maze: 'clear' | 'covered'
  /** Places for wheelchairs, or null for as many as the seats call for. */
  wheels: number | null
  /** Three canopied seats south of the altar for the priest, the deacon and the subdeacon. */
  sedilia: 'yes' | 'no'
  /** The seat of the bishop, after which a cathedral is named. */
  throne: 'yes' | 'no'
  /** Blocks that differ from the others, by name. `clear` leaves the floor empty. */
  alone: Record<string, Kind | 'clear'>
}

/** As the period stood: an open floor, and stone to sit on at the wall. sources.md says why. */
export const SEATING_DEFAULT: SeatingDesign = { people: 'open', ledge: 'yes', aisles: 'no', arms: 'yes', crossing: 'no', each: 0.56, pitch: 0.95, kneel: 'yes', middle: 2, side: 1.1, cross: 3, maze: 'clear', wheels: null, sedilia: 'yes', throne: 'yes', alone: {} }
/** What the sliders span. */
export const SPAN = { each: [0.45, 0.75, 0.01], pitch: [0.8, 1.4, 0.01], middle: [0.9, 4, 0.05], side: [0.5, 2.5, 0.05], cross: [1, 6, 1] } as const
export const MOST_WHEELS = 60
const KINDS: Kind[] = ['open', 'benches', 'chairs']
/** Names of blocks: a place, a side, and a number counted from the altar outwards. */
export const BLOCK = /^(nave|aisle|cross|south|north)-[a-d]\d{1,2}$/

/** Reads the choices from anywhere, falling back to the default for whatever makes no sense. */
export function readSeating(x: unknown): SeatingDesign {
  const s = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, d = SEATING_DEFAULT
  const size = (k: keyof typeof SPAN) => { const v = s[k], [a, b] = SPAN[k]; return typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, k === 'cross' ? Math.round(v) : v)) : d[k] }
  const yes = (k: 'ledge' | 'aisles' | 'arms' | 'crossing' | 'kneel' | 'sedilia' | 'throne') => (s[k] === 'yes' || s[k] === 'no' ? s[k] : d[k]) as 'yes' | 'no'
  const alone: SeatingDesign['alone'] = {}
  if (s.alone && typeof s.alone === 'object') for (const [k, v] of Object.entries(s.alone).slice(0, 120)) if (BLOCK.test(k) && (v === 'clear' || KINDS.includes(v as Kind))) alone[k] = v as Kind
  return {
    people: KINDS.find(k => k === s.people) ?? d.people, ledge: yes('ledge'), aisles: yes('aisles'), arms: yes('arms'), crossing: yes('crossing'), each: size('each'), pitch: size('pitch'), kneel: yes('kneel'), middle: size('middle'), side: size('side'), cross: size('cross'),
    maze: s.maze === 'covered' ? 'covered' : 'clear', wheels: typeof s.wheels === 'number' && Number.isFinite(s.wheels) ? Math.min(MOST_WHEELS, Math.max(0, Math.round(s.wheels))) : null, sedilia: yes('sedilia'), throne: yes('throne'), alone,
  }
}
