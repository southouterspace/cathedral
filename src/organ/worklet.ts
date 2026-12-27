import type { DivisionId, OrganDesign } from './design'
import { Engine, type Act, type Bank } from './engine'
import type { Tone } from './stops'

/** What the page may ask of the organ while it sounds. */
export type Ask =
  | { do: 'bank'; tone: Tone; bank: Bank } | { do: 'organ'; organ: OrganDesign } | { do: 'draw'; stops: string[]; couplers: number[]; tremble: DivisionId[] }
  | { do: 'press' | 'lift'; div: DivisionId; key: number } | { do: 'box'; open: number } | { do: 'play'; turn: number; acts: Act[] } | { do: 'halt' }
/** What it tells the page, some ten times a second. */
export interface Tell { pipes: number; wind: number; time: number; ended: number | null; keys: string[]; stops: string[]; couplers: number[]; box: number }

declare const sampleRate: number
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(name: string, made: unknown): void

registerProcessor('grand-organ', class extends AudioWorkletProcessor {
  private engine = new Engine(sampleRate); private since = 0; private turn = 0; private busy = false; private quiet = false
  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<Ask>) => {
      const a = e.data, g = this.engine
      if (a.do === 'bank') g.setBank(a.tone, a.bank)
      else if (a.do === 'organ') g.setOrgan(a.organ)
      else if (a.do === 'draw') g.draw(a.stops, a.couplers, a.tremble)
      else if (a.do === 'press') g.press(a.div, a.key)
      else if (a.do === 'lift') g.lift(a.div, a.key)
      else if (a.do === 'box') g.setBox(a.open)
      else if (a.do === 'play') { this.turn = a.turn; this.busy = true; g.silence(); g.play(a.acts) }
      else { this.busy = false; g.halt() }
    }
  }
  process(_: Float32Array[][], outputs: Float32Array[][]) {
    const [left, right] = outputs[0]; if (!left || !right) return true
    this.engine.render(left, right); this.since += left.length
    const over = this.busy && this.engine.ended
    if (over || this.since > sampleRate / 12) {
      this.since = 0; const g = this.engine, still = !g.pipes && !this.busy
      // An organ at rest has nothing to say.
      if (over || !still || !this.quiet) this.port.postMessage({ pipes: g.pipes, wind: g.wind, time: g.time, ended: over ? this.turn : null, ...g.shown() } satisfies Tell)
      this.quiet = still; if (over) this.busy = false
    }
    return true
  }
})
