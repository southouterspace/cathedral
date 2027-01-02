import type { StonePlace } from './quarries'

/** How a second stone is laid among the first. */
export const WAYS = ['bands', 'mixed'] as const
export interface Dress {
  /** The second stone, or nothing. */
  with: string
  how: (typeof WAYS)[number]
  /** Courses of the first stone between the bands, and courses in a band. On an arch these are single stones. */
  every: number; band: number
  /** Where they are mingled, the share of the second stone. */
  share: number
  /** Whether the work is polished, if its stone takes a polish. Empty leaves it as is usual for the place. */
  polish: '' | 'yes' | 'no'
}
export type Dresses = Record<StonePlace, Dress>
const PLAIN: Dress = { with: '', how: 'bands', every: 1, band: 1, share: 0.3, polish: '' }
const each = <T>(f: (p: StonePlace) => T) => Object.fromEntries((['wall', 'pier', 'shaft', 'carving', 'arch', 'web', 'tracery', 'buttress', 'tower', 'floor'] as const).map(p => [p, f(p)])) as Record<StonePlace, T>
export const NO_DRESS: Dresses = each(() => PLAIN)
/** The painted surface whose courses carry the second stone. Carving and tracery are cut from single stones, so they have none. */
export const CARRIER = { wall: 'ashlar', pier: 'dressed', shaft: 'dressed', carving: null, arch: 'voussoir', web: 'web', tracery: null, buttress: 'ashlar', tower: 'ashlar', floor: 'paving' } as const satisfies Record<StonePlace, string | null>
export const canMix = (p: StonePlace) => CARRIER[p] !== null
export const MOST = { every: 12, band: 6 } as const
/** A floor is laid in squares, so its bands are a chequer. */
export const shareOf = (x: Dress, p: StonePlace) => (x.how === 'mixed' ? x.share : p === 'floor' ? 0.5 : x.band / (x.every + x.band))
export const isPolished = (x: Dress, p: StonePlace) => (x.polish ? x.polish === 'yes' : p === 'shaft' || p === 'floor')

export function readDress(x: unknown, known: (id: unknown) => id is string): Dresses {
  const src = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  return each(p => {
    const y = (src[p] && typeof src[p] === 'object' ? src[p] : {}) as Record<string, unknown>, whole = (k: 'every' | 'band') => { const v = y[k]; return typeof v === 'number' && Number.isFinite(v) ? Math.min(MOST[k], Math.max(1, Math.round(v))) : PLAIN[k] }
    return { with: known(y.with) ? y.with : '', how: y.how === 'mixed' ? 'mixed' : 'bands', every: whole('every'), band: whole('band'), share: typeof y.share === 'number' && Number.isFinite(y.share) ? Math.min(0.9, Math.max(0.05, y.share)) : PLAIN.share, polish: y.polish === 'yes' || y.polish === 'no' ? y.polish : '' }
  })
}
