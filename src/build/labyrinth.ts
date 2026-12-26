/**
 * The labyrinth of Chartres: eleven rings, one way in, no choices. The way visits the rings in this order, counted from
 * the outside, turning back wherever it meets one of the four axes. Read backwards and inside out it is the same.
 */
export const ORDER = [5, 6, 11, 10, 9, 8, 7, 8, 9, 10, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3, 2, 1, 6, 7]
export interface Leg { ring: number; from: number; to: number }

/** Finds how many quarters each leg runs, so that every quarter of every ring is walked exactly once. Quarters go 0 to 4, starting and ending at the way in. */
export function legs(): Leg[] {
  const seen = new Set<number>(), out: Leg[] = []
  const go = (i: number, at: number, dir: 1 | -1): boolean => {
    if (i === ORDER.length) return seen.size === 44 && at === 4
    const ring = ORDER[i], taken: number[] = []
    let p = at, ok = false
    // The jumps to and from the sixth ring run beside the way in, so those legs must end there.
    const edge = (i === 1 && true) || i === 28
    for (let n = 1; n <= 4 && !ok; n++) {
      const q = dir > 0 ? p : p - 1, key = ring * 4 + q
      if (q < 0 || q > 3 || seen.has(key)) break
      seen.add(key); taken.push(key); p += dir
      if (edge && p !== 0 && p !== 4) continue
      out.push({ ring, from: at, to: p })
      ok = go(i + 1, p, -dir as 1 | -1)
      if (!ok) out.pop()
    }
    if (!ok) taken.forEach(k => seen.delete(k))
    return ok
  }
  go(0, 0, 1)
  return out
}

type P = [number, number]
/** The dark lines between the ways, as paths about the middle, with the way in from +z. R is the outer radius. */
export function labyrinthLines(R: number): { paths: P[][]; line: number; core: number } {
  const core = R * 0.235, w = (R - core) / 11, way = legs(), paths: P[][] = [], bound = (i: number) => R - i * w, at = (r: number, a: number): P => [Math.sin(a) * r, Math.cos(a) * r]
  const through = (ring: number, axis: number) => way.some(l => l.ring === ring && Math.min(l.from, l.to) < axis && Math.max(l.from, l.to) > axis)
  // Where the way turns from one ring into the next, the line between them is left open.
  const turns = way.slice(1).flatMap((l, i) => { const k = way[i]; return Math.abs(k.ring - l.ring) === 1 && k.to > 0 && k.to < 4 ? [{ between: Math.min(k.ring, l.ring), axis: k.to, side: k.from < k.to ? -1 : 1 }] : [] })
  // By the way in, turns stand back a little to leave room for the two straight walks beside it.
  const edge = way.slice(1).flatMap((l, i) => { const k = way[i]; return Math.abs(k.ring - l.ring) === 1 && (k.to === 0 || k.to === 4) ? [{ between: Math.min(k.ring, l.ring), side: k.to === 0 ? 1 : -1 }] : [] })
  const lane = (ring: number, side: number) => (side > 0 ? ring <= 4 || (ring >= 7 && ring <= 10) : (ring >= 2 && ring <= 5) || ring >= 8)
  for (let i = 0; i <= 11; i++) {
    const r = bound(i), one = Math.asin(Math.min(1, w / r)), start = (side: number) => {
      if (i === 0) return side > 0 ? one : 0
      if (i === 11) return side < 0 ? one : 0
      const back = lane(i, side) || lane(i + 1, side) ? one : 0
      return back + (edge.some(e => e.between === i && e.side === side) ? one : 0)
    }
    const gaps: [number, number][] = [[-1, start(1)], [Math.PI * 2 - start(-1), 9]]
    for (const t of turns) if (t.between === i) { const a = (t.axis * Math.PI) / 2; gaps.push(t.side > 0 ? [a, a + one] : [a - one, a]) }
    gaps.sort((a, b) => a[0] - b[0])
    for (let k = 0; k + 1 < gaps.length; k++) {
      const a = gaps[k][1], b = gaps[k + 1][0], n = Math.max(2, Math.ceil((b - a) / 0.045))
      if (b - a > 0.01) paths.push(Array.from({ length: n + 1 }, (_, j) => at(r, a + ((b - a) * j) / n)))
    }
  }
  for (const axis of [1, 2, 3]) for (let ring = 1; ring <= 11; ring++) if (!through(ring, axis)) paths.push([at(bound(ring - 1), (axis * Math.PI) / 2), at(bound(ring), (axis * Math.PI) / 2)])
  paths.push([[0, R], [0, core]])
  const post = (side: number, a: number, b: number) => { const y = (r: number) => Math.sqrt(Math.max(0, r * r - w * w)); paths.push([[side * w, y(bound(a - 1))], [side * w, y(bound(b))]]) }
  post(1, 1, 4); post(1, 7, 10); post(-1, 2, 5); post(-1, 8, 11)
  return { paths, line: w * 0.24, core }
}
