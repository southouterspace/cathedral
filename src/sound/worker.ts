import { CHANTS, read } from './chants'
import { stereo, type Stereo } from './dsp'
import { echo, minster, type Space } from './echo'
import { mannerFor, organLine, stock, type Bank } from './organ'

let bank: Bank | null = null, clap: Stereo | null = null

/** Everything that has to be worked out before it can be heard. It runs in the background, so that walking stays smooth. */
export const jobs = {
  /** Takes in the echo recorded in York Minster. Until then echoes are worked out from numbers alone. */
  clap: (_rate: number, left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>): Stereo => { clap = { left, right }; return stereo(0, 1) },
  echo: (rate: number, s: Space): Stereo => (clap ? minster(clap, s, rate) : echo(s, rate)),
  /** Takes in the recorded pipes. */
  pipes: (rate: number, sound: Float32Array<ArrayBuffer>, zero: number): Stereo => { bank = stock(sound, zero * rate, rate); return stereo(0, 1) },
  organ: (rate: number, piece: number, verse: number, line: number, doh = CHANTS[piece].doh) => {
    if (!bank) throw new Error('The pipes have not arrived')
    const c = CHANTS[piece]; return organLine({ doh }, read(c.verses[verse], c.clef)[line], mannerFor(verse, c.verses.length), rate, bank, piece * 100 + verse * 10 + line + 1)
  },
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
