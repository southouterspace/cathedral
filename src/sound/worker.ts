import { bell, BELLS } from './bells'
import { CHANTS, read } from './chants'
import type { Stereo } from './dsp'
import { echo, type Space } from './echo'
import { mannerFor, organLine } from './organ'
import { step, type Floor } from './steps'
import { choirFor, chantLine } from './voice'

const lines = (piece: number, verse: number) => read(CHANTS[piece].verses[verse], CHANTS[piece].clef)

/** Everything that has to be worked out before it can be heard. It runs in the background, so that walking stays smooth. */
export const jobs = {
  echo: (rate: number, s: Space): Stereo => echo(s, rate),
  chant: (rate: number, piece: number, verse: number, line: number) => chantLine(CHANTS[piece], lines(piece, verse)[line], choirFor(verse, CHANTS[piece].verses.length, line), rate, piece * 100 + verse * 10 + line + 1),
  organ: (rate: number, piece: number, verse: number, line: number) => organLine(CHANTS[piece], lines(piece, verse)[line], mannerFor(verse, CHANTS[piece].verses.length), rate, piece * 100 + verse * 10 + line + 1),
  bell: (rate: number, which: number): Stereo => bell(BELLS[which].hz, rate, which + 1),
  step: (rate: number, floor: Floor, seed: number): Stereo => step(floor, rate, seed),
}
export type Jobs = typeof jobs
type Tail<T extends unknown[]> = T extends [unknown, ...infer R] ? R : never
export type Args<K extends keyof Jobs> = Tail<Parameters<Jobs[K]>>
/** Works something out, here or elsewhere. */
export type Render = <K extends keyof Jobs>(job: K, rate: number, ...args: Args<K>) => Promise<ReturnType<Jobs[K]>>

if (typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self) {
  const post = self.postMessage as unknown as (m: unknown, transfer?: Transferable[]) => void
  self.onmessage = (e: MessageEvent<{ id: number; job: keyof Jobs; rate: number; args: never[] }>) => {
    const { id, job, rate, args } = e.data
    try { const value = (jobs[job] as (r: number, ...a: never[]) => Stereo)(rate, ...args); post({ id, value }, [value.left.buffer, value.right.buffer]) }
    catch (err) { post({ id, error: String((err as Error)?.stack ?? err) }) }
  }
}
