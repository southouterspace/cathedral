import { coreLeast, mates, sidesOf, spaced, WIDEST_CORE, type Mates, type Maze } from './design'
import { bends, inverse, join, selfSame, spotsOf, trace, turnHere, type Spot } from './way'

/** Steady chance: the same seed draws the same labyrinths. */
export const chance = (seed: number) => { let s = (seed * 48271 + 11) % 2147483647; return () => (s = (s * 48271) % 2147483647) / 2147483647 }
type Chance = () => number

/** Pairs that nest, drawn by chance. Short pairs are likelier, so that few walks run beside the way in. */
function nest(rnd: Chance, rings: number, [from, to]: [number, number]): Mates {
  const pairs: [number, number][] = [], fill = (a: number, b: number) => { while (a < b) { let e = a + 1; while (e + 2 <= b && rnd() < 0.42) e += 2; pairs.push([a, e]); fill(a + 1, e - 1); a = e + 1 } }
  fill(from, to); return mates(rings, pairs)
}
const axis = (rnd: Chance, rings: number) => { const t: number[] = []; let r = 1 + Math.floor(rnd() * 3); while (r < rings) { t.push(r); r += 2 + Math.floor(rnd() * 2) } return spaced(t, rings) }

/** One new way for so many rings and axes. `same` asks that it be the same walked outwards, as Chartres is. Null if this throw came to nothing. */
export function invent(z: Maze, rings: number, arms: number, rnd: Chance, same = true): Maze | null {
  const sides = sidesOf(rings), even = same && rings % 2 === 1
  let m: Maze = { ...z, rings, arms, turns: Array.from({ length: arms - 1 }, () => axis(rnd, rings)), first: nest(rnd, rings, sides.first), last: nest(rnd, rings, sides.last) }
  if (even) {
    // The far half answers the near one. An axis in the middle must answer itself.
    const i = inverse(m); m = { ...m, last: i.last, turns: m.turns.map((t, a) => (a < (arms - 2) / 2 ? t : a > (arms - 2) / 2 ? i.turns[a] : spaced(t.flatMap(r => (r * 2 <= rings ? [r, rings - r] : [])), rings))) }
  }
  if (coreLeast(m) > WIDEST_CORE) return null
  // Too many closed rings are quicker thrown again than joined.
  const closed = trace(m).loops.length; if (closed > 2 + arms) return null
  if (closed) { if (even) m = mirrored(m); m = join(m) }
  const t = trace(m)
  if (t.loops.length || coreLeast(m) > WIDEST_CORE || (even && !selfSame(m))) return null
  // A way that begins with the outermost ring, or comes to the middle from the innermost, gives little away of its art.
  if (rings > 4 && (t.way[0].ring === 1 || t.way.at(-1)!.ring === rings)) return null
  return bends(t) >= rings - 1 && (arms < 2 || m.turns.every(a => a.length)) ? m : null
}
/** Joins what is closed by changing two places that answer each other at a time. */
function mirrored(z: Maze): Maze {
  let now = z, left = trace(z).loops.length
  const answer = (s: Spot): Spot => (typeof s.at === 'number' ? { at: z.arms - s.at, k: z.rings - s.k } : { at: s.at === 'first' ? 'last' : 'first', k: z.rings - s.k })
  while (left) {
    let best: Maze | null = null, least = left
    for (const s of spotsOf(now)) { const a = turnHere(now, s), o = answer(s), b = a && (o.at === s.at && o.k === s.k ? a : turnHere(a, o)); if (!b || !selfSame(b)) continue; const n = trace(b).loops.length; if (n < least) { best = b; least = n } }
    if (!best) return now
    now = best; left = least
  }
  return now
}
/** The first good way for so many rings and axes, always the same one. Used when the rings or axes are counted anew. */
export function fresh(z: Maze, rings: number, arms: number): Maze | null {
  const rnd = chance(rings * 131 + arms * 17)
  for (let i = 0; i < 900; i++) { const m = invent(z, rings, arms, rnd, rings % 2 === 1 && i < 250); if (m) return m }
  return null
}
