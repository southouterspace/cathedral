import bellsUrl from './recorded/bells.mp3?url'
import minsterUrl from './recorded/minster.flac?url'
import organUrl from './recorded/organ.mp3?url'
import stepsUrl from './recorded/steps.flac?url'

export type Tape = 'organ' | 'minster' | 'steps' | 'bells'
export const TAPES: Record<Tape, string> = { organ: organUrl, minster: minsterUrl, steps: stepsUrl, bells: bellsUrl }

/** A decoded recording. `zero` is the moment, in seconds, from which places in it are counted. */
export interface Taken { buffer: AudioBuffer; zero: number }
/** Fetches and decodes a recording. */
export type Load = (url: string, ctx: BaseAudioContext) => Promise<AudioBuffer>
export const load: Load = async (url, ctx) => {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for ${url}`)
  return ctx.decodeAudioData(await r.arrayBuffer())
}

/** Where the click at a tenth of a second really is. Browsers disagree by some hundredths about where an MP3 begins. */
export function clapper(b: AudioBuffer): number {
  const x = b.getChannelData(0), n = Math.min(x.length, Math.floor(b.sampleRate * 0.19)); let at = 0
  for (let i = 0; i < n; i++) if (Math.abs(x[i]) > Math.abs(x[at])) at = i
  return Math.abs(x[at]) > 0.3 ? at / b.sampleRate - 0.1 : 0
}
