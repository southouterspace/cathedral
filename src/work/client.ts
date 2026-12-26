import type { Jobs } from './worker'

type Out<K extends keyof Jobs> = ReturnType<Jobs[K]>[0]

/** One background thread. */
export class Hand {
  private w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  private n = 0
  private open = new Map<number, { yes: (v: never) => void; no: (e: Error) => void }>()
  constructor() {
    this.w.onmessage = (e: MessageEvent<{ id: number; value?: never; error?: string }>) => {
      const o = this.open.get(e.data.id); this.open.delete(e.data.id)
      if (e.data.error) o?.no(new Error(e.data.error)); else o?.yes(e.data.value as never)
    }
    this.w.onerror = e => { for (const o of this.open.values()) o.no(new Error(e.message || 'worker')); this.open.clear() }
  }
  get load() { return this.open.size }
  run<K extends keyof Jobs>(job: K, ...args: Parameters<Jobs[K]>): Promise<Out<K>> {
    return new Promise((yes, no) => { const id = ++this.n; this.open.set(id, { yes: yes as (v: never) => void, no }); this.w.postMessage({ id, job, args }) })
  }
  end() { this.w.terminate(); this.open.clear() }
}

/**
 * Follows a value that changes faster than the work it asks for: while one job runs, only the newest request waits, so
 * the hand is never more than one job behind.
 */
export function latest<A, R>(work: (a: A) => Promise<R>, done: (r: R, a: A) => void, failed: (e: unknown) => void = e => console.error(e)) {
  let busy = false, next: { a: A } | null = null
  const go = async (a: A) => {
    busy = true
    try { const r = await work(a); done(r, a) } catch (e) { failed(e) }
    busy = false
    if (next) { const n = next.a; next = null; void go(n) }
  }
  return (a: A) => { if (busy) next = { a }; else void go(a) }
}

/** Shares many jobs among several hands, then lets them go. */
export async function crowd<A, R>(items: A[], work: (h: Hand, a: A) => Promise<R>, size = Math.min(items.length, Math.max(2, (navigator.hardwareConcurrency || 4) - 2))) {
  const hands = Array.from({ length: size }, () => new Hand()), out: R[] = []; let i = 0
  try { await Promise.all(hands.map(async h => { while (i < items.length) { const k = i++; out[k] = await work(h, items[k]) } })) } finally { hands.forEach(h => h.end()) }
  return out
}
