import type { Playing, Sound } from '../sound'
import { clapper } from '../sound/recordings'
import type { DivisionId, OrganDesign } from './design'
import { stock, type Act, type Kept } from './engine'
import { acts, PIECES, type Piece } from './pieces'
import type { Drawn } from './registrations'
import { KINDS, type Tone } from './stops'
import type { Ask, Tell } from './worklet'
import workletUrl from './worklet.ts?worker&url'

const FILES = import.meta.glob<string>('./recorded/*.mp3', { eager: true, query: '?url', import: 'default' })
let table: Promise<Record<Tone, Kept>> | null = null
const rows = () => (table ??= import('./recorded/pipes.json').then(m => m.default as unknown as Record<Tone, Kept>))

/** Which recordings an organ needs. */
export const tonesOf = (o: OrganDesign) => [...new Set(o.divisions.flatMap(d => d.stops.map(s => KINDS[s.kind].tone)))]

/** Plays a designed organ through the echo of the church. One of these belongs to one `Sound`. */
export class OrganPlayer {
  /** Called some ten times a second while anything sounds. */
  onTell: ((t: Tell) => void) | null = null
  /** How much of the pipework has been fetched, from 0 to 1. */
  onFetch: ((share: number) => void) | null = null
  private node: Promise<AudioWorkletNode> | null = null
  private live: AudioWorkletNode | null = null
  private have = new Map<Tone, Promise<void>>()
  private organ: OrganDesign
  private drawn: Drawn = { stops: [], couplers: [], tremble: [] }
  private turn = 0
  private done: (() => void) | null = null
  private over = false
  constructor(private sound: Sound, organ: OrganDesign) { this.organ = organ }

  private ask(a: Ask, hand: Transferable[] = []) { this.live?.port.postMessage(a, hand) }
  private open() {
    return (this.node ??= (async () => {
      const { ctx, into } = await this.sound.seat(); await ctx.audioWorklet.addModule(workletUrl)
      const n = new AudioWorkletNode(ctx, 'grand-organ', { numberOfInputs: 0, outputChannelCount: [2] })
      n.port.onmessage = (e: MessageEvent<Tell>) => { if (e.data.ended !== null && e.data.ended === this.turn) { const d = this.done; this.done = null; d?.() } this.onTell?.(e.data) }
      if (this.over) return n
      n.connect(into); this.live = n; this.ask({ do: 'organ', organ: this.organ }); this.ask({ do: 'draw', ...this.drawn }); return n
    })().catch(e => { this.node = null; throw e }))
  }
  /** Fetches the pipes this organ needs, and no others. */
  async ready() {
    await this.open(); const { ctx } = await this.sound.seat(), all = await rows(), need = tonesOf(this.organ); let got = 0
    this.onFetch?.(0)
    await Promise.all(need.map(tone => {
      let p = this.have.get(tone)
      if (!p) {
        p = (async () => {
          const r = await fetch(FILES[`./recorded/${tone}.mp3`]); if (!r.ok) throw new Error(`pipes ${tone}: ${r.status}`)
          const b = await ctx.decodeAudioData(await r.arrayBuffer()), bank = stock(b.getChannelData(0), all[tone], clapper(b), b.sampleRate)
          this.ask({ do: 'bank', tone, bank }, [bank.sound.buffer as ArrayBuffer])
        })()
        this.have.set(tone, p); p.catch(() => this.have.delete(tone))
      }
      return p.then(() => this.onFetch?.(++got / need.length))
    }))
  }
  setOrgan(o: OrganDesign) { const more = tonesOf(o).some(t => !this.have.has(t)); this.organ = o; this.ask({ do: 'organ', organ: o }); if (more && this.live) void this.ready().catch(e => console.error('Organ:', e)) }
  draw(d: Drawn) { this.drawn = d; this.ask({ do: 'draw', ...d }) }
  box(open: number) { this.ask({ do: 'box', open }) }
  press(div: DivisionId, key: number) { this.ask({ do: 'press', div, key }) }
  lift(div: DivisionId, key: number) { this.ask({ do: 'lift', div, key }) }

  /** Plays to the end, or until something else is asked for. */
  private async run(list: Act[]) {
    const turn = ++this.turn; this.done?.(); this.done = null
    await this.ready(); if (turn !== this.turn || this.over) return
    await new Promise<void>(end => { this.done = end; this.ask({ do: 'play', turn, acts: list }) })
  }
  async play(p: Piece, own = false) { const was = this.turn, { acts: list } = await acts(p, this.organ, own); if (was !== this.turn || this.over) return; if (own) this.draw(this.drawn); await this.run(list) }
  /** Plays acts that were made elsewhere, such as from a file. */
  perform(list: Act[]) { return this.run(list) }
  stop() { this.turn++; this.ask({ do: 'halt' }); const d = this.done; this.done = null; d?.() }
  dispose() { this.over = true; this.stop(); this.live?.disconnect(); this.live = null }
}

/** An organist for a walk: plays what suits the organ, one piece after another. */
export function organist(player: OrganPlayer, organ: () => OrganDesign) {
  let i = -1
  return {
    async play(tell: (p: Playing) => void) {
      const o = organ(), mine = PIECES.filter(p => suits(p, o)); mine.sort((a, b) => Number(b.for === o.style) - Number(a.for === o.style)); i = (i + 1) % mine.length
      const p = mine[i]; tell({ by: 'organ', id: p.id, title: `${p.title}, ${p.by}`, about: p.text, verse: i + 1, verses: mine.length, credit: `Edition: ${p.edition}. ${p.licence}.` }); await player.play(p)
    },
    stop() { player.stop() },
  }
}
/** Whether an organ has the keys and stops a piece asks for. */
export function suits(p: Piece, o: OrganDesign) {
  const block = o.divisions.some(d => d.stops.some(s => s.kind === 'blockwerk')), hands = o.divisions.filter(d => d.id !== 'pedal' && d.stops.length).length
  if (p.id === 'organum') return block
  if (block) return false
  return p.id === 'grigny' ? hands > 1 : p.id === 'gigout' ? hands > 1 && o.divisions.some(d => d.to >= 88) : true
}
