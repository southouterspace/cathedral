import { archY, derive, m, vaultY, type BayDesign } from '../model/params'
import { areaAt, clearAt, coreIn, isPlain, meanArea } from '../model/shaft'
import { barred, caseWeight, flyerCore, holds, massCore, onPiles, pierCore, PILE, quick, ribCore, steadiness, TIE, wallCore, type Core, type Limit } from './core'
import { rockAt } from '../masonry/quarries'
import { graded } from '../masonry/strength'
import { MATERIALS, SOILS } from './materials'
import { standing } from '../wave/stand'
import { waveOf } from '../wave/wave'
import { crownFit, geometricSafety, loadMoments, strutFit, thrustRange, type ArchStrip } from './thrust'

const G = 9.81
export const LEAD_ROOF = 1600 // N per m² of roof slope: oak, boards and lead
export const AIR = 1.25
/** Gust squared times the pressure and suction coefficients; gives about Mark's 100 t per bay at Chartres. */
const GUST_SHAPE = 2.9
const LEE_SHARE = 0.45
/** The most that the beam hidden above each aisle vault may push or pull, N. */
const LINK = 2e6

export type PartId = 'vault' | 'flyer' | 'buttress' | 'pier' | 'wall' | 'ground' | 'crossing' | 'tower' | 'spire' | 'fleche' | 'crypt' | 'footing' | 'niche' | 'aisle'
export type Status = 'stands' | 'risk' | 'fails'
export interface Check { part: PartId; label: string; safety: number; status: Status; why: string; fix: string }
export interface Line { part: PartId; points: [number, number][]; status: Status }
export interface Analysis {
  checks: Check[]
  lines: Line[]
  /** Outlines of what stands unseen inside, in the plane of the section. */
  within: { kind: 'concrete' | 'steel' | 'timber' | 'pile'; points: [number, number][] }[]
  safety: number
  status: Status
  worst: Check
  figures: { vaultThrust: number; pierStress: number; pierLoad: number; buttressMass: number; bayMass: number; windPerBay: number; lean: number }
}

export const statusOf = (s: number): Status => (s < 1 ? 'fails' : s < 1.5 ? 'risk' : 'stands')

interface Load { x: number; y: number; fx: number; fy: number } // fy downward positive
interface Joint { y: number; x0: number; x1: number; width: number; /** What its core can bend, where it has one. */ limit?: Limit }

interface Sum { n: number; h: number; mom: number }
const gather = (j: Joint, loads: Load[], from: Sum): Sum => {
  let { n, h, mom } = from
  for (const l of loads) if (l.y >= j.y - 1e-6) { n += l.fy; h += l.fx; mom += l.fy * l.x + l.fx * (l.y - j.y) }
  return { n, h, mom }
}
const NONE: Sum = { n: 0, h: 0, mom: 0 }

/**
 * Where the resultant of everything above a joint crosses it, for each joint from the top down. The dead weight never
 * changes while the thrusts are being sought, so it is summed once. Gives null at the first joint no safer than `floor`.
 */
function resultants(joints: Joint[], fixed: Load[], critical = Infinity) {
  const dead = joints.map(j => gather(j, fixed, NONE))
  const cross = (j: Joint, i: number, live: Load[]) => {
    const { n, h, mom } = gather(j, live, dead[i])
    const x = n > 0 ? mom / n : Infinity
    const c = (j.x0 + j.x1) / 2, half = (j.x1 - j.x0) / 2
    if (j.limit) return { j, n, h, x: n > 0 ? x : c, geometric: holds(j.limit, n, Math.abs(mom - n * c), critical), stress: 0 }
    const e = Math.abs(x - c)
    const geometric = half / Math.max(e, half * 0.05)
    const grip = 2 * Math.max(0, half - e)
    return { j, n, h, x, geometric, stress: grip > 0 ? n / (grip * j.width) : Infinity }
  }
  return (live: Load[], floor: number) => {
    const all: ReturnType<typeof cross>[] = []
    for (let i = 0; i < joints.length; i++) { const r = cross(joints[i], i, live); if (r.geometric <= floor) return null; all.push(r) }
    return all
  }
}

/** `shake` is a steady sideways pull, as a share of every stone's weight: how an earthquake is judged by hand. Give it with no wind. */
export function analyse(d: BayDesign, shake = 0): Analysis {
  const g = derive(d)
  // Joints, mortar and what fills the heart of the work change what the stone can bear.
  const shape = coreIn(d), laid = d.masonry, vaultMat = graded(rockAt(d, 'web'), laid), pierMat = graded(rockAt(d, 'pier'), laid, 2 * Math.max(shape.foot, shape.top), true), flyMat = graded(rockAt(d, 'buttress'), laid), butMat = graded(rockAt(d, 'buttress'), laid, g.bw)
  const wallMat = graded(rockAt(d, 'wall'), laid, g.tw)
  const inPier = pierCore(d, clearAt(shape, 0.5)), carries = d.flyerCore !== 'ornament', tie = TIE[d.roofFrame]
  const checks: Check[] = [], lines: Line[] = [], within: Analysis['within'] = []
  const add = (part: PartId, label: string, safety: number, why: string, close: string, fix: string) => {
    const s = Number.isFinite(safety) ? Math.max(0, safety) : 0, status = statusOf(s)
    checks.push({ part, label, safety: s, status, why: status === 'risk' ? close : why, fix })
  }

  // 1. High vault. Severy loads gather on the diagonal ribs, whose profile carries the thrust.
  const barredVault = d.vaultCore !== 'solid', vaultTied = d.vaultCore === 'tendons', vaultDensity = d.vaultCore === 'concrete' ? 2500 : vaultMat.density
  const n = 40, x: number[] = [], w: number[] = []
  const dx = g.va / n, nz = 12, dz = g.vb / nz
  const y = (px: number, pz: number) => vaultY(g.va, g.vb, g.vaultRise, px, pz)
  for (let i = 0; i < n; i++) {
    const px = (i + 0.5) * dx
    let area = 0
    for (let k = 0; k < nz; k++) {
      const pz = (k + 0.5) * dz, e = 0.02
      const sx = Math.min(3, Math.abs(y(px + e, pz) - y(px - e, pz)) / (2 * e)), sz = Math.min(3, Math.abs(y(px, pz + e) - y(px, pz - e)) / (2 * e))
      area += 2 * dx * dz * Math.sqrt(1 + sx * sx + sz * sz)
    }
    const ribLength = dx * (2 * Math.hypot(1, g.vb / g.va) + 1) * 1.25
    x.push(px); w.push((area * g.web + ribLength * g.rib * g.rib * 0.75) * vaultDensity * G)
  }
  const { M, V } = loadMoments(x, w)
  const diag = Math.hypot(g.va, g.vb), k = diag / g.va
  const depth = g.web + g.rib
  // The haunches are packed with rubble to about a third of the rise, so the free arch starts above that.
  let last = n - 1
  while (last > 8 && archY(diag, g.vaultRise, x[last] * k) < g.vaultRise * 0.34) last--
  const strip: ArchStrip = { x: x.slice(0, last + 1), lo: [], hi: [], M: M.slice(0, last + 1) }
  for (let i = 0; i <= last; i++) {
    const e = 0.05, s = (archY(diag, g.vaultRise, x[i] * k + e) - archY(diag, g.vaultRise, Math.max(0, x[i] * k - e))) / (2 * e)
    const base = g.spring + archY(diag, g.vaultRise, x[i] * k) - g.rib
    strip.lo.push(base); strip.hi.push(base + depth * Math.sqrt(1 + s * s))
  }
  const halfWeight = V[n - 1]
  const ribs = barredVault ? barred(strip, V, quick(ribCore(d, g)), crownFit, halfWeight) : null
  const vaultSafety = ribs?.safety ?? geometricSafety(strip, crownFit, halfWeight)
  const range = ribs?.range ?? thrustRange(strip, crownFit, halfWeight)
  const thrust = range ? range[0] * (ribs ? 1 : 1.02) : (halfWeight * g.va) / (2.2 * g.vaultRise)
  add('vault', 'High vault', vaultSafety,
    ribs ? (vaultSafety < 1 ? `The ${vaultTied ? 'tendons' : 'bars'} in the ribs give way, and the vault folds.` : `${vaultTied ? 'Tendons' : 'Bars'} inside the ribs hold the vault wherever the path of force strays from the stone.`) : vaultSafety < 1 ? 'No path of force fits inside the ribs and webs, so hinges open and the vault folds.' : 'The path of force stays inside the ribs and webs.',
    ribs ? `The ribs and the ${vaultTied ? 'tendons' : 'bars'} in them are worked to ${used(vaultSafety)} of what they can bear.` : `The path of force only just fits. It needs ${used(vaultSafety)} of the depth of the ribs and webs, so a small shift of the walls could open hinges.`,
    ribs ? `Give the vault more rise, deeper ribs, or ${vaultTied ? 'a harder squeeze' : 'more steel'}.` : 'Give the vault more rise, or deeper ribs.')
  const vaultStress = thrust / (depth * g.L * 0.35) / 1e6

  // 2. Flyers. Each can push back with anything between its idle thrust and its crushing limit.
  const span = g.flyX1 - g.flyX0
  const flyerDensity = d.flyerCore === 'solid' || d.flyerCore === 'tendons' ? butMat.density : 2450
  const flyers = g.tiers.map(t => {
    const fx: number[] = [], lo: number[] = [], hi: number[] = [], load: number[] = [], nf = 24
    const top = (px: number) => t.y + t.depth - g.slope * px
    const soffit = flyerSoffit(g, t)
    for (let i = 0; i <= nf; i++) {
      const px = (span * i) / nf
      fx.push(px); lo.push(soffit(px)); hi.push(top(px))
      load.push(Math.max(0.05, top(px) - soffit(px)) * g.fw * (span / nf) * (i === 0 || i === nf ? 0.5 : 1) * flyerDensity * G)
    }
    const lm = loadMoments(fx, load), s: ArchStrip = { x: fx, lo, hi, M: lm.M }
    const weight = lm.V[nf]
    const minDepth = Math.min(...hi.map((h, i) => h - lo[i])) * Math.cos(Math.atan(g.slope))
    if (d.flyerCore !== 'solid') {
      const limit = quick(flyerCore(d, minDepth, g.fw))
      // Ornament is hollow, about a third of the weight, and is built in at both ends like a beam.
      if (!carries) return { s, weight: weight * 0.35, range: null, safety: holds(limit, 0, (weight * 0.35 * span) / 12), crush: 0, at: null }
      const b = barred(s, lm.V.map(v => Math.abs(v - weight / 2)), limit, strutFit, weight)
      return { s, weight, range: b.range, safety: b.safety, crush: Infinity, at: b.at }
    }
    const r = thrustRange(s, strutFit, weight)
    const crush = (minDepth * g.fw * flyMat.strength * 1e6) / 2
    return { s, weight, range: r ? ([r[0], Math.max(r[0], Math.min(r[1], crush))] as [number, number]) : null, safety: geometricSafety(s, strutFit, weight), crush, at: null }
  }), acting = carries ? flyers : []

  // 3. Wind on the lee side, where suction adds to the vault's push.
  const q = 0.5 * AIR * (d.wind / 3.6) ** 2 * GUST_SHAPE
  const windTotal = q * g.L * (g.wallTop + g.roofRise)
  // Where a frame or a tie joins the two sides, the side that faces the wind is judged as well.
  const both = !!inPier || tie > 0, facing = -(1 - LEE_SHARE) / LEE_SHARE
  const windRoof = q * LEE_SHARE * g.L * g.roofRise
  const windWall = q * LEE_SHARE * g.L * (g.wallTop - g.triTop)

  // 4. Weights on the nave pier.
  const den = wallMat.density * G
  const windowArea = 2 * g.arcHalf * d.windowWidth * (g.H - g.triTop) * 0.78
  const roof = (LEAD_ROOF * g.L * Math.hypot(g.N / 2, g.roofRise))
  const clere = Math.max(0.15, g.L * (g.wallTop - g.triTop) - windowArea) * g.tw * den
  const tri = g.L * (g.triTop - g.arcadeTop) * g.tw * 0.62 * den
  const spandrel = Math.max(1, g.L * (g.arcadeTop - g.capital) - g.arcHalf * 2 * g.arcadeRise * 0.72) * g.tw * den
  const shafts = d.pierShafts * (Math.PI / 8) * m(d.shaftDiameter) ** 2, area = (y: number) => areaAt(shape, Math.min(1, Math.max(0, y / g.capital))) + shafts
  const pierWeight = caseWeight(meanArea(shape) + shafts, inPier, pierMat.density) * g.capital

  // Aisle vault: small, pushes the buttress out and the pier in.
  const aisleW = g.A * g.L * 1.35 * (g.web * 0.8) * vaultDensity * G * 1.25
  const aisleThrust = (aisleW / 2) * (g.aisleHalf / 2) / (g.aisleRise * 0.75)
  const aisleY = g.arcadeTop - g.aisleRise * 0.6
  const aisleRoof = LEAD_ROOF * g.A * g.L * 1.15

  const inner = g.a - g.tw / 2
  // H is the push of the vault, F the push of each flyer, T the strut of the roof's tie beams, or their pull if negative,
  // and S what a beam above the aisle vault passes from the pier to the buttress. Only a church with a core has that beam.
  const swing = (list: Load[], way: number) => (shake && way ? list.map(l => ({ ...l, fx: l.fx + Math.sign(way) * shake * l.fy })) : list)
  const naveDead = (wind: number): Load[] => swing([
    ...(shake && wind ? [{ x: inner, y: (g.spring + g.wallTop) / 2, fx: Math.sign(wind) * shake * halfWeight, fy: 0 }] : []),
    { x: g.a, y: g.wallTop, fx: (wind * windRoof) / 2, fy: roof },
    { x: g.a, y: (g.wallTop + g.triTop) / 2, fx: (wind * windWall) / 2, fy: 0 },
    ...slices(g.triTop, g.wallTop, clere, g.a),
    ...slices(g.arcadeTop, g.triTop, tri, g.a),
    ...slices(g.capital, g.arcadeTop, spandrel, g.a),
    { x: g.a, y: g.capital * 0.5, fx: 0, fy: pierWeight },
    { x: g.a, y: aisleY, fx: -aisleThrust, fy: (aisleW + aisleRoof) / 2 },
    ...(carries ? [] : flyers.map((f, i) => ({ x: g.flyX0, y: g.tiers[i].y, fx: 0, fy: f.weight / 2 }))),
  ], wind)
  const linkY = g.arcadeTop + 0.3
  /** The line of thrust in each flyer. The wall and the buttress at its two ends are pushed by the same one. */
  const struts = (F: number[]) => acting.map((f, i) => strutFit(f.s, F[i]))
  const naveLoads = (H: number, F: number[], T: number, S: number, fits: ReturnType<typeof struts>): Load[] => {
    const c = crownFit(strip, H)
    return [
      { x: g.a, y: g.wallTop, fx: T, fy: 0 },
      ...(S ? [{ x: g.a, y: linkY, fx: -S, fy: 0 }] : []),
      { x: inner + 0.35, y: Math.min(c.y0 - strip.M[last] / H, g.wallTop - 0.5), fx: H, fy: halfWeight },
      ...acting.map((f, i) => {
        const push = F[i], fit = fits[i]
        return { x: g.flyX0, y: Math.min(g.wallTop, fit.y0), fx: -push, fy: fit.q * push }
      }),
    ]
  }
  const resp = 0.45 // wall shafts add depth to the upper pier
  const wallJoints: Joint[] = [], wide = Math.max(1.4, g.L * (1 - d.windowWidth) * 0.8), inWall = wallCore(d, g, wide), wallLimit = inWall && quick(inWall)
  for (let i = 0; i < 14; i++) {
    const yy = g.wallTop - 0.8 - ((g.wallTop - 0.8 - g.arcadeTop) * i) / 13
    wallJoints.push({ y: yy, x0: wallLimit ? inner : inner - resp, x1: g.a + g.tw / 2 + 0.5, width: wide, ...(wallLimit && { limit: wallLimit }) })
  }
  // Each joint is as wide as the pier is there, and a core inside draws in with it.
  const side = Math.sqrt(area(0)), plain = isPlain(shape), pierLimit = inPier && quick(inPier)
  const pierJoints: Joint[] = [[g.capital - 0.01, 1], [g.capital * 0.5, 0.5], [0, 0]].map(([yy, t]) => { const s = plain ? side : Math.sqrt(area(t * g.capital)), limit = inPier && (plain ? pierLimit : quick(pierCore(d, clearAt(shape, t))!)); return { y: yy, x0: g.a - s / 2, x1: g.a + s / 2, width: s, ...(limit && { limit }) } })

  // Buttress: stepped, heavier towards the ground.
  const stages = buttressStages(g), inMass = stages.map(s => massCore(d, s.x1 - s.x0, g.bw)), massLimits = inMass.map(c => c && quick(c)), massWeight = stages.map((s, i) => caseWeight((s.x1 - s.x0) * g.bw, inMass[i], butMat.density) * (s.y1 - s.y0))
  const butDead: Load[] = [
    ...stages.flatMap((s, i) => slices(s.y0, s.y1, inMass[i] ? massWeight[i] : (s.x1 - s.x0) * g.bw * (s.y1 - s.y0) * butMat.density * G, (s.x0 + s.x1) / 2)),
    { x: stages[stages.length - 1].x1 - 0.9, y: g.buttressTop, fx: 0, fy: ((g.pinnacle * Math.min(g.bw, 1.8) ** 2) / 2.2) * butMat.density * G },
    { x: g.outer + 0.4, y: aisleY, fx: aisleThrust, fy: (aisleW + aisleRoof) / 2 },
    ...(carries ? [] : flyers.map((f, i) => ({ x: g.outer + 0.5, y: g.tiers[i].y - g.slope * span, fx: 0, fy: f.weight / 2 }))),
  ]
  const butLoads = (F: number[], S: number, fits: ReturnType<typeof struts>): Load[] => [
    ...(S ? [{ x: g.outer, y: linkY, fx: S, fy: 0 }] : []),
    ...acting.map(({ s, weight }, i) => {
      const f = F[i], fit = fits[i], e = s.x.length - 1
      return { x: g.outer + 0.5, y: fit.y0 + fit.q * s.x[e] - s.M[e] / f, fx: f, fy: weight - fit.q * f }
    }),
  ]
  const butJoints: Joint[] = []
  for (let i = 0; i < 18; i++) {
    const yy = g.buttressTop - 1 - ((g.buttressTop - 1) * i) / 17
    const s = stages.find(t => yy >= t.y0 && yy <= t.y1) ?? stages[0], limit = massLimits[stages.indexOf(s)]
    butJoints.push({ y: yy, x0: s.x0, x1: s.x1, width: g.bw, ...(limit && { limit }) })
  }
  // A core may be slender, so what it bends is reckoned with the lean it already has.
  const nave0 = naveDead(0), but0 = butDead, above = (list: Load[], y: number) => list.reduce((s, l) => s + (l.y >= y ? l.fy : 0), 0)
  const lean = steadiness(d, g, { pier: y => above(nave0, y) + (y < g.spring ? halfWeight : 0), mass: y => above(but0, y) }, carries, stages, area), critical = inPier || inMass[0] ? lean : Infinity

  // 5. Safe theorem again: vault and flyers may settle on any admissible push, so look for the kindest set,
  // once in still air and once in the storm, and keep the worse of the two.
  const pushes = acting.map(f => f.range ?? ([f.weight, f.weight] as [number, number]))
  const ranges: [number, number][] = [
    range ? [thrust, Math.max(thrust, Math.min(range[1], thrust * 6))] : [thrust, thrust],
    ...pushes,
    [1e3, 3e5],
    ...(both ? pushes : []),
    ...(inPier ? [[-LINK, LINK], [-LINK, LINK]] as [number, number][] : []),
  ]
  const butAt = (way: number) => resultants(butJoints, swing(shake && way ? [...butDead, ...acting.map((f, i) => ({ x: g.outer, y: Math.min(g.buttressTop, g.tiers[i].y), fx: Math.sign(way) * shake * f.weight, fy: 0 }))] : butDead, way), critical), k0 = acting.length, kS = 2 + 2 * k0
  const settle = (wind: number) => {
    const half = (w: number) => { const dead = naveDead(w); return { wall: resultants(wallJoints, dead, critical), pier: resultants(pierJoints, dead, critical), but: butAt(w) } }
    const lee = half(wind), windward = both ? half(wind * facing) : null
    // A trial no better than the best so far is given up at the first joint that shows it.
    const stand = (to: typeof lee, H: number, F: number[], T: number, S: number, floor: number) => {
      const fits = struts(F), nl = naveLoads(H, F, T, S, fits), pier = to.pier(nl, floor), nave = pier && to.wall(nl, floor), but = nave && to.but(butLoads(F, S, fits), floor)
      return but && { F, S, nave, pier, but, score: Math.min(low(nave), low(pier), low(but)) }
    }
    const run = (X: number[], floor: number) => {
      const a = stand(lee, X[0], X.slice(1, 1 + k0), X[1 + k0], inPier ? X[kS] : 0, floor)
      if (!windward || !a) return a && { X, ...a }
      // The vault and the tie pull and push alike on both sides; the flyers of each side answer for themselves.
      const b = stand(windward, X[0], X.slice(2 + k0, 2 + 2 * k0), X[1 + k0], inPier ? X[kS + 1] : 0, floor)
      return b && { X, ...(b.score < a.score ? b : a) }
    }
    const at = (u: number[], floor: number) => run(u.map((v, i) => { const t = Math.min(1, Math.max(0, v)); return tie && i === 1 + k0 ? tie * (2 * t - 1) : inPier && i >= kS ? LINK * (2 * t - 1) : ranges[i][0] * (ranges[i][1] / ranges[i][0]) ** t }), floor)
    let u = ranges.map(() => 0.02), best = at(u, -Infinity)!
    const starts = [0.02, 0.3, 0.6]
    if (both) for (const h of starts) for (const f of starts) for (const t of tie ? [0, 0.25, 0.5, 0.75, 1] : starts) for (const l of inPier ? [-0.2, -0.05, 0, 0.05, 0.2] : [0]) { const s = ranges.map((_, i) => (i >= kS ? 0.5 + (i > kS ? -l : l) : i ? (i === 1 + k0 ? t : f) : h)), r = at(s, best.score); if (r && r.score > best.score) { best = r; u = s } }
    else for (const s of ranges.reduce<number[][]>((acc, _, i) => acc.flatMap(a => (i > 2 ? starts.slice(0, 2) : starts).map(t => [...a, t])), [[]])) {
      const r = at(s, best.score); if (r && r.score > best.score) { best = r; u = s }
    }
    // Seeded random descent: the score has creases that trap a coordinate search.
    let seed = 7, step = 0.2
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1 }
    for (let i = 0; i < (both ? 280 : 420); i++) {
      const t = u.map(v => Math.min(1, Math.max(0, v + rnd() * step))), r = at(t, best.score)
      if (r && r.score > best.score) { best = r; u = t; step = Math.min(0.4, step * 1.5) } else step = Math.max(0.004, step * 0.965)
    }
    return best
  }
  const calm = settle(0), storm = settle(1)
  const { X, F, nave, pier, but } = calm.score < storm.score ? calm : storm
  const crushOf = (r: { stress: number }[], strength: number) => strength / (Math.max(...r.map(v => v.stress)) / 1e6)

  const tied = d.pierCore === 'tendons', massTied = d.buttressCore === 'tendons', bones = d.pierCore === 'steel' ? 'steel' : tied ? 'tendons' : 'bars', bend = d.pierCore === 'steel' ? 'bends' : 'give way'
  const wallCrush = crushOf(nave, wallMat.strength), wallSafety = Math.min(low(nave), wallCrush), when = storm.score <= calm.score ? (shake ? 'In the earthquake' : 'In the storm') : 'Even in still air'
  add('wall', 'Upper wall', wallSafety,
    inWall ? (wallSafety < 1 ? `The ${bones} in the wall ${bend}, and the vault and the wind push it over.` : `The ${tied ? 'tendons in the wall' : 'column inside the wall'}${tie ? ' and the tie in the roof' : ''} ${tie || tied ? 'hold' : 'holds'} it upright against the vault and the wind.`) : wallSafety < 1 ? (flyers.length && !carries ? 'The flyers are only ornament, and nothing else props the wall against the push of the vault.' : flyers.length ? 'The vault and the wind push the upper wall over before the flyers can hold it.' : 'Nothing props the wall against the push of the vault.') : carries ? 'The flyers hold the wall upright against the vault and the wind.' : 'The wall is thick enough to stand against the vault and the wind by itself.',
    inWall ? `${when} the ${tied ? 'pressed stone of the wall' : 'column inside the wall'} is worked to ${used(wallSafety)} of what it can bear.` : wallCrush < low(nave) ? `The stone of the wall is loaded to ${used(wallSafety)} of what it can bear.` : `${when} the push of the vault bends the load ${used(wallSafety)} of the way to the edge of the wall. At the edge it goes over.`,
    inWall ? `Thicken the wall or the pier, ${tied ? 'press the stones harder' : 'put more steel in the core'}, or tie the roof.` : flyers.length && !carries ? 'Let the flyers carry, or put a core in the piers and the wall.' : flyers.length ? 'Raise the top flyer, add a tier, or thicken the wall.' : 'Add flying buttresses.')

  if (flyers.length && !carries) {
    const idle = Math.min(...flyers.map(f => f.safety))
    add('flyer', 'Flying buttresses', idle, idle < 1 ? 'Even as ornament the flyer is too thin to carry itself across its span.' : 'They are ornament and carry only themselves. The frame inside does their work.', `Carrying itself takes ${used(idle)} of what it can bear.`, 'Deepen the flyers.')
  } else if (flyers.length) {
    const worstFlyer = Math.min(...flyers.map((f, i) => (f.at ? f.at(F[i]) : Math.min(f.safety, f.range ? (2 * f.crush) / F[i] : 0))))
    add('flyer', 'Flying buttresses', worstFlyer,
      worstFlyer < 1 && d.flyerCore !== 'solid' ? `The ${d.flyerCore === 'tendons' ? 'tendons' : 'bars'} in the flyer give way under its push.` : worstFlyer < 1 ? 'The flyer is too thin to hold a line of force across its span, even under its own weight.' : 'Each flyer carries its push from wall to buttress inside its depth.',
      `The line of force only just fits, using ${used(worstFlyer)} of what the flyer can give.`,
      'Deepen the flyers.')
  }

  const butStable = low(but), butCrush = crushOf(but, butMat.strength), butSafety = Math.min(butStable, butCrush)
  add('buttress', 'Buttress', butSafety,
    inMass[0] ? (butSafety < 1 ? `The ${massTied ? 'tendons' : 'bars in its core'} give way, and it bends outward.` : carries ? (massTied ? 'Tendons press its stones together, so that it bends like one piece and carries the push of the flyers down.' : 'The core inside carries the push of the flyers down into the ground.') : `${massTied ? 'The pressed stone' : 'The core inside'} has only the aisle to hold.`) : butSafety < 1 ? (d.buttressStone === 'oak' ? 'Oak weighs a third of stone. It has too little weight to turn the push down into the ground.' : 'The push leaves the outer face, so the buttress tips outward.') : carries ? 'Its weight turns the push of the flyers down into the ground.' : 'It has only the aisle to hold.',
    inMass[0] ? `${when} ${massTied ? 'its pressed stone' : 'its core'} is worked to ${used(butSafety)} of what it can bear.` : butCrush < butStable ? `Its stone is loaded to ${used(butSafety)} of what it can bear.` : `${when} the push of the flyers comes ${used(butSafety)} of the way out to its edge. At the edge it tips.`,
    inMass[0] ? `Make it deeper, or ${massTied ? 'press its stones harder' : 'put more steel in its core'}.` : d.buttressStone === 'oak' ? 'Build it in stone.' : 'Make it deeper, or load it with a taller pinnacle.')

  const pierCrush = crushOf(pier, pierMat.strength), pierStable = low(pier), narrow = shape.top < shape.foot && Math.min(pier[0].geometric, crushOf([pier[0]], pierMat.strength)) <= Math.min(pierCrush, pierStable) * 1.001, bows = inPier ? Infinity : lean / 2, pierSafety = Math.min(pierCrush, pierStable, bows)
  add('pier', 'Nave pier', pierSafety,
    inPier ? (pierSafety < 1 ? `The ${tied ? bones : `${bones} in its core`} ${bend} under the load and the bending together.` : tied ? 'Tendons press its stones together, so the stone itself carries the church.' : `The core carries the church. The ${d.pierStone === 'oak' ? 'oak' : 'stone'} round it carries nothing but its own weight.`) : bows <= pierSafety && pierSafety < 1 ? 'It is so tall for its thickness that it bows under the load and folds.' : pierSafety < 1 ? (!flyers.length && wallSafety < 1 ? 'Nothing answers the outward push of the vault, so it tips the wall and the pier beneath it.' : pierCrush < pierStable ? 'The load is more than the pier can bear, and it crushes.' : 'The load falls outside the pier, so it overturns.') : 'The load comes down inside the pier, well under crushing.',
    inPier ? `${when} ${tied ? 'its pressed stone' : 'its core'} is worked to ${used(pierSafety)} of what it can bear.` : bows <= pierSafety ? `It is so slender that it is ${used(pierSafety)} of the way to bowing out of line.` : pierCrush < pierStable ? `Its stone is loaded to ${used(pierSafety)} of what it can bear. A crack or a poor block would crush it.` : `${when} the load comes down ${used(pierSafety)} of the way from the middle of the pier to its edge. At the edge it goes over.`,
    inPier ? `Make the pier ${narrow ? 'wider at the top, or thicker' : 'thicker'}, or ${tied ? 'press its stones harder' : 'put more steel in its core'}.` : !flyers.length && wallSafety < 1 ? 'Add flying buttresses.' : narrow ? 'Make the pier wider at the top, or thicker all the way.' : 'Make the pier thicker.')

  const soil = SOILS[d.soil], pierLoad = pier[2].n
  const footing = (load: number, across: number, along: number, off: number) => load / (Math.max(0.2, across * d.footingSpread - 2 * off) * Math.min(g.L, along * d.footingSpread)) / 1000
  const butBase = but[but.length - 1], bs = stages[0]
  const press = Math.max(
    footing(pierLoad, side * 1.6, side * 1.6, Math.abs(pier[2].x - g.a)),
    footing(butBase.n, bs.x1 - bs.x0, g.bw, Math.abs(butBase.x - (bs.x0 + bs.x1) / 2)))
  const piles = d.foundation !== 'footings' ? onPiles(d, g, [[pierLoad, pier[2].x], [butBase.n, butBase.x]]) : null
  if (piles) add('ground', 'Ground', piles.safety,
    piles.safety < 1 ? `The piles press harder than ${soil.name.toLowerCase()} can grip them, and they sink.` : `${piles.count} piles under each side of a bay carry it down into the ${soil.name.toLowerCase()}.`,
    `The piles are loaded to ${used(piles.safety)} of what they can bear in ${soil.name.toLowerCase()}, so some sinking is likely.`, 'Make the church lighter, or build on firmer ground.')
  else add('ground', 'Ground', soil.bearing / press,
    soil.bearing < press ? `${soil.name} cannot carry this. The foundations sink unevenly and the building tears.` : `${soil.name} carries the foundations.`,
    `The foundations press on it with ${used(soil.bearing / press)} of what ${soil.name.toLowerCase()} can carry, so some sinking is likely.`,
    'Spread the footings wider, or build on firmer ground.')

  // 6. Waved walls of the aisles, which lean wherever the wave at the top is not the wave at the foot.
  const wave = waveOf(d, g)
  if (wave) {
    const { safety: s, by, lean } = standing(d, g, wave, aisleRoof / 2 / g.L), cm = Math.round(lean * 100)
    add('aisle', 'Waved walls', s,
      s < 1 ? (by === 'tendons' ? 'The crests lean so far that the tendons in them give way.' : by === 'crush' ? 'The crests lean, and the stone at their foot crushes.' : `The crests lean ${cm} cm, and their weight falls outside their foot.`) : lean < 0.005 ? 'They stand plumb, and the wave stiffens them.' : by === 'tendons' ? 'Tendons run up the straight lines of the wall and hold its crests.' : `The crests lean ${cm} cm, and their weight stays within their foot.`,
      by === 'lean' ? `The crests lean ${cm} cm. Their weight has come ${used(s)} of the way to the edge of their foot, and at the edge they tip.` : `The crests lean ${cm} cm, and ${by === 'tendons' ? 'their pressed stone' : 'the stone at their foot'} is worked to ${used(s)} of what it can bear.`,
      by === 'tendons' ? 'Bring the curves of foot and top nearer each other, or press the stones harder.' : 'Bring the curves of foot and top nearer each other, or take away the bow.')
  }

  // Lines for the drawing.
  const find = (p: PartId) => checks.find(c => c.part === p)?.status ?? 'fails'
  lines.push({ part: 'vault', status: find('vault'), points: strip.x.map((px, i) => [px, crownFit(strip, X[0]).y0 - strip.M[i] / X[0]] as [number, number]) })
  acting.forEach((f, i) => {
    const push = F[i] ?? f.weight, fit = strutFit(f.s, push)
    lines.push({ part: 'flyer', status: find('flyer'), points: f.s.x.map((px, j) => [g.flyX0 + px, fit.y0 + fit.q * px - f.s.M[j] / push]) })
  })
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  lines.push({ part: 'buttress', status: find('buttress'), points: but.map(r => [clamp(r.x, g.a, g.outer + g.bd * 1.6), r.j.y]) })
  lines.push({ part: 'pier', status: statusOf(Math.min(wallSafety, pierSafety)), points: [...nave, ...pier].map(r => [clamp(r.x, g.a - 4, g.a + 5), r.j.y]) })

  // Outlines of what stands inside, for the section.
  const slab = (kind: Analysis['within'][number]['kind'], x0: number, x1: number, y0: number, y1: number) => within.push({ kind, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] })
  const heart = (c: Core, x: number, y0: number, y1: number) => { const steel = c.mat.kind === 'steel', w = c.cut.d / 2, t = c.cut.wall; if (steel) { slab('steel', x - w, x - w + t, y0, y1); slab('steel', x + w - t, x + w, y0, y1) } else if (c.cut.squeeze) for (const s of [-0.55, 0.55]) slab('steel', x + s * w - 0.04, x + s * w + 0.04, y0, y1); else slab('concrete', x - w, x + w, y0, y1) }
  if (inPier) { if (plain) heart(inPier, g.a, 0, g.capital); else for (let i = 0; i < 12; i++) heart(pierCore(d, clearAt(shape, (i + 0.5) / 12))!, g.a, (g.capital * i) / 12, (g.capital * (i + 1)) / 12) }
  if (inWall) heart(inWall, g.a + 0.25, g.capital, g.wallTop)
  stages.forEach((s, i) => { const c = inMass[i]; if (c) heart(c, (s.x0 + s.x1) / 2, s.y0, s.y1) })
  const band = (xs: number[], lo: (i: number) => number, hi: (i: number) => number) => within.push({ kind: 'concrete', points: [...xs.map((v, i) => [v, lo(i)] as [number, number]), ...xs.map((v, i) => [v, hi(i)] as [number, number]).reverse()] })
  const cable = (xs: number[], mid: (i: number) => number) => within.push({ kind: 'steel', points: [...xs.map((v, i) => [v, mid(i) - 0.04] as [number, number]), ...xs.map((v, i) => [v, mid(i) + 0.04] as [number, number]).reverse()] })
  if (vaultTied) cable(strip.x, i => (strip.lo[i] + strip.hi[i]) / 2)
  else if (barredVault) band(strip.x, i => strip.lo[i] + m(d.facing), i => strip.hi[i])
  if (d.flyerCore === 'tendons') for (const f of flyers) cable(f.s.x.map(v => g.flyX0 + v), i => (f.s.lo[i] + f.s.hi[i]) / 2)
  else if (d.flyerCore !== 'solid') for (const f of flyers) band(f.s.x.map(v => g.flyX0 + v), i => f.s.lo[i] + m(d.facing), i => f.s.hi[i] - m(d.facing))
  if (tie) slab(d.roofFrame === 'steel' ? 'steel' : 'timber', 0, g.a + g.tw / 2, g.wallTop + 0.05, g.wallTop + (d.roofFrame === 'steel' ? 0.2 : 0.6))
  if (piles) { slab('concrete', g.a - g.D, g.outer + g.bd, -1.7, -0.2); for (const v of piles.xs) slab('pile', v - PILE.d / 2, v + PILE.d / 2, -PILE.long, -1.7) }

  const vaultCrush = barredVault ? Infinity : vaultMat.strength / vaultStress
  if (vaultCrush < vaultSafety) { const c = checks[0]; c.safety = vaultCrush; c.status = statusOf(vaultCrush); if (vaultCrush < 1) c.why = 'The thrust crushes the ribs.'; else if (vaultCrush < 1.5) c.why = `The ribs are loaded to ${used(vaultCrush)} of what they can bear.` }
  const worst = checks.reduce((p, c) => (c.safety < p.safety ? c : p))
  const butMass = stages.reduce((s, t, i) => s + (inMass[i] ? massWeight[i] / G : (t.x1 - t.x0) * g.bw * (t.y1 - t.y0) * butMat.density), 0) / 1000
  const flyMass = flyers.reduce((s, f) => s + f.weight, 0) / G / 1000
  return {
    checks, lines, within, worst, safety: worst.safety, status: worst.status,
    figures: {
      vaultThrust: thrust / 1000, pierStress: Math.max(...pier.map(r => r.n / area(r.j.y))) / 1e6, pierLoad: pierLoad / 1000, buttressMass: butMass,
      lean, bayMass: 2 * (pierLoad / G / 1000 + butMass + flyMass + (aisleW + aisleRoof) / 2 / G / 1000), windPerBay: windTotal / G / 1000,
    },
  }
}

/** A margin of 1.25 means that four fifths of the strength is spoken for. */
export const used = (safety: number) => `${Math.round(100 / Math.max(1, safety))}%`

const low = (r: { geometric: number }[]) => Math.min(...r.map(v => v.geometric))

function slices(y0: number, y1: number, total: number, x: number): Load[] {
  const n = 6, out: Load[] = []
  for (let i = 0; i < n; i++) out.push({ x, y: y0 + ((y1 - y0) * (i + 0.5)) / n, fx: 0, fy: total / n })
  return out
}

type G = ReturnType<typeof derive>

/** Underside of a flyer: an arc that springs from the buttress and arrives level at the wall. */
export function flyerSoffit(g: G, t: { y: number; depth: number }) {
  const s = g.flyX1 - g.flyX0
  const drop = g.slope * s + Math.min(2.2, s * 0.22)
  const h = Math.min(drop, s * 0.98)
  const R = (s * s + h * h) / (2 * h)
  return (x: number) => {
    const arc = t.y - (R - Math.sqrt(Math.max(0, R * R - x * x))) - (drop - h) * (x / s)
    return Math.min(arc, t.y + t.depth - g.slope * x - t.depth * 0.82)
  }
}

export function buttressStages(g: G) {
  const x0 = g.outer, H = g.buttressTop
  return [
    { y0: 0, y1: H * 0.42, x0, x1: x0 + g.bd },
    { y0: H * 0.42, y1: H * 0.74, x0, x1: x0 + g.bd * 0.86 },
    { y0: H * 0.74, y1: H, x0, x1: x0 + g.bd * 0.7 },
  ]
}
