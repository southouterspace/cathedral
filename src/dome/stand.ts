import { graded } from '../masonry/strength'
import { rockAt } from '../masonry/quarries'
import { archY, type BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import { LEAD_ROOF } from '../structure/analyse'
import { loadMoments, type ArchStrip } from '../structure/thrust'
import type { Dome } from './dome'

const G = 9.81
/** A thin second shell of brick or stone, m. Under lead it is a frame of oak. */
const SKIN = 0.3
/** How much a chain bears before it gives, N. Estimates: a belt of oak whose joints keep a third of it, two bars of wrought iron 6 cm square, and a hidden ring of stainless steel rods. */
export const CHAINS = { none: 0, oak: 3e5, iron: 1.1e6, steel: 2.4e6 } as const

export interface Lune { strip: ArchStrip; /** Least and greatest outward push of one radian of the dome, N, or null when no line fits. */ push: [number, number] | null; safety: number; weight: number }
/** Strengths of push that are tried, and how far apart they lie. */
const PUSHES = 180, STEP = 1.03
/**
 * Whether a line of thrust can run from the top of a slice to its foot without leaving the stone, and the least and greatest push
 * it may arrive with. Near the top the rings of a dome press together, which stone does gladly, and each ring then adds to the
 * push of the slices below it; no ring may pull, so the push never grows less on the way down. For each strength of push the
 * heights that a line can have reached are carried down from ring to ring.
 */
function paths(s: ArchStrip, V: number[], scale: number): [number, number] | null {
  const n = s.x.length, lo = new Float64Array(PUSHES).fill(s.lo[0]), hi = new Float64Array(PUSHES).fill(s.hi[0])
  for (let i = 1; i < n; i++) {
    const fall = V[i - 1] * (s.x[i] - s.x[i - 1]); let a = Infinity, b = -Infinity, H = scale * 0.04
    for (let k = 0; k < PUSHES; k++, H *= STEP) {
      if (lo[k] <= hi[k]) { a = Math.min(a, lo[k]); b = Math.max(b, hi[k]) }
      lo[k] = Math.max(a - fall / H, s.lo[i]); hi[k] = Math.min(b - fall / H, s.hi[i])
    }
  }
  const good = Array.from(lo.keys()).filter(k => lo[k] <= hi[k]); return good.length ? [scale * 0.04 * STEP ** good[0], scale * 0.04 * STEP ** good[good.length - 1]] : null
}
/**
 * A dome cut into slices like an orange. Each pair of slices that face each other is an arch, wide at the foot and narrowing to
 * the top. If every such arch stands, the dome stands, even when it has cracked from top to bottom as old ones do. A whole dome
 * is helped by its rings as well, so this errs on the safe side. Weights are for one radian of the circle.
 */
export function lune(R: number, rise: number, t: number, density: number, eye = 0, cap = 0, n = 160): Lune {
  const mid = R + t / 2, top = rise + t / 2
  // Slices `share` as thick about the same middle line, under the same loads in the same shares.
  const cut = (share: number) => {
    const half = (t * share) / 2, inR = mid - half, out = mid + half, low = top - half, high = top + half, x: number[] = [], lo: number[] = [], hi: number[] = [], w: number[] = [], step = (out - eye) / n
    for (let i = 0; i <= n; i++) {
      const r = eye + i * step, within = r < inR, under = within ? archY(inR, low, r) : 0, over = archY(out, high, r)
      // Beyond its inner face the line has gone down through the joint at the springing, and nothing holds it up.
      x.push(r); lo.push(within ? under : -1e6); hi.push(over); w.push((over - under) * r * step * (i && i < n ? 1 : 0.5) * density * G + (i ? 0 : (cap * share) / (2 * Math.PI)))
    }
    const { M, V } = loadMoments(x, w); return { strip: { x, lo, hi, M }, scale: Math.max(1e-6, M[n] / high), V, weight: V[n] }
  }
  const whole = cut(1), push = paths(whole.strip, whole.V, whole.scale), stands = (share: number) => { const c = cut(share); return paths(c.strip, c.V, c.scale) !== null }
  let lo = 0.03, hi = 4; if (stands(lo)) hi = lo; else if (stands(hi)) for (let i = 0; i < 14; i++) { const m = Math.sqrt(lo * hi); if (stands(m)) hi = m; else lo = m }
  return { strip: whole.strip, push, safety: 1 / hi, weight: whole.weight * 2 * Math.PI }
}

/** Judging a church many times over, as when it is mended, asks for the same dome again and again. */
const known = new Map<string, Lune>()
const luneOf = (...q: Parameters<typeof lune>) => { const k = q.join(); let v = known.get(k); if (!v) { if (known.size > 400) known.clear(); known.set(k, (v = lune(...q))) } return v }
/** Everything that the dome lays on the four great piers, N, and how each part of it stands. */
export function domeStands(d: BayDesign, D: Dome, l: Plan) {
  const g = l.g, web = graded(rockAt(d, 'web'), d.masonry), stone = graded(rockAt(d, 'wall'), d.masonry, D.wall), ring = (r: number, t: number) => (D.sides ? D.sides * Math.tan(Math.PI / D.sides) : Math.PI) * ((r + t) ** 2 - r * r)
  const L = D.lantern, lantern = L ? ring(L.r, 0.2) * L.h * 0.42 * stone.density * G + 2 * Math.PI * L.r * L.h * 0.3 * 700 : 0
  const inner = luneOf(D.R, D.rise, D.shell, web.density, D.eye, lantern), [half] = D.outer[0], high = D.outer[D.outer.length - 1][1] - D.spring, face = Math.PI * half * (half + high)
  const skin = d.domeCover === 'lead' ? face * LEAD_ROOF : D.two ? face * SKIN * 2000 * G : 0
  // Windows take their share out of the drum, and the recesses of the dark storey are shallow.
  const w = D.window, open = w ? Math.min(0.7, (D.faces * D.per * w.half * 2 * (w.spring + w.rise * 0.7 - w.sill)) / (2 * Math.PI * D.R * (D.spring - D.shelf))) : 0, tall = D.spring - D.shelf
  const drum = ring(D.R, D.wall) * tall * (1 - open) * stone.density * G, base = ((2 * D.S) ** 2 - ring(0, D.R)) * (D.shelf - g.H) * stone.density * G * 0.82, corners = 4 * 0.215 * (g.a * Math.SQRT2 - D.R) * g.a * g.vaultRise * web.density * G
  // ---- The drum is pushed outwards at its head by the shell. Its own weight and the chain hold it.
  const push = inner.push?.[0] ?? inner.weight / (2 * Math.PI), onto = (inner.weight + skin) / (2 * Math.PI), held = (onto * D.wall * 0.5 + (drum / (2 * Math.PI)) * D.wall * 0.5) / Math.max(0.5, tall), chain = CHAINS[d.domeChain]
  const ground = (onto + drum / (2 * Math.PI)) * 2 * Math.PI, crush = (stone.strength * 1e6 * ring(D.R, D.wall) * (1 - open)) / ground / 2
  return { inner, lantern, skin, drum, base, corners, push, held, chain, open, /** All of it, N. */ weight: inner.weight + skin + drum + base + corners, shell: inner.safety, wall: Math.min((held + chain) / push, crush), crush, t: D.shell / D.R }
}
export type Stands = ReturnType<typeof domeStands>

/** Which fails first, in words. */
export function domeCheck(d: BayDesign, s: Stands) {
  const thin = s.shell <= s.wall, safety = Math.min(s.shell, s.wall), used = Math.round(100 / Math.max(1, safety)), crush = s.crush <= s.wall
  const why = safety < 1 ? (thin ? 'The shell is too thin for its curve. It cracks from top to bottom, and the slices fold inwards.' : crush ? 'The piers of stone between the windows crush under the dome.' : 'The shell pushes outwards at its foot, the drum leans away from it, and the dome spreads until it drops through.')
    : thin ? 'Cut into slices like an orange, each pair would still stand as an arch.' : s.chain ? `The shell pushes outwards at its foot. The weight of the drum and ${d.domeChain === 'oak' ? 'a belt of oak' : d.domeChain === 'iron' ? 'chains of iron' : 'a ring of stainless steel'} hidden in it hold it in.` : 'The weight of the drum alone holds in the outward push of the shell.'
  const close = thin ? `The line of its forces takes up ${used}% of the thickness of the shell.` : crush ? `The stone between the windows is loaded to ${used}% of what it can bear.` : `The push of the shell uses ${used}% of what the drum${s.chain ? ' and its chain' : ''} can hold.`
  const fix = thin ? 'Thicken the shell, or give it a higher curve.' : crush ? 'Make the windows narrower, or the drum thicker.' : d.domeChain === 'none' || d.domeChain === 'oak' ? 'Put a chain of iron round its foot, or give it a higher curve.' : 'Give it a higher curve, or a thicker and lower drum.'
  return { safety, why, close, fix }
}
