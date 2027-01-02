import { readOwn } from '../model/own'
import { analyseBelfry, type BelfryLoad } from '../belfry/analyse'
import type { BelfryDesign } from '../belfry/design'
import { stagesOf } from '../belfry/stage'
import { belfryTowers } from '../build/front'
import { m, type BayDesign } from '../model/params'
import { flecheOf } from '../dome/dome'
import { domeCheck, domeStands } from '../dome/stand'
import { lay } from '../model/plan'
import { AIR, analyse, LEAD_ROOF, statusOf, used, type Analysis, type Check, type PartId } from './analyse'
import { chapelCheck, cryptChecks } from './crypt'
import { caseWeight, fill, type Core, holds, pierCore, pressed, pileLimit, PILE, quick } from './core'
import { MATERIALS, SOILS } from './materials'
import { rockAt } from '../masonry/quarries'
import { graded } from '../masonry/strength'
import { INNER } from './hidden.materials'
import { box, cage, heft, lattice, props, round, strut } from './section'

const G = 9.81
/** Gust squared, about 2.2, times the push and pull on a square tower (1.6) and on an eight-sided spire (1.4). */
const SQUARE = 3.5, EIGHT = 3.1
/** Swinging bells wear masonry as if they pulled 2.5 times as hard (DIN 4178). */
const WEAR = 2.5
/** Wind grows with height above open country. The design wind is taken at forty metres. */
const aloft = (y: number) => Math.max(0.6, (Math.max(5, y) / 40) ** 0.3)

/**
 * The parts that one bay does not have: the crossing, the west towers, their spires and the flèche. Each is an estimate
 * by hand methods, in the storm and with the bells ringing, and says how near its load comes to the edge of the stone.
 */
export function churchChecks(d: BayDesign, bells: BelfryLoad[] = [], l = lay(d), shake = 0): { checks: Check[]; ground: number } {
  const g = l.g, checks: Check[] = [], pierMat = graded(rockAt(d, 'pier'), d.masonry, g.D, true), wallMat = graded(rockAt(d, 'wall'), d.masonry, g.tw), vaultMat = graded(rockAt(d, 'web'), d.masonry)
  const add = (part: PartId, label: string, safety: number, why: string, close: string, fix: string) => { const s = Number.isFinite(safety) ? Math.min(20, Math.max(0, safety)) : 20, status = statusOf(s); checks.push({ part, label, safety: s, status, why: status === 'risk' ? close : why, fix }) }
  const q = 0.5 * AIR * (d.wind / 3.6) ** 2, half = g.D * 0.5 * 1.25

  // ---- Crossing. Each great pier takes half a bay of wall from two arms, a quarter of the vault and roof, and of the flèche.
  const glass = 2 * l.cornerBay.arcHalf * d.windowWidth * (g.H - g.triTop) * 0.78
  const bayWall = (Math.max(0.15, g.A * (g.wallTop - g.triTop) - glass) + g.A * (g.triTop - g.arcadeTop) * 0.62 + Math.max(1, g.A * (g.arcadeTop - g.capital) - l.cornerBay.arcHalf * 2 * l.cornerBay.arcadeRise * 0.72)) * g.tw * wallMat.density * G
  const R = (g.D / 2) * d.crossingPier * 1.12, area = Math.PI * R * R, f = m(flecheOf(d)), fleche = f > 2 ? f * f * 550 : 0
  const vault = ((g.a * g.a) * 1.5 * g.web + 5 * g.a * g.rib * g.rib) * vaultMat.density * G, roof = LEAD_ROOF * g.a * g.a * 2
  // A dome comes down on the four piers in place of the vault, the roof and the flèche.
  const over = l.dome ? domeStands(d, l.dome, l) : null
  const inCross = pierCore(d, 2 * R), top = bayWall + (over ? over.weight / 4 : vault + roof + fleche / 4), N = top + (inCross ? caseWeight(area, inCross, pierMat.density) : area * pierMat.density * G) * g.spring
  // The arcades of both arms lean on the pier where nothing leans back. It bends between the floor and the great arches.
  const span = l.cornerBay.arcHalf * 2, push = (bayWall * span) / (8 * Math.max(0.5, l.cornerBay.arcadeRise)), at = g.capital, bend = (push * at * Math.max(0, g.spring - at)) / Math.max(1, g.spring)
  const e = (bend * Math.SQRT2) / N, stable = R / Math.max(e, R * 0.05), grip = Math.max(0.02, 1 - e / R) * area, crush = graded(rockAt(d, 'pier'), d.masonry, 2 * R, true).strength * 1e6 / (N / grip), cross = inCross ? holds(quick(inCross), N, bend * Math.SQRT2, euler(inCross, g.spring) / N) : Math.min(stable, crush)
  if (inCross) add('crossing', 'Crossing piers', cross, cross < 1 ? `Two arms and the ${over ? 'dome' : 'vault'} come down on each great pier, and ${d.pierCore === 'tendons' ? 'the tendons in it give way' : 'its core gives way'}.` : `${d.pierCore === 'tendons' ? 'Tendons in each great pier press its stones together, and it holds' : 'A core in each great pier holds'} the walls of two arms and the push of their arcades.`, `${d.pierCore === 'tendons' ? 'Their pressed stones' : 'Their cores'} are worked to ${used(cross)} of what they can bear.`, 'Make the crossing piers thicker.')
  else add('crossing', 'Crossing piers', cross,
    cross < 1 ? (crush < stable ? `Two arms and the ${over ? 'dome' : 'vault'} come down on each great pier, and the stone crushes.` : 'The arcades of two arms push on each great pier from below, and nothing pushes back. It bows into the crossing until it opens.') : 'The great piers hold the walls of two arms and the push of their arcades.',
    crush < stable ? `Their stone is loaded to ${used(cross)} of what it can bear.` : `The push of the arcades bends them ${used(cross)} of the way to opening. The piers of Salisbury bowed so under their tower.`, 'Make the crossing piers thicker.')

  if (over) { const c = domeCheck(d, over); add('dome', 'Dome', c.safety, c.why, c.close, c.fix) }

  // ---- West towers. Hollow and square, held by the church as far as the head of its walls and free above.
  // Each tower is judged by itself, and the nearer to its edge is told of.
  const sides = belfryTowers(d, l).map(tower => {
  const found: Check[] = [], add = (part: PartId, label: string, safety: number, why: string, close: string, fix: string) => { const s = Number.isFinite(safety) ? Math.min(20, Math.max(0, safety)) : 20, status = statusOf(s); found.push({ part, label, safety: s, status, why: status === 'risk' ? close : why, fix }) }
  const b = tower.inside + 2 * tower.wall, ring = b * b - tower.inside ** 2, pierced = Math.min(0.8, Math.max(...tower.openings.map(o => (o.at.length * o.width) / b)))
  const free = tower.top - tower.base, open = tower.openings.reduce((s, o) => s + Math.max(0, Math.min(tower.top, o.spring + o.rise * 0.6) - o.sill), 0), cored = d.towerCore !== 'solid', tied = d.towerCore === 'tendons', shaft = cored ? skinned(d, b, tower.wall, tower.density) * (free - open * pierced) : ring * (free - open * pierced) * tower.density * G
  // The shell of a spire thins as it climbs: at Salisbury from two feet to nine inches.
  const c0 = tower.crown, spire = tower.spire > 2 ? tower.spire : 0, wide = c0.wide || b * 0.86, stony = c0.shell > 0, shell = cored && stony && !tied ? SHELL + m(d.facing) : c0.shell, cone = c0.weight * (cored && stony && !tied ? ((shell / c0.shell) * 2450) / tower.density : 1)
  // A drum under the spire meets the wind over its whole height, and a spire over half of it.
  const eight = c0.kind !== 'pyramid' && c0.kind !== 'saddle', blow = q * (eight ? EIGHT : SQUARE) * aloft(tower.top + spire * 0.4) * c0.sail * (wide * c0.drum + (wide / 2) * c0.spire * (c0.kind === 'saddle' ? 1.5 : 1)), arm = spire ? (wide * c0.drum * (c0.drum / 2) + (wide / 2) * c0.spire * (c0.drum + c0.spire * 0.36)) / (wide * c0.drum + (wide / 2) * c0.spire) : 0, face = q * SQUARE * aloft(tower.base + free * 0.6) * b * free
  const bell = bells.reduce((s, k) => Math.max(s, WEAR * Math.hypot(k.pull.x, k.pull.z) * Math.max(0, k.y - tower.base)), 0), hung = bells.reduce((s, k) => Math.max(s, k.dead), 0)
  const M = (face * free) / 2 + blow * (free + arm) + bell + shake * (shaft * (free / 2) + cone * (free + (c0.drum + spire) * 0.3)), W = shaft + cone + hung, off = M / W, tip = b / 2 / Math.max(off, b * 0.025)
  // Lower down each corner stands on a leg, and the two inner legs are piers of the nave.
  const below = cored ? skinned(d, b, tower.wall, tower.density) * (tower.base - g.triTop) : ring * (tower.base - g.triTop) * tower.density * G, legs = W + below, legArea = (Math.PI / 4) * (half * 2) ** 2 * 1.15, leg = legs / 4 + M / (2 * b) + bayWall * 0.75 + (LEAD_ROOF * g.L * g.a) / 2
  const squash = (Math.min(pierMat.strength, wallMat.strength) * 1e6 * legArea) / leg, wallCrush = (graded(d.masonry?.stoneTower || d.masonry?.stoneWall ? rockAt(d, 'tower') : MATERIALS.limestone, d.masonry, tower.wall).strength * 1e6) / ((W / ring) * (1 + (2 * off) / b)), stands = Math.min(tip, squash, wallCrush)
  if (cored) {
    // The core is a square tube, or four steel corners, tied down into the legs; and the legs run on to the ground with cores of their own.
    // The church holds the legs on every side, so they are given only a small share of the bending.
    const c = shaftCore(d, b, tower.wall), lean = euler(c, 2 * (free + spire / 3)) / W, tube = holds(quick(c), W * 0.9, M, lean)
    const l = tied ? pressed(d, 'pier', half * 2, half * 2, true) : fill(d.towerCore as 'steel', d, half * 2, half * 2, true), over = quick(l), pull = legs / 4 - M / (2 * b), foot = Math.min(holds(over, leg, M * 0.04, euler(l, g.spring) / leg), holds(over, pull, M * 0.04)), s = Math.min(tube, foot)
    add('tower', 'West towers', s, s < 1 ? (tube < foot ? `The storm bends the towers until the ${tied ? 'tendons' : 'bars'} in their walls give way.` : `The ${tied ? 'legs' : 'cores of the legs'} under the towers give way.`) : `${tied ? 'Tendons run down inside the walls and hold them' : 'A frame inside the walls holds them'} down in a wind of ${Math.round(d.wind)} km an hour${bell ? ', with the bells ringing' : ''}.`, `The storm works the ${tied ? (tube < foot ? 'pressed stone of their walls' : 'pressed stone of their legs') : tube < foot ? 'cores of their walls' : 'cores of their legs'} to ${used(s)} of what they can bear.`, tube < foot ? 'Thicken the tower walls, or build them lower.' : 'Make the nave piers thicker, or the towers lower.')
  }
  const names: [number, string, string, string][] = [
    [tip, 'The storm bends the towers until their weight falls outside their walls.', `The storm${bell > M * 0.15 ? ' and the bells together bring' : ' brings'} their weight ${used(tip)} of the way out to the edge. At the edge they tip.`, 'Thicken the tower walls, or build them lower.'],
    [squash, 'Each tower stands on four legs, and the piers of the nave under its inner corners are crushed.', `The piers under their inner corners are loaded to ${used(squash)} of what the stone can bear.`, 'Make the nave piers thicker, or the towers lower.'],
    [wallCrush, 'The walls of the towers crush under their own height.', `Their walls are loaded to ${used(wallCrush)} of what the stone can bear.`, 'Thicken the tower walls.']]
  const worst = names.sort((x, y) => x[0] - y[0])[0]
  if (!cored) add('tower', 'West towers', stands, stands < 1 ? worst[1] : `They keep their weight within their walls in a wind of ${Math.round(d.wind)} km an hour${bell ? ', with the bells ringing' : ''}.`, worst[2], worst[3])
  if (spire && !stony) {
    // Oak under lead. Posts at the corners are pressed by the weight on them and by the storm, like those of the flèche.
    const n = eight ? 8 : 4, post = (d.roofFrame === 'steel' ? 0.3 : 0.35) ** 2, strong = d.roofFrame === 'steel' ? strut(0.3, 2.5, INNER.steelS355) : (d.roofFrame === 'glulam' ? INNER.glulam.comp : MATERIALS.oak.strength) * 1e6 * post, load = cone / n + (blow * arm) / ((n / 2) * wide * 0.9), s = strong / load
    add('spire', eight ? 'Spires of oak and lead' : 'Tower roofs', s, s < 1 ? 'The storm bends the oak frame under the lead until its posts splinter at the foot.' : 'A frame of oak under the lead carries it down to the walls.', `In the storm its posts are loaded to ${used(s)} of what they can bear.`, 'Lower the spires, or widen the towers beneath them.')
  } else if (spire && cored) {
    const c = spireCore(d, wide, shell), s = holds(quick(c), cone * 0.9, blow * arm + shake * cone * (c0.drum + spire) * 0.3, euler(c, 2 * spire) / (cone / 3))
    add('spire', 'Stone spires', s, s < 1 ? `The storm lays the spire over, and the ${tied ? 'tendons' : 'bars'} in its shell give way.` : tied ? 'Tendons hold its shell of stone down to the tower.' : 'A thin shell with bars in it stands behind the stone and is tied down to the tower.', `The storm works the ${tied ? 'pressed shell' : 'shell inside'} to ${used(s)} of what it can bear.`, 'Lower the spires, or widen the towers beneath them.')
  } else if (spire) {
    const lean = (blow * arm) / cone + shake * (c0.drum + spire) * 0.3, s = wide / 2 / Math.max(lean, wide * 0.025)
    add('spire', 'Stone spires', s, s < 1 ? 'A spire is a thin shell, and this one is too light for its height. The storm lifts its windward side and lays it over.' : 'Their own weight holds the spires down in the storm.', `The storm brings their weight ${used(s)} of the way to the lee edge. At the edge they go over.`, 'Lower the spires, or widen the towers beneath them.')
  }
  return { found, leg, legArea }
  })
  const worse = (part: PartId) => { const all = sides.flatMap(s => s.found.filter(c => c.part === part)).sort((a, b) => a.safety - b.safety); if (all[0]) checks.push(all[0]) }
  worse('tower'); worse('spire')
  const { leg, legArea } = sides.reduce((a, b) => (b.leg > a.leg ? b : a))
  if (f > 2) {
    const r = Math.min(2.1, g.a * 0.26), wind = q * EIGHT * aloft(g.wallTop + g.roofRise + f * 0.4) * f * r * 0.95, post = 0.35 ** 2, frame = d.roofFrame, holdsUp = frame === 'steel' ? strut(0.3, 2.5, INNER.steelS355) : (frame === 'glulam' ? INNER.glulam.comp : MATERIALS.oak.strength) * 1e6 * post, load = fleche / 8 + (wind * f * 0.36) / (4 * r), s = holdsUp / load, posts = frame === 'steel' ? 'steel' : frame === 'glulam' ? 'laminated' : 'oak'
    add('fleche', 'Flèche', s, s < 1 ? `The storm bends the flèche until its ${posts} posts ${frame === 'steel' ? 'buckle' : 'splinter'} at the roof.` : `Eight ${posts} posts carry it down through the roof to the crossing.`, `In the storm its ${posts} posts are loaded to ${used(s)} of what they can bear.`, 'Lower the flèche.')
  }
  // Under a great load the piles stand in a square about it, three widths apart, as far as the slab beneath can spread.
  const deep = d.foundation !== 'footings', under = (n: number, across: number) => (pileLimit(d) * Math.max(1, Math.floor((across * 1.6 * d.footingSpread + PILE.apart) / PILE.apart)) ** 2) / n
  const foot = (n: number, across: number) => n / (across * 1.6 * d.footingSpread) ** 2 / 1000
  return { checks, ground: deep ? Math.min(under(N, Math.sqrt(area) * 1.6), under(leg, Math.sqrt(legArea) * 1.6)) : SOILS[d.soil].bearing / Math.max(foot(N, Math.sqrt(area)), foot(leg, Math.sqrt(legArea))) }
}

/** Load at which a post held at both ends bows, N. A post free at its head counts as twice as long. */
const euler = (c: Core, long: number) => (Math.PI ** 2 * c.mat.E * 1e9 * c.mat.lasting * props(c.cut).I) / long ** 2
/** Concrete behind the stone of a spire, m. */
const SHELL = 0.18
/** What stands in the walls of a tower: a square tube of concrete, or steel posts at the corners laced on every face. */
function shaftCore(d: BayDesign, b: number, wall: number): Core {
  const f = 2 * m(d.facing), t = Math.max(0.15, Math.min(wall - f, 0.25 + b / 60))
  // Pressed stone is the whole wall, with nothing in front of it or behind.
  if (d.towerCore === 'tendons') return pressedTube(d, b, wall)
  return d.towerCore === 'steel' ? { cut: lattice(b - f - 0.1, b - f - 0.1, Math.min(1.1, Math.max(0.2, b / 9))), mat: INNER.steelS355 } : { cut: box(b - f, b - f, { wall: t, bar: d.rebar / 100 }), mat: INNER.concreteC50 }
}
const pressedTube = (d: BayDesign, b: number, wall: number): Core => { const c = pressed(d, 'wall', b, b); return { ...c, cut: { ...c.cut, wall } } }
const spireCore = (d: BayDesign, wide: number, shell: number): Core => (d.towerCore === 'tendons' ? { cut: round(wide, { wall: shell, squeeze: d.squeeze }), mat: pressed(d, 'wall', 1, 1).mat } : d.towerCore === 'steel' ? { cut: cage(wide * 0.92, 8, Math.max(0.15, wide / 20)), mat: INNER.steelS355 } : { cut: round(wide - 2 * m(d.facing), { wall: SHELL, bar: d.rebar / 100 }), mat: INNER.concreteC50 })
/** Weight of a metre of cored tower, N: stone on both faces, and the core between them. */
const skinned = (d: BayDesign, b: number, wall: number, density: number) => { const c = shaftCore(d, b, wall); return ((d.towerCore === 'tendons' ? 0 : 4 * b * 2 * m(d.facing) * density) + heft(c.cut) * c.mat.density) * G }

/** What the bells of these towers weigh, and how hard they pull. */
/** The church as its belfry has it, for whoever judges or builds it. */
export const withStage = (d: BayDesign, b: BelfryDesign | null | undefined): BayDesign => (b ? { ...d, stage: stagesOf(b) } : d)
/** The whole church with its bells ringing. */
export const judgeChurch = (d: BayDesign, b: BelfryDesign | null | undefined): Analysis => { const s = withStage(d, b); return analyseChurch(s, bellsIn(s, b)) }
export const bellsIn = (d: BayDesign, b: BelfryDesign | null | undefined): BelfryLoad[] => (b ? analyseBelfry(b, belfryTowers(d)).loads : [])

/** One bay and everything the whole church adds to it. */
export function analyseChurch(d: BayDesign, bells: BelfryLoad[] = []): Analysis {
  const a = analyse(d), l = lay(d), { checks: more, ground } = churchChecks(d, bells, l), soil = SOILS[d.soil].name
  const checks = [...a.checks.map(c => (c.part !== 'ground' || ground >= c.safety ? c : { ...c, safety: ground, status: statusOf(ground),
    why: ground < 1 ? `${soil} cannot carry the towers and the crossing. They sink deeper than the nave and tear away from it.` : ground < 1.5 ? `Under the towers and the crossing the foundations press on it with ${used(ground)} of what ${soil.toLowerCase()} can carry, so they may sink deeper than the nave.` : c.why })), ...more]
  // What is dug beside the footings, and what is hollowed out of the chapel walls.
  if (d.chapels) {
    const i = checks.findIndex(c => c.part === 'ground'), c = checks[i], under = SOILS[d.soil].bearing, dug = cryptChecks(d, l, under / a.checks.find(x => x.part === 'ground')!.safety, under / c.safety), cut = chapelCheck(d, l)
    if (dug.ground < c.safety) checks[i] = { ...c, safety: dug.ground, status: statusOf(dug.ground) }
    checks.push(...dug.checks, ...(cut ? [cut] : []))
  }
  // A pier or a wall that was shaped by itself may be weaker than its neighbours, and one is enough.
  for (const [key, patch] of Object.entries(readOwn(d.own))) {
    const place = key.split('|')[1], alone = analyse({ ...d, ...patch }).checks.filter(c => c.part === 'pier' || c.part === 'wall')
    for (const c of alone) { const i = checks.findIndex(x => x.part === c.part); if (c.safety < checks[i].safety - 0.01) checks[i] = { ...c, label: `${c.label} (${place})` } }
  }
  const worst = checks.reduce((p, c) => (c.safety < p.safety ? c : p))
  return { ...a, checks, worst, safety: worst.safety, status: worst.status }
}
