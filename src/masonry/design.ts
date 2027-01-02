import { readProfile, type Profile } from './profile'
import { NO_DRESS, readDress } from './dress'
import { asStatics, readOwnStones } from './mix'
import { NO_STONES, quarry, type Quarry, type StoneWork } from './quarries'

/** How the stone is cut and laid. Lengths are metres, but for the joint, which masons give in millimetres. */
export interface MasonryDesign extends StoneWork {
  // ---- The wall
  /** Height of a course of ashlar. */
  course: number
  /** How far courses differ in height, as a share. */
  vary: number
  /** Length of a stone against its height. */
  long: number
  bond: 'running' | 'headers' | 'random'
  joint: number
  lime: 'fat' | 'hydraulic' | 'pozzolan'
  mortar: 'white' | 'cream' | 'grey' | 'rose'
  pointing: 'flush' | 'recessed' | 'proud'
  tool: 'axed' | 'claw' | 'drove' | 'pecked' | 'rubbed'
  /** A smooth border worked round the face of every stone. */
  draft: 'yes' | 'no'
  /** What fills the middle of thick work. */
  heart: 'solid' | 'rubble'
  /** How far the facing stones reach into the wall. */
  bed: number
  /** Long stones that tie both faces of the wall together. */
  through: 'yes' | 'no'
  // ---- Piers
  drum: number
  shafts: 'coursed' | 'monolith'
  // ---- Arches, ribs and webs
  /** Thickness of a voussoir, along the arch. */
  voussoir: number
  crown: 'joint' | 'key'
  /** Courses laid level at the foot of every rib. */
  tas: number
  webs: 'french' | 'english'
  webCourse: number
  // ---- Templates. Null keeps the shape the church already has.
  rib: Profile | null
  arch: Profile | null
  string: Profile | null
}
export const MASONRY_DEFAULT: MasonryDesign = {
  course: 0.36, vary: 0.15, long: 1.8, bond: 'running', joint: 10, lime: 'fat', mortar: 'cream', pointing: 'flush', tool: 'claw', draft: 'no', heart: 'solid', bed: 0.3, through: 'yes',
  drum: 0.5, shafts: 'coursed', voussoir: 0.36, crown: 'joint', tas: 4, webs: 'french', webCourse: 0.2, rib: null, arch: null, string: null, ...NO_STONES, dress: NO_DRESS, own: [],
}
export const SPAN = {
  course: [0.18, 0.7, 0.01], vary: [0, 0.5, 0.01], long: [1, 3.5, 0.05], joint: [2, 25, 1], bed: [0.12, 0.6, 0.01], drum: [0.2, 0.9, 0.01], voussoir: [0.15, 0.7, 0.01], tas: [0, 10, 1], webCourse: [0.08, 0.35, 0.01],
} as const
export type MasonryMeasure = keyof typeof SPAN
export const CHOICES = {
  bond: ['running', 'headers', 'random'], lime: ['fat', 'hydraulic', 'pozzolan'], mortar: ['white', 'cream', 'grey', 'rose'], pointing: ['flush', 'recessed', 'proud'], tool: ['axed', 'claw', 'drove', 'pecked', 'rubbed'], draft: ['yes', 'no'], heart: ['solid', 'rubble'], through: ['yes', 'no'],
  shafts: ['coursed', 'monolith'], crown: ['joint', 'key'], webs: ['french', 'english'],
} as const

/** Reads the choices from anywhere, falling back to the default for whatever makes no sense. */
export function readMasonry(x: unknown): MasonryDesign {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, out = { ...MASONRY_DEFAULT } as Record<string, unknown>
  for (const k of Object.keys(SPAN) as MasonryMeasure[]) { const v = src[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(SPAN[k][1], Math.max(SPAN[k][0], k === 'tas' ? Math.round(v) : v)) }
  for (const k of Object.keys(CHOICES) as (keyof typeof CHOICES)[]) if ((CHOICES[k] as readonly unknown[]).includes(src[k])) out[k] = src[k]
  for (const k of ['rib', 'arch', 'string'] as const) out[k] = readProfile(k, src[k])
  const own = readOwnStones(src.own), known = (v: unknown): v is string => typeof v === 'string' && !!quarry(v, own)
  out.own = own; out.dress = readDress(src.dress, known)
  for (const k of Object.keys(NO_STONES)) if (known(src[k])) out[k] = src[k]
  return out as unknown as MasonryDesign
}
/** Which stones are chosen, where, and how two of them are laid together. */
export const stonesOf = (m: MasonryDesign): StoneWork => ({ ...(Object.fromEntries(Object.keys(NO_STONES).map(k => [k, m[k as keyof StoneWork]])) as unknown as StoneWork), dress: m.dress, own: m.own })
/** Only what changes the shape of the building or its weight, so that a new mortar or a new colour does not send the masons back to work. */
export const shaping = (m: MasonryDesign): MasonryDesign => ({ ...MASONRY_DEFAULT, ...stonesOf(m), own: m.own.map((q: Quarry) => asStatics(q)), shafts: m.shafts, voussoir: m.voussoir, crown: m.crown, tas: m.tas, course: m.course, webs: m.webs, rib: m.rib, arch: m.arch, string: m.string })
/** Only what is seen on the face of the stone. */
export const facing = (m: MasonryDesign): MasonryDesign => ({ ...m, heart: 'solid', bed: 0.3, through: 'yes', lime: 'fat', voussoir: 0.36, crown: 'joint', tas: 4, webs: 'french', shafts: 'coursed', rib: null, arch: null, string: null, ...NO_STONES, dress: NO_DRESS, own: [] })
