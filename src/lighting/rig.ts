import type { BayDesign } from '../model/params'
import { Hand } from '../work/client'
import { isOutside, levelOf, type LightingDesign } from './design'
import { levelOn, type Results } from './figures'
import type { electric as Light } from './light'
import { place, type Church, type Lamp } from './place'
import { eyes, survey, type Eye, type Plane } from './survey'
import { airs, MAP, type Lit } from './trace'

/** What the panel and the office show. */
export interface Lights { design: LightingDesign; lamps: Lamp[]; results: Results; planes: Plane[]; eyes: Eye[]; /** Groups still being worked out, and how many there are. */ wait: number; of: number }
type Shape = Church & { box: { max: number[] } }

/**
 * Keeps the electric light of a church up to date. Each group of lights is followed through the church by itself, and again only when it
 * moves or the church does. Brightness, colour, dimmers and scenes are sums of what is already known, so they change at once.
 */
export class Rig {
  lamps: Lamp[] = []
  private hands: Hand[] = []; private idle: Hand[] = []
  private design: LightingDesign | null = null; private d: BayDesign | null = null; private s: Shape | null = null
  private known = new Map<string, Lit>(); private keys = new Map<string, string>(); private queue: { id: string; key: string; lamps: Lamp[]; d: BayDesign }[] = []; private out = new Set<string>()
  private church = ''; private timer = 0; private planes: Plane[] = []; private eyes: Eye[] = []; private loaded = ''; private listed = ''; private maps = new Float32Array(0); private turn = 0
  private light: NonNullable<typeof Light>; private changed: () => void
  onChange?: (l: Lights | null) => void
  constructor(light: NonNullable<typeof Light>, changed: () => void) { this.light = light; this.changed = changed }

  set(design: LightingDesign | null, d: BayDesign, s: Shape | null) {
    this.design = design; this.d = d; this.s = s?.scope === 'church' ? s : null
    if (!design || !this.s) { this.lamps = []; this.queue = []; this.loaded = this.listed = ''; this.light.off(); this.changed(); this.onChange?.(null); return }
    const church = JSON.stringify(d); if (church !== this.church) { this.church = church; this.known.clear(); this.planes = survey(this.s); this.eyes = eyes(this.s) }
    this.lamps = place(design, d, this.s); this.keys.clear()
    for (const q of design.groups) { const mine = this.lamps.filter(l => l.group === q.id); if (mine.length) this.keys.set(q.id, JSON.stringify(mine.map(l => [l.at, l.aim, l.level, l.louvre, l.fixture])) + (q.ies ? q.ies + design.files.find(f => f.name === q.ies)?.text.length : `${q.beam} ${q.wide}`)) }
    this.queue = [...this.keys].filter(([id, k]) => !this.known.has(id + k) && !this.out.has(id + k)).map(([id, key]) => ({ id, key, d, lamps: this.lamps.filter(l => l.group === id).map(l => ({ ...l, lumens: 1000 })) }))
    // What is lit now comes first.
    this.queue.sort((a, b) => levelOf(design, b.id) - levelOf(design, a.id))
    clearTimeout(this.timer); this.timer = window.setTimeout(() => this.work(), this.known.size ? 60 : 350); this.show()
  }
  private work() {
    if (!this.hands.length) { this.hands = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)) }, () => new Hand()); this.idle = [...this.hands] }
    while (this.queue.length && this.idle.length) {
      const h = this.idle.pop()!, j = this.queue.shift()!, church = this.church, name = j.id + j.key; this.out.add(name)
      void h.run('lit', j.d, j.lamps, isOutside(j.lamps[0].station)).then(r => { if (church === this.church) { if (this.known.size > 120) this.known.clear(); this.known.set(name, r) } }, e => console.error(e)).then(() => { this.out.delete(name); this.idle.push(h); this.work(); this.show() })
    }
  }
  private results(): Results {
    const out: Results = {}
    for (const [id, key] of this.keys) { const r = this.known.get(id + key), k = (this.design!.groups.find(q => q.id === id)?.lumens ?? 0) / 1000; if (r) out[id] = { ...r, k, lumens: r.lumens * k, sky: r.sky * k, lux: Object.fromEntries(Object.entries(r.lux).map(([p, a]) => [p, a.map(v => v * k)])), glare: r.glare.map(v => v * k * k), around: r.around.map(v => v * k) } }
    return out
  }
  /** Puts what is known into the picture. Groups still on their way are added as they come. */
  private show() {
    const x = this.design; if (!x || !this.s) return
    const results = this.results(), ready = this.lamps.filter(l => results[l.group]), order = [...new Set(ready.map(l => l.group))], air = airs(this.s, this.s.box.max[1]), level = (g: string) => levelOf(x, g), wait = this.keys.size - order.length
    const loaded = this.church + order.map(g => g + this.keys.get(g)).join(), listed = loaded + ready.map(l => level(l.group) > 0).join(''); const mean = { inside: 0, outside: levelOn(x, results, 'front').mean }
    { const at = (p: string) => levelOn(x, results, p).mean; mean.inside = Math.max(0.25 * at('nave') + 0.25 * at('vault') + 0.15 * at('sanctuary') + 0.1 * at('aisles') + 0.15 * at('faces'), 0) }
    const dim = () => { this.light.dim(ready, results, level, mean); this.changed() }
    if (listed === this.listed) { if (loaded === this.loaded) dim() }
    else if (!order.length) this.light.off()
    else {
      this.listed = listed; const turn = ++this.turn; if (loaded !== this.loaded) { this.maps = new Float32Array(ready.length * MAP * MAP); let at = 0; for (const g of order) { this.maps.set(results[g].maps, at); at += results[g].maps.length } }
      this.chooser ??= new Hand(); this.choosing++
      void this.chooser.run('near', ready, this.maps, ready.map(l => level(l.group) * l.level), air.outside).then(n => { this.choosing--; if (turn !== this.turn) return; if (loaded !== this.loaded) { this.loaded = loaded; this.light.load(ready, results, order, air, n) } else this.light.list(n); this.show() }, e => { this.choosing--; console.error(e) })
    }
    this.onChange?.({ design: x, lamps: this.lamps, results, planes: this.planes, eyes: this.eyes, wait, of: this.keys.size })
  }
  private chooser?: Hand; private choosing = 0
  /** How far off the stone is that a light points at. */
  reaches(l: Lamp) { const mine = this.lamps.filter(q => q.group === l.group), i = mine.findIndex(q => q.id === l.id), r = this.known.get(l.group + this.keys.get(l.group)); return r ? r.maps[(i * MAP + MAP / 2) * MAP + MAP / 2] : 12 }
  /** How many groups are still on their way. */
  get busy() { return this.queue.length + this.out.size + (this.choosing ? 1 : 0) }
  end() { for (const h of [...this.hands, this.chooser]) h?.end(); this.hands = []; this.idle = []; this.chooser = undefined }
}
