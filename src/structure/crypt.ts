import type { Crypt } from '../chapels/crypt'
import { fitOf, type Fit } from '../chapels/design'
import { LEAST, squeeze, TOMB } from '../chapels/fit'
import { bare } from '../chapels/room'
import type { BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import { LEAD_ROOF, statusOf, used, type Check, type PartId } from './analyse'
import { MATERIALS, SOILS } from './materials'
import { rockAt } from '../masonry/quarries'
import { graded } from '../masonry/strength'
import { geometricSafety, loadMoments, strutFit, thrustRange, type ArchStrip } from './thrust'

const G = 9.81
/** People on the floor above, and an altar of solid stone, in newtons a square metre. */
const CROWD = 5000, ALTAR = 23000
/** Rubble and paving over a vault, and the earth beside a wall, kg/m³. */
const FILL = 1900, EARTH = 1800
/** How deep the footings of the church go where nothing is dug beside them, m. */
export const SHALLOW = 1.7
/** The stone between a room below and the earth, m, where the crypt has no wall of its own drawn. */
const WALL = 1
/** How much of its own pressure each soil passes sideways onto a wall. */
const SIDEWAYS = { rock: 0, gravel: 0.22, sand: 0.3, clay: 0.45 } as const

interface Arch { /** Half the span and the rise, m. */ half: number; rise: number; /** Thickness of the vault, and from its crown to the floor above. */ t: number; cover: number; density: number; /** Load on the floor at x, N/m². */ on: (x: number) => number }
/** A strip of vault one metre wide. Returns how much thinner it could be, the least and greatest push it can settle on, and its load. */
export function vaultStrip({ half, rise, t, cover, density, on }: Arch) {
  const n = 40, x: number[] = [], lo: number[] = [], hi: number[] = [], w: number[] = [], dx = (2 * half) / n
  for (let i = 0; i < n; i++) {
    const at = (i + 0.5) * dx, u = at - half, y = rise * Math.sqrt(1 - (u / half) ** 2), slope = (rise * u) / half ** 2 / Math.sqrt(1 - (u / half) ** 2), top = rise + cover
    // Solid rubble behind the haunches, to half their height, is as good as vault.
    const over = Math.min(top, Math.max(y + t * Math.hypot(1, slope), rise * 0.5))
    x.push(at); lo.push(y); hi.push(over); w.push(((over - y) * density * G + Math.max(0, top - over) * FILL * G + on(u)) * dx)
  }
  const load = w.reduce((a, b) => a + b, 0), strip: ArchStrip = { x, lo, hi, M: loadMoments(x, w).M }, fit = (s: ArchStrip, H: number) => strutFit(s, H, 1.5)
  return { safety: geometricSafety(strip, fit, load / 4), push: thrustRange(strip, fit, load / 4) ?? ([load / 4, load / 4] as [number, number]), load }
}

/** A wall `t` thick with earth `deep` behind it, and the vault of the room leaning against its other side. */
function bank(t: number, deep: number, k: number, v: ReturnType<typeof vaultStrip>, springs: number, density: number, footing = { press: 0, tall: 0 }) {
  const N = t * deep * density * G + v.load / 2, earth = (k * EARTH * G * deep ** 3) / 6 + (k * CROWD * deep ** 2) / 2 + (k * footing.press * footing.tall ** 2) / 2 + (v.load / 2) * (t / 4)
  // Where the vault pushes harder than the earth, the ground outside pushes back, up to the most it can before it heaves.
  const H = Math.min(v.push[1], Math.max(v.push[0], earth / Math.max(0.1, springs))), over = H * springs - earth, held = k ? (EARTH * G * deep ** 3) / 6 / k : Infinity
  return t / 2 / Math.max(t * 0.025, (over > 0 ? Math.max(0, over - held) : -over) / N)
}

export interface Dug { checks: Check[]; /** What the soil under the church has left, or Infinity. */ ground: number }
const check = (part: PartId, label: string, safety: number, why: string, close: string, fix: string): Check => { const s = Number.isFinite(safety) ? Math.min(20, Math.max(0, safety)) : 20, status = statusOf(s); return { part, label, safety: s, status, why: status === 'risk' ? close : why, fix } }

/** The room below, by the same hand methods as the rest. `press` is how hard the footings press in the bays, and `most` anywhere, in kPa. */
export function cryptChecks(d: BayDesign, l: Plan, press: number, most: number): Dug {
  const c = l.crypt; if (!c) return { checks: [], ground: Infinity }
  const stone = graded(rockAt(d, 'wall'), d.masonry), { load, vault, columns } = carried(c, d, stone), k = SIDEWAYS[d.soil], soil = SOILS[d.soil], deep = -c.floor
  const t = c.kind === 'hall' ? l.g.a + 0.15 - c.half : WALL, springs = Math.max(0.3, vault.spring - c.floor), piles = d.foundation !== 'footings', left = d.chapels?.footings === 'shallow' && !piles
  const wall = bank(t, deep, k, vault, springs, stone.density), worst = Math.min(vault.safety, wall, columns), room = c.kind === 'ring' ? 'galleries' : 'crypt'
  const names: [number, string, string, string][] = [
    [vault.safety, 'The vaults of the crypt are too thin for the floor and the altar on them.', `The load on the floor above brings the vaults ${used(vault.safety)} of the way to falling in.`, d.altarSteps > 3 ? 'Take away steps of the high altar.' : 'Choose another crypt.'],
    [wall, `The earth pushes the walls of the ${room} in.`, `The earth bends the walls of the ${room} ${used(wall)} of the way to falling in.`, 'Build on firmer ground.'],
    [columns, `The columns of the crypt crush under the choir. Each carries ${(load / 9810).toFixed(0)} tonnes.`, `Each column of the crypt carries ${(load / 9810).toFixed(0)} tonnes, ${used(columns)} of what its stone can bear.`, 'Make the columns thicker, or build them of harder stone.']]
  const first = names.sort((a, b) => a[0] - b[0])[0]
  const checks = [check('crypt', c.kind === 'ring' ? 'Galleries of the crypt' : 'Crypt', worst, worst < 1 ? first[1] : c.kind === 'hall' ? 'The columns carry the choir, and the walls hold back the earth.' : 'The vaults carry the floor of the church, and the walls hold back the earth.', first[2], first[3])]
  // Footings left where they were stand above the floor beside them, and the soil under them leans on the wall of the room.
  const width = l.g.D * 0.95 * 1.6 * d.footingSpread, edge = width / 2, gap = Math.max(0, c.kind === 'ring' ? c.ring!.ri - l.g.a - edge : c.kind === 'shrine' ? l.g.a - edge - c.wells[0].x1 : 0), tall = deep - SHALLOW - gap
  if (left) {
    const s = tall > 0 ? Math.min(20, bank(t, deep, k, vault, springs, stone.density, { press: (press * 1000 * width) / (width + gap + tall), tall })) : 20
    checks.push(check('footing', `Footings by the ${room}`, s, s < 1 ? `The footings of the choir piers stand ${(deep - SHALLOW).toFixed(1)} m above the floor of the ${room}. The ${soil.name.toLowerCase()} under them pushes the wall in, and the piers go down after it.` : d.soil === 'rock' ? `The footings stand on rock, which needs no wall to hold it up beside the ${room}.` : `The footings stand clear of the ${room}.`, `The ${soil.name.toLowerCase()} under the footings bends the wall of the ${room} ${used(s)} of the way to falling in.`, `Take the footings down to the floor of the ${room}.`))
  }
  // Footings taken down are longer, and stone is heavier than the earth it takes the place of.
  const more = left || piles ? 0 : (Math.max(0, deep - SHALLOW) * (stone.density - EARTH) * G) / 1000
  return { checks, ground: more ? soil.bearing / (most + more) : Infinity }
}

/** What the vaults and columns of a crypt carry. */
export function carried(c: Crypt, d: BayDesign, stone: { density: number; strength: number }) {
  const spring = c.ring ? c.ring.spring : c.kind === 'hall' ? c.floor + (c.crown - c.floor) * 0.66 : c.floor + 1.3, half = c.wide / 2, cover = c.raise - c.crown, steps = Math.round(d.altarSteps) * (d.sanctuary?.rise ?? 0.17) * stone.density * G, table = (d.sanctuary?.deep ?? 1.1) / 2
  const v = vaultStrip({ half, rise: c.crown - spring, t: Math.min(cover - 0.1, Math.max(0.25, half * 0.14)), cover, density: stone.density, on: x => CROWD + (c.ring ? 0 : steps + (Math.abs(x) < table ? ALTAR : 0)) })
  if (c.kind !== 'hall') return { vault: { ...v, spring }, load: 0, columns: Infinity }
  // Each column takes a whole vault, and half of the altar where that stands over it.
  const area = Math.PI * c.r ** 2, tall = spring - c.floor, load = v.load * c.long + area * tall * stone.density * G
  // Stone gives a thousand times its strength, and half is lost where a slender shaft cracks on one side.
  const bows = (Math.PI ** 2 * stone.strength * 1e9 * (Math.PI / 4) * c.r ** 4) / tall ** 2 / 2
  return { vault: { ...v, spring }, load, columns: Math.min((stone.strength * 1e6 * area) / load, bows / load) }
}

/** The hollow cut deepest into the side wall of a chapel round the apse: how wide, how deep, and the height of its foot. */
function cutIn(fit: Fit, long: number, thick: number) {
  const k = squeeze(fit, long), out: { what: string; wide: number; deep: number; foot: number }[] = []
  if (fit.statues === 'cut' && k >= LEAST) out.push({ what: 'niches', wide: fit.width * k, deep: Math.min(fit.depth, thick - 0.35), foot: fit.arcade === 'yes' ? Math.max(2.32, fit.foot) : fit.foot })
  if (fit.tomb === 'yes' && long >= TOMB) out.push({ what: 'tombs', wide: 2.24, deep: Math.min(0.5, thick - 0.3), foot: 0.78 })
  return out
}

/**
 * What the hollows take from the side walls of the chapels round the apse. The load above arches over a hollow and comes down
 * beside it, off the middle of the stone that is left. Whether the walls of a chapel hold against the push of its vault is
 * not weighed. Niches in the chapels between the buttresses are cut into stone added for them, and take nothing from the buttress.
 */
export function chapelCheck(d: BayDesign, l: Plan): Check | null {
  if (!d.chapels || !l.chapels || l.straight < 0.05) return null
  const T = 0.85, stone = graded(rockAt(d, 'wall'), d.masonry, T), R = l.chapelR, S = l.straight + 0.05, tall = l.g.arcadeTop + 0.1
  const all = Array.from({ length: l.sides }, (_, i) => cutIn(fitOf(d.chapels!, i + 1), bare(l), T)).flat().map(h => {
    // The wall itself, half a vault of 0.18 m with its ribs, and half the roof.
    const N = (T * (tall - h.foot) * stone.density * G + R * 1.9 * 0.2 * stone.density * G + LEAD_ROOF * R) * S, gone = h.wide * h.deep, area = S * T - gone, mid = (S * T * T / 2 - gone * (T - h.deep / 2)) / area, off = Math.abs(T / 2 - mid)
    return { ...h, safe: Math.min(mid / off, (stone.strength * 1e6 * area * (1 - off / mid)) / N) }
  })
  if (!all.length) return null
  const worst = all.reduce((a, b) => (b.safe < a.safe ? b : a)), what = worst.what
  return check('niche', `Walls behind the ${what}`, worst.safe, worst.safe < 1 ? `The ${what} are cut so deep that the stone left behind them gives way.` : `Cut ${worst.deep.toFixed(2)} m deep, they leave ${(T - worst.deep).toFixed(2)} m of wall behind them, and the load comes down on either side.`, `The stone left beside the ${what} is worked to ${used(worst.safe)} of what it can bear.`, what === 'niches' ? 'Cut the niches less deep, or stand the saints in frames.' : 'Leave out the tombs, or make the chapels deeper.')
}
