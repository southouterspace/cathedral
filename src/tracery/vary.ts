import type { P2 } from '../build/mesh'
import { MOST, ringOf, type Stroke, type Tracery } from './design'
import { at, nook } from './library'
import { solve, turns } from './solve'

/** Steady chance: the same seed draws the same wheels. */
export const chance = (seed: number) => { let s = (seed * 48271 + 11) % 2147483647; return () => (s = (s * 48271) % 2147483647) / 2147483647 }
const area = (p: P2[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2)
const key = (s: Stroke) => JSON.stringify(s, (_, v) => (typeof v === 'number' ? Math.round(v * 200) : v))

/** One more face on the same bones: every line that is there stays, and one to three are added with radii the diagram already holds. */
export function vary(t: Tracery, rnd: () => number): Tracery | null {
  const { d, q } = ringOf(t.n), step = 180 / t.n, mid = d * Math.cos(Math.PI / t.n), N = nook(t.n), pick = <T,>(l: readonly T[]) => l[Math.floor(rnd() * l.length) % l.length]
  const feet: P2[] = [[0, 0], at(0, d - q), at(0, d), at(0, 1), at(step, mid), at(step, 1), at(step, d - q), at(step, 1 - N.r)], radii = [q, q, d, d - q, N.r, mid, d / 2, q / 2, 1 - mid, ...t.strokes.flatMap(s => (s.kind === 'circle' ? [s.r] : []))]
  const strokes = [...t.strokes], more = 1 + Math.floor(rnd() * (t.strokes.length > 3 ? 2 : 3))
  for (let i = 0; i < more; i++) {
    const kind = rnd()
    if (kind < 0.5) {
      const c = pick(feet), far = Math.hypot(...c), fit = radii.filter(r => r > 0.05 && r < 1.05 && Math.abs(far - r) < 1 && (far > 0.01 || r < 0.95)); if (!fit.length) continue
      // One time in three it is hung so that it touches the rim from within.
      strokes.push(far > 0.01 && rnd() < 0.34 ? (r => ({ kind: 'circle', c: [(c[0] / far) * (1 - r), (c[1] / far) * (1 - r)], r }) as Stroke)(pick(fit.filter(r => r < 0.7).concat(N.r))) : { kind: 'circle', c, r: pick(fit) })
    } else if (kind < 0.62) strokes.push({ kind: 'circle', c: at(step, 1 - N.r), r: N.r })
    else {
      const a = pick(feet), whole = turns(t), b = pick(whole.slice(0, 4))(pick(feet)); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.15) continue
      strokes.push({ kind: 'curve', a, b, bend: pick([0, 0.27, 0.41, 0.55, 0.8, 1]) * (rnd() < 0.5 ? -1 : 1), ...(rnd() < 0.3 ? { flow: true } : {}) })
    }
  }
  const seen = new Set<string>(), fresh = strokes.filter(s => { const k = key(s); return !seen.has(k) && !!seen.add(k) }); if (fresh.length === t.strokes.length || fresh.length > MOST.strokes) return null
  const out: Tracery = { ...t, strokes: fresh, way: t.strokes.length ? t.way : rnd() < 0.3 ? 'whirl' : 'mirror' }
  return worth(out) ? out : null
}
/** Whether a wheel could be cut: nothing hangs loose, the stone is neither a grille nor a wall, and few spaces are too small to pierce. */
export function worth(t: Tracery) {
  const s = solve(t, 0.5); if (s.loose.length || s.cells.length < t.n + 2 || s.cells.length > Math.max(50, t.n * 10)) return false
  let open = 0, sunk = 0, small = 0, big = 0
  for (const c of s.cells) { if (!c.holes.length) { sunk += area(c.outline); continue } const a = c.holes.reduce((v, h) => v + area(h), 0); open += a; big = Math.max(big, a); if (c.disc.r < 0.045) small++ }
  return open > Math.PI * 0.44 && sunk < Math.PI * 0.03 && small < s.cells.length * 0.25 && big < 0.6
}
/** How a wheel looks, in a few numbers, so that two alike are not both shown. */
export const looks = (t: Tracery) => solve(t, 0.5).cells.map(c => Math.round(area(c.outline) * 300)).sort((a, b) => b - a).filter((v, i, l) => v !== l[i - 1]).slice(0, 8).join(' ')
