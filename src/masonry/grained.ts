import { SIZE, type Surface } from '../view/surfaces'
import { grainOf, liftOf } from './grain'
import type { Quarry } from './quarries'

/** The mortar between the stones of the library keeps its own colour, whatever the stone. */
export const LIME_TONE = 0.72
/** A painted surface with one stone's own colour and grain laid into every block, for stills. Gives its colours with the roughness kept last. */
export function grained(s: Surface, tile: number, q: Quarry, polished: boolean): Uint8Array<ArrayBuffer> {
  const at = grainOf(q, polished), out = new Uint8Array(s.colour), px = tile / SIZE, lift = liftOf(q, polished)
  for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i += 4) {
    const a = s.normal[i + 3] / 255, lime = 1 - Math.min(1, a / 0.2), c = at(x * px, y * px, 0, a)
    for (let k = 0; k < 3; k++) out[i + k] = s.colour[i + k] * Math.sqrt(c[k] * lift * (1 - lime) + LIME_TONE * lime)
    if (polished) out[i + 3] *= 0.36
  }
  return out
}
