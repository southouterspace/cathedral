import { need, type Finding } from './judge'

/** A thickness that may be changed to make something stand, and how dear it is beside the others. */
export interface Knob { key: string; step: number; /** End of the period's range. */ most: number; dear: number; /** For what has no natural zero, such as a slope: try this much either way. */ add?: number; /** Findings it can help. Left out, all. */ helps?: string[] }
export interface Mended<D> { next: D; sound: boolean; changed: string[] }

/**
 * Finds a small set of changes after which everything stands. Every trial is judged by all the findings together, and what
 * turned out not to be needed is given back. Whatever is in `keep` is left alone.
 */
export function mend<D extends object>(from: D, judge: (d: D) => Finding[], clamp: (d: D, key: string, v: number) => D, knobs: Knob[], keep: readonly string[] = [], target = 1.55): Mended<D> {
  const get = (d: D, k: string) => (d as Record<string, number>)[k], put = (d: D, k: Knob, v: number) => clamp(d, k.key, Number((Math.round(v / k.step) * k.step).toFixed(4)))
  const free = knobs.filter(k => !keep.includes(k.key) && typeof get(from, k.key) === 'number')
  let d = from, all = judge(d), left = need(all, target)
  for (let turn = 0; turn < 40 && left > 0; turn++) {
    const weak = new Set(all.filter(f => need([f], target) > 0).map(f => f.id)), use = free.filter(k => !k.helps || k.helps.some(h => weak.has(h))); let best: { d: D; worth: number } | undefined
    const attempt = (x: D, cost: number) => { const gain = left - need(judge(x), target); if (gain > 1e-3 && (!best || gain / cost > best.worth)) best = { d: x, worth: gain / cost } }
    for (const k of use) {
      const v = get(d, k.key)
      for (const s of k.add ? [k.add, -k.add] : [Math.max(v * 0.12, k.step), Math.max(v * 0.35, k.step * 2)]) { const x = put(d, k, v + s), to = get(x, k.key); if (to !== v) attempt(x, k.dear * (k.add ? 0.15 : Math.log(Math.max(1.01, to / Math.max(v, k.step)))) * (to > k.most ? 6 : 1) + 0.03) }
    }
    // When no single change helps, several must move together.
    if (!best) attempt(use.reduce((x, k) => (k.add ? x : put(x, k, get(x, k.key) * 1.2)), d), 1)
    if (!best) break
    d = (best as { d: D }).d; all = judge(d); left = need(all, target)
  }
  if (left === 0) for (const k of free) {
    const was = get(from, k.key), now = get(d, k.key); if (was === now) continue
    let lo = 0, hi = 1
    for (let i = 0; i < 6; i++) { const t = i ? (lo + hi) / 2 : 0; if (need(judge(put(d, k, was + (now - was) * t)), target) === 0) { hi = t; if (!t) break } else lo = t }
    const x = hi ? put(d, k, was + (now - was) * hi) : clamp(d, k.key, was); if (need(judge(x), target) === 0) d = x
  }
  return { next: d, sound: left === 0, changed: free.map(k => k.key).filter(k => get(from, k) !== get(d, k)) }
}

/** How far one number can go each way before something no longer stands, with everything else left as it is. */
export function reach(at: number, [lo, hi]: readonly [number, number], ok: (v: number) => boolean, fine = (hi - lo) / 500): { least: number; most: number } | null {
  if (!ok(at)) return null
  const edge = (end: number) => { if (ok(end)) return end; let good = at, bad = end; while (Math.abs(good - bad) > fine) { const mid = (good + bad) / 2; if (ok(mid)) good = mid; else bad = mid } return good }
  return { least: edge(lo), most: edge(hi) }
}
