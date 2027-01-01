import type { Bell } from './ring'

/** One stroke of the first bell, one of each in turn, or all of them swinging. */
export type How = 'one' | 'each' | 'peal'
/** The part of the walk's Sound that the panel needs. Without it, nothing in the panel offers to ring. */
export interface BellSound { previewBells?(bells: Bell[], how: How, open?: number, /** Metres from the tower. */ far?: number): { stop(): void } }
export const canRing = (s: BellSound | null | undefined): s is Required<BellSound> => typeof s?.previewBells === 'function'

let stopLast: (() => void) | null = null
/** Rings a belfry before it is chosen. Call it from a click. `ended` is called once, when it dies away or is stopped. */
export function listen(sound: Required<BellSound>, bells: Bell[], how: How, open: number, ended: () => void, far?: number): () => void {
  stopLast?.()
  let over = false
  // The sound dies away by itself, about 9 seconds after its last stroke. The button follows.
  const p = sound.previewBells(bells, how, open, far)
  const stop = () => { if (over) return; over = true; clearTimeout(timer); p.stop(); if (stopLast === stop) stopLast = null; ended() }
  const timer = setTimeout(stop, how === 'one' ? 9500 : 20000)
  stopLast = stop
  return stop
}
