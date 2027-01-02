import { LAYERS, type SurfaceId } from '../build/stone'
import { SIZE, type Surface } from '../view/surfaces'
import { grainOf, liftOf } from './grain'
import { isSecond, type Mask } from './laid'
import type { Sort } from './laidAt'

/** The mortar between the stones of the library keeps its own colour, whatever the stone. */
export const LIME_TONE = 0.72
export interface Grained { first: Sort; second?: Sort; mask?: Mask }
/**
 * A painted surface with each stone's own colour and grain laid into every block, for stills. Gives its colours with the
 * roughness kept last. A still repeats one length of the picture, so bands that need several may fall unevenly there.
 */
export function grained(s: Surface, tile: number, { first, second, mask }: Grained, id: SurfaceId): Uint8Array<ArrayBuffer> {
  const sort = ({ q, polished }: Sort) => ({ at: grainOf(q, polished), lift: liftOf(q, polished), polished }), a = sort(first), b = second && mask && LAYERS[mask.layer] === id ? sort(second) : undefined, out = new Uint8Array(s.colour), px = tile / SIZE
  for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i += 4) {
    const block = s.normal[i + 3] / 255, lime = 1 - Math.min(1, block / 0.2), one = b && isSecond(mask!, tile, x * px, y * px, block) ? b : a, c = one.at(x * px, y * px, 0, block)
    for (let k = 0; k < 3; k++) out[i + k] = s.colour[i + k] * Math.sqrt(c[k] * one.lift * (1 - lime) + LIME_TONE * lime)
    if (one.polished) out[i + 3] *= 0.36
  }
  return out
}
