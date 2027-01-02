import { LAYERS } from '../build/stone'
import type { MasonryDesign } from './design'
import { CARRIER, shareOf } from './dress'
import { coursing } from './paint'
import { secondAt, type StonePlace } from './quarries'
import { ROW } from './stones'

/** How finely a strip of courses is drawn. */
export const STRIPE = 4096
/** The heads of the courses that a place is laid in, over one length of the painted picture. */
export function headsOf(m: MasonryDesign, place: StonePlace): { tile: number; heads: number[] } {
  const on = CARRIER[place], laid = on && on !== 'paving' ? coursing(on, m) : null
  return laid ? { tile: laid.tile, heads: laid.rows.map(r => r.y1) } : { tile: ROW * 8, heads: Array.from({ length: 8 }, (_, i) => (i + 1) * ROW) }
}
const common = (a: number, b: number): number => (b ? common(b, a % b) : a)

export interface Mask { /** 0: one stone, 1: bands, 2: mingled, 3: chequer. */ mode: 0 | 1 | 2 | 3; /** Lengths of the picture after which the bands come round again. */ tiles: number; share: number; layer: number; strip: Uint8Array }
/** Where the second stone of a place lies. Bands follow the courses themselves, so a stone is never cut in two by its colour. */
export function secondMask(m: MasonryDesign, place: StonePlace): Mask {
  const b = secondAt({ masonry: m }, place), x = m.dress[place], strip = new Uint8Array(STRIPE), on = CARRIER[place]
  if (!b || !on) return { mode: 0, tiles: 1, share: 0, layer: -1, strip }
  const layer = LAYERS.indexOf(on)
  if (x.how === 'mixed') return { mode: 2, tiles: 1, share: b.share, layer, strip }
  if (place === 'floor') return { mode: 3, tiles: 1, share: b.share, layer, strip }
  const { tile, heads } = headsOf(m, place), n = heads.length, round = x.every + x.band, tiles = round / common(n, round)
  for (let t = 0, r = 0, i = 0; i < STRIPE; i++) {
    const y = ((i + 0.5) / STRIPE) * tiles * tile
    while (y > t * tile + heads[r] && (r < n - 1 || t < tiles - 1)) if (++r === n) { r = 0; t++ }
    strip[i] = (t * n + r) % round >= x.every ? 255 : 0
  }
  return { mode: 1, tiles, share: shareOf(x, place), layer, strip }
}
/** How much of the second stone lies at a point of the painted picture, `block` being the number the picture gives its stone. */
export function isSecond(k: Mask, tile: number, x: number, y: number, block: number): boolean {
  if (k.mode === 1) { const v = y / tile / k.tiles; return k.strip[Math.floor((v - Math.floor(v)) * STRIPE)] > 127 }
  if (k.mode === 2) return (block - 0.2) / 0.8 < k.share
  return k.mode === 3 && (Math.floor((x / tile) * 6) + Math.floor((y / tile) * 6)) % 2 === 0
}
