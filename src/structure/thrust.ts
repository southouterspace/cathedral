/**
 * Limit analysis of masonry arches (Heyman's safe theorem): no tension, no sliding, strength checked apart.
 * If any thrust line in equilibrium with the loads fits inside the stone, the arch stands.
 */
export interface ArchStrip {
  /** Distance from the reference end, ascending. */
  x: number[]
  lo: number[]
  hi: number[]
  /** Moment of the loads between 0 and x[i], taken about x[i] (N·m). */
  M: number[]
}

export function loadMoments(x: number[], w: number[]) {
  // w[i] is the lumped load at x[i]
  const M = x.map(() => 0), V = x.map(() => 0)
  let sum = 0, first = 0
  for (let i = 0; i < x.length; i++) {
    M[i] = sum * x[i] - first
    sum += w[i]; first += w[i] * x[i]
    V[i] = sum
  }
  return { M, V }
}

/** Shrinks the ring about its centre line. */
export const shrink = (s: ArchStrip, r: number): ArchStrip => ({
  ...s,
  lo: s.lo.map((l, i) => { const c = (l + s.hi[i]) / 2; return c - (c - l) * r }),
  hi: s.hi.map((h, i) => { const c = (s.lo[i] + h) / 2; return c + (h - c) * r }),
})

/** Symmetric arch measured from its crown: y(x) = y0 - M/H. */
export function crownFit(s: ArchStrip, H: number) {
  let lo = -Infinity, hi = Infinity
  for (let i = 0; i < s.x.length; i++) {
    lo = Math.max(lo, s.lo[i] + s.M[i] / H)
    hi = Math.min(hi, s.hi[i] + s.M[i] / H)
  }
  return { gap: hi - lo, y0: (lo + hi) / 2 }
}

/** Strut between two abutments: y(x) = y0 + q·x - M/H, q bounded by friction. */
export function strutFit(s: ArchStrip, H: number, mu = 0.7) {
  const { x, lo: under, hi: over, M } = s, n = x.length
  let y0 = 0, slope = 0
  const gapAt = (q: number) => {
    let lo = -Infinity, hi = Infinity, a = 0, b = 0
    for (let i = 0; i < n; i++) {
      const k = M[i] / H - q * x[i], u = under[i] + k, v = over[i] + k
      if (u > lo) { lo = u; a = i }
      if (v < hi) { hi = v; b = i }
    }
    y0 = (lo + hi) / 2; slope = x[a] - x[b]
    return hi - lo
  }
  // The gap is a concave roof of straight facets, so its ridge is where the facets on either side meet.
  let a = -mu, ga = gapAt(a), sa = slope
  if (sa <= 0) return { gap: ga, y0, q: a }
  let b = mu, gb = gapAt(b), sb = slope
  if (sb >= 0) return { gap: gb, y0, q: b }
  let q = b, gap = gb
  for (let i = 0; i < 40; i++) {
    q = (gb - ga + sa * a - sb * b) / (sa - sb)
    gap = gapAt(q)
    if (slope === 0 || gap >= ga + sa * (q - a) - 1e-9) break
    if (slope > 0) { a = q; ga = gap; sa = slope } else { b = q; gb = gap; sb = slope }
  }
  return { gap, y0, q }
}

type Fit = (s: ArchStrip, H: number) => { gap: number }

const COUNT = 90
const ladder = (scale: number, i: number) => scale * 1e-2 * 1e5 ** (i / COUNT)

/** Whether any thrust at all gives a line that fits. */
function feasible(s: ArchStrip, fit: Fit, scale: number) {
  for (let i = 0; i <= COUNT; i++) if (fit(s, ladder(scale, i)).gap >= 0) return true
  return false
}

/** Smallest and largest horizontal thrust for which a line fits, or null when none does. */
export function thrustRange(s: ArchStrip, fit: Fit, scale: number): [number, number] | null {
  const lo = scale * 1e-2, hi = scale * 1e3, n = COUNT
  const at = (i: number) => ladder(scale, i)
  let best = 0, bestGap = -Infinity
  for (let i = 0; i <= n; i++) { const g = fit(s, at(i)).gap; if (g > bestGap) { bestGap = g; best = i } }
  if (bestGap < 0) return null
  const edge = (dir: 1 | -1) => {
    let inside = at(best), outside = dir < 0 ? lo : hi
    if (fit(s, outside).gap >= 0) return outside
    for (let i = 0; i < 40; i++) { const mid = Math.sqrt(inside * outside); if (fit(s, mid).gap >= 0) inside = mid; else outside = mid }
    return inside
  }
  return [edge(-1), edge(1)]
}

/** Heyman's geometric factor of safety: how much thinner the ring could be and still hold a line. Below 1 it cannot stand. */
export function geometricSafety(s: ArchStrip, fit: Fit, scale: number) {
  const ok = (r: number) => feasible(shrink(s, r), fit, scale)
  let lo = 0.05, hi = 6
  if (ok(lo)) return 1 / lo
  if (!ok(hi)) return 1 / hi
  for (let i = 0; i < 14; i++) { const mid = Math.sqrt(lo * hi); if (ok(mid)) hi = mid; else lo = mid }
  return 1 / hi
}
