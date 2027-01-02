import { coreLeast, mates, pairsOf, sidesOf, spaced, WIDEST_CORE, type Mates, type Maze } from './design'

/** One walk along a ring, from one axis to another. Axes count from 0 at the way in round to `arms`, which is the way in again. */
export interface Leg { ring: number; from: number; to: number }
/** What is walked from the door to the middle, and the rings of way that close on themselves and are never reached. */
export interface Trace { way: Leg[]; loops: Leg[][] }
type Pattern = Pick<Maze, 'rings' | 'arms' | 'turns' | 'first' | 'last'>

/** Follows the way. Every piece of ring has two ends, and each end is joined to one other, so there is never a choice. */
export function trace(z: Pattern): Trace {
  const { rings: N, arms: Q } = z, seen = new Set<number>(), sets = z.turns.map(t => new Set(t))
  /** Walks on from the start of a piece until the middle, or until the way closes. */
  const walk = (ring: number, at: number, up: boolean): Leg[] => {
    const out: Leg[] = []; let from = at
    for (;;) {
      const s = up ? at : at - 1, key = ring * Q + s; if (seen.has(key)) { if (from !== at) out.push({ ring, from, to: at }); return out }
      seen.add(key); at += up ? 1 : -1
      if (at > 0 && at < Q) { const t = sets[at - 1], to = t.has(ring) ? ring + 1 : t.has(ring - 1) ? ring - 1 : 0; if (!to) continue; out.push({ ring, from, to: at }); ring = to; up = !up; from = at; continue }
      out.push({ ring, from, to: at }); const m = (at ? z.last : z.first)[ring]; if (m < 1 || m > N) return out
      ring = m; up = !up; from = at
    }
  }
  const way = walk(z.first[0], 0, true), loops: Leg[][] = []
  for (let r = 1; r <= N; r++) for (let s = 0; s < Q; s++) if (!seen.has(r * Q + s)) {
    const l = walk(r, s, true), last = l.at(-1)
    // A loop may begin in the midst of a leg. Its two halves are joined again.
    if (last && l.length > 1 && last.ring === l[0].ring && last.to === l[0].from && Math.sign(last.to - last.from) === Math.sign(l[0].to - l[0].from)) { l[0] = { ring: last.ring, from: last.from, to: l[0].to }; l.pop() }
    loops.push(l)
  }
  return { way, loops }
}
export const unbroken = (z: Pattern) => trace(z).loops.length === 0

/** A place where two rings lie side by side at an axis and may be joined: on axis `at` from 1 on, or on the near or far side of the way in. `k` is the outer of the two. */
export interface Spot { at: number | 'first' | 'last'; k: number }
export const turnsAt = (z: Pattern, { at, k }: Spot) => (typeof at === 'number' ? z.turns[at - 1].includes(k) : z[at][k] === k + 1)
const rejoin = (m: Mates, k: number): Mates => { const a = m[k], b = m[k + 1], out = [...m]; out[k] = k + 1; out[k + 1] = k; out[a] = b; out[b] = a; return out }
/** The one move of the drawing: lets the way turn here, or opens a turn so that both rings pass. Null if there is no room for it. */
export function turnHere<T extends Pattern>(z: T, s: Spot): T | null {
  const { at, k } = s
  if (typeof at === 'number') { const t = z.turns[at - 1]; return { ...z, turns: z.turns.map((l, i) => (i !== at - 1 ? l : t.includes(k) ? t.filter(r => r !== k) : spaced([...t.filter(r => Math.abs(r - k) > 1), k], z.rings))) } }
  // Beside the way in no ring can pass, so a turn is only changed by making another.
  if (z[at][k] === k + 1) return null
  const next = { ...z, [at]: rejoin(z[at], k) }; return coreLeast(next) <= WIDEST_CORE ? next : null
}
export function spotsOf(z: Pattern): Spot[] {
  const { first, last } = sidesOf(z.rings), run = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
  return [...z.turns.flatMap((_, i) => run(1, z.rings).map(k => ({ at: i + 1, k }))), ...run(first[0], first[1]).map(k => ({ at: 'first' as const, k })), ...run(last[0], last[1]).map(k => ({ at: 'last' as const, k }))]
}
/** How far one spot lies from another, in rings and axes. The mend is made as near the hand as it can be. */
const away = (a: Spot, b: Spot) => Math.abs(a.k - b.k) + (a.at === b.at ? 0 : typeof a.at === 'number' && typeof b.at === 'number' ? Math.abs(a.at - b.at) * 1.5 : 4)
/** Joins every closed ring to the way with as few changes as it can, and leaves the spot that was last touched as it is. */
export function join<T extends Pattern>(z: T, keep?: Spot): T {
  let now = z, left = trace(z).loops.length
  while (left) {
    let best: T | null = null, least = left, near = Infinity
    for (const s of spotsOf(now)) { if (keep && s.at === keep.at && Math.abs(s.k - keep.k) < 2) continue; const t = turnHere(now, s), n = t ? trace(t).loops.length : left, d = keep ? away(s, keep) : 0; if (t && (n < least || (best && n === least && d < near))) { best = t; least = n; near = d } }
    if (!best) return keep ? join(now) : now
    now = best; left = least
  }
  return now
}

/** The same labyrinth walked from the middle outwards and turned inside out. Chartres is its own. */
export function inverse<T extends Pattern>(z: T): T {
  const N = z.rings, flip = (m: Mates) => mates(N, pairsOf(m).map(([a, b]): [number, number] => [N + 1 - b, N + 1 - a])), turns = z.turns.map((_, i) => z.turns[z.arms - 2 - i].map(r => N - r).sort((a, b) => a - b))
  // With an odd number of rings the way in and the way to the middle lie on different sides, and change places.
  return N % 2 ? { ...z, turns, first: flip(z.last), last: flip(z.first) } : { ...z, turns: z.turns.map(t => t.map(r => N - r).sort((a, b) => a - b)), first: flip(z.first), last: flip(z.last) }
}
export const selfSame = (z: Pattern) => { const i = inverse(z); return JSON.stringify([i.turns, i.first, i.last]) === JSON.stringify([z.turns, z.first, z.last]) }
/** How often the way turns back. */
export const bends = (t: Trace) => t.way.length - 1
