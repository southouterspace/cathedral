import { archY, derive, m, vaultY, type BayDesign } from '../model/params'
import { MATERIALS, SOILS } from './materials'
import { crownFit, geometricSafety, loadMoments, strutFit, thrustRange, type ArchStrip } from './thrust'

const G = 9.81
export const LEAD_ROOF = 1600 // N per m² of roof slope: oak, boards and lead
export const AIR = 1.25
/** Gust squared times the pressure and suction coefficients; gives about Mark's 100 t per bay at Chartres. */
const GUST_SHAPE = 2.9
const LEE_SHARE = 0.45

export type PartId = 'vault' | 'flyer' | 'buttress' | 'pier' | 'wall' | 'ground' | 'crossing' | 'tower' | 'spire' | 'fleche'
export type Status = 'stands' | 'risk' | 'fails'
export interface Check { part: PartId; label: string; safety: number; status: Status; why: string; fix: string }
export interface Line { part: PartId; points: [number, number][]; status: Status }
export interface Analysis {
  checks: Check[]
  lines: Line[]
  safety: number
  status: Status
  worst: Check
  figures: { vaultThrust: number; pierStress: number; pierLoad: number; buttressMass: number; bayMass: number; windPerBay: number }
}

export const statusOf = (s: number): Status => (s < 1 ? 'fails' : s < 1.5 ? 'risk' : 'stands')

interface Load { x: number; y: number; fx: number; fy: number } // fy downward positive
interface Joint { y: number; x0: number; x1: number; width: number }

interface Sum { n: number; h: number; mom: number }
const gather = (j: Joint, loads: Load[], from: Sum): Sum => {
  let { n, h, mom } = from
  for (const l of loads) if (l.y >= j.y - 1e-6) { n += l.fy; h += l.fx; mom += l.fy * l.x + l.fx * (l.y - j.y) }
  return { n, h, mom }
}
const NONE: Sum = { n: 0, h: 0, mom: 0 }

/**
 * Where the resultant of everything above a joint crosses it, for each joint from the top down. The dead weight never
 * changes while the thrusts are being sought, so it is summed once.
 */
function resultants(joints: Joint[], fixed: Load[]) {
  const dead = joints.map(j => gather(j, fixed, NONE))
  return (live: Load[]) => joints.map((j, i) => {
    const { n, h, mom } = gather(j, live, dead[i])
    const x = n > 0 ? mom / n : Infinity
    const c = (j.x0 + j.x1) / 2, half = (j.x1 - j.x0) / 2
    const e = Math.abs(x - c)
    const geometric = half / Math.max(e, half * 0.05)
    const grip = 2 * Math.max(0, half - e)
    return { j, n, h, x, geometric, stress: grip > 0 ? n / (grip * j.width) : Infinity }
  })
}

export function analyse(d: BayDesign): Analysis {
  const g = derive(d)
  const vaultMat = MATERIALS[d.vaultStone], pierMat = MATERIALS[d.pierStone], butMat = MATERIALS[d.buttressStone]
  const wallMat = d.pierStone === 'oak' ? MATERIALS.limestone : pierMat
  const checks: Check[] = [], lines: Line[] = []
  const add = (part: PartId, label: string, safety: number, why: string, close: string, fix: string) => {
    const s = Number.isFinite(safety) ? Math.max(0, safety) : 0, status = statusOf(s)
    checks.push({ part, label, safety: s, status, why: status === 'risk' ? close : why, fix })
  }

  // 1. High vault. Severy loads gather on the diagonal ribs, whose profile carries the thrust.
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
    x.push(px); w.push((area * g.web + ribLength * g.rib * g.rib * 0.75) * vaultMat.density * G)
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
  const vaultSafety = geometricSafety(strip, crownFit, halfWeight)
  const range = thrustRange(strip, crownFit, halfWeight)
  const thrust = range ? range[0] * 1.02 : (halfWeight * g.va) / (2.2 * g.vaultRise)
  add('vault', 'High vault', vaultSafety,
    vaultSafety < 1 ? 'No path of force fits inside the ribs and webs, so hinges open and the vault folds.' : 'The path of force stays inside the ribs and webs.',
    `The path of force only just fits. It needs ${used(vaultSafety)} of the depth of the ribs and webs, so a small shift of the walls could open hinges.`,
    'Give the vault more rise, or deeper ribs.')
  const vaultStress = thrust / (depth * g.L * 0.35) / 1e6

  // 2. Flyers. Each can push back with anything between its idle thrust and its crushing limit.
  const span = g.flyX1 - g.flyX0
  const flyers = g.tiers.map(t => {
    const fx: number[] = [], lo: number[] = [], hi: number[] = [], load: number[] = [], nf = 24
    const top = (px: number) => t.y + t.depth - g.slope * px
    const soffit = flyerSoffit(g, t)
    for (let i = 0; i <= nf; i++) {
      const px = (span * i) / nf
      fx.push(px); lo.push(soffit(px)); hi.push(top(px))
      load.push(Math.max(0.05, top(px) - soffit(px)) * g.fw * (span / nf) * (i === 0 || i === nf ? 0.5 : 1) * butMat.density * G)
    }
    const lm = loadMoments(fx, load), s: ArchStrip = { x: fx, lo, hi, M: lm.M }
    const weight = lm.V[nf]
    const r = thrustRange(s, strutFit, weight)
    const minDepth = Math.min(...hi.map((h, i) => h - lo[i])) * Math.cos(Math.atan(g.slope))
    const crush = (minDepth * g.fw * butMat.strength * 1e6) / 2
    return { s, weight, range: r ? ([r[0], Math.max(r[0], Math.min(r[1], crush))] as [number, number]) : null, safety: geometricSafety(s, strutFit, weight), crush }
  })

  // 3. Wind on the lee side, where suction adds to the vault's push.
  const q = 0.5 * AIR * (d.wind / 3.6) ** 2 * GUST_SHAPE
  const windTotal = q * g.L * (g.wallTop + g.roofRise)
  const windRoof = q * LEE_SHARE * g.L * g.roofRise
  const windWall = q * LEE_SHARE * g.L * (g.wallTop - g.triTop)

  // 4. Weights on the nave pier.
  const den = wallMat.density * G
  const windowArea = 2 * g.arcHalf * d.windowWidth * (g.H - g.triTop) * 0.78
  const roof = (LEAD_ROOF * g.L * Math.hypot(g.N / 2, g.roofRise))
  const clere = Math.max(0.15, g.L * (g.wallTop - g.triTop) - windowArea) * g.tw * den
  const tri = g.L * (g.triTop - g.arcadeTop) * g.tw * 0.62 * den
  const spandrel = Math.max(1, g.L * (g.arcadeTop - g.capital) - g.arcHalf * 2 * g.arcadeRise * 0.72) * g.tw * den
  const area = (Math.PI / 4) * g.D * g.D + d.pierShafts * (Math.PI / 8) * m(d.shaftDiameter) ** 2
  const pierWeight = area * g.capital * pierMat.density * G

  // Aisle vault: small, pushes the buttress out and the pier in.
  const aisleW = g.A * g.L * 1.35 * (g.web * 0.8) * vaultMat.density * G * 1.25
  const aisleThrust = (aisleW / 2) * (g.aisleHalf / 2) / (g.aisleRise * 0.75)
  const aisleY = g.arcadeTop - g.aisleRise * 0.6
  const aisleRoof = LEAD_ROOF * g.A * g.L * 1.15

  const inner = g.a - g.tw / 2
  // X[0] is the push of the vault, X[1..] the push of each flyer, and the last the strut of the roof's tie beams.
  const naveDead = (wind: number): Load[] => [
    { x: g.a, y: g.wallTop, fx: (wind * windRoof) / 2, fy: roof },
    { x: g.a, y: (g.wallTop + g.triTop) / 2, fx: (wind * windWall) / 2, fy: 0 },
    ...slices(g.triTop, g.wallTop, clere, g.a),
    ...slices(g.arcadeTop, g.triTop, tri, g.a),
    ...slices(g.capital, g.arcadeTop, spandrel, g.a),
    { x: g.a, y: g.capital * 0.5, fx: 0, fy: pierWeight },
    { x: g.a, y: aisleY, fx: -aisleThrust, fy: (aisleW + aisleRoof) / 2 },
  ]
  const naveLoads = (X: number[]): Load[] => {
    const c = crownFit(strip, X[0])
    return [
      { x: g.a, y: g.wallTop, fx: X[X.length - 1], fy: 0 },
      { x: inner + 0.35, y: Math.min(c.y0 - strip.M[last] / X[0], g.wallTop - 0.5), fx: X[0], fy: halfWeight },
      ...flyers.map((f, i) => {
        const push = X[i + 1], fit = strutFit(f.s, push)
        return { x: g.flyX0, y: Math.min(g.wallTop, fit.y0), fx: -push, fy: fit.q * push }
      }),
    ]
  }
  const resp = 0.45 // wall shafts add depth to the upper pier
  const wallJoints: Joint[] = []
  for (let i = 0; i < 14; i++) {
    const yy = g.wallTop - 0.8 - ((g.wallTop - 0.8 - g.arcadeTop) * i) / 13
    wallJoints.push({ y: yy, x0: inner - resp, x1: g.a + g.tw / 2 + 0.5, width: Math.max(1.4, g.L * (1 - d.windowWidth) * 0.8) })
  }
  const side = Math.sqrt(area)
  const pierJoints: Joint[] = [g.capital - 0.01, g.capital * 0.5, 0].map(yy => ({ y: yy, x0: g.a - side / 2, x1: g.a + side / 2, width: side }))

  // Buttress: stepped, heavier towards the ground.
  const stages = buttressStages(g)
  const butDead: Load[] = [
    ...stages.flatMap(s => slices(s.y0, s.y1, (s.x1 - s.x0) * g.bw * (s.y1 - s.y0) * butMat.density * G, (s.x0 + s.x1) / 2)),
    { x: stages[stages.length - 1].x1 - 0.9, y: g.buttressTop, fx: 0, fy: ((g.pinnacle * Math.min(g.bw, 1.8) ** 2) / 2.2) * butMat.density * G },
    { x: g.outer + 0.4, y: aisleY, fx: aisleThrust, fy: (aisleW + aisleRoof) / 2 },
  ]
  const butLoads = (X: number[]): Load[] => [
    ...flyers.map(({ s, weight }, i) => {
      const f = X[i + 1], fit = strutFit(s, f), e = s.x.length - 1
      return { x: g.outer + 0.5, y: fit.y0 + fit.q * s.x[e] - s.M[e] / f, fx: f, fy: weight - fit.q * f }
    }),
  ]
  const butJoints: Joint[] = []
  for (let i = 0; i < 18; i++) {
    const yy = g.buttressTop - 1 - ((g.buttressTop - 1) * i) / 17
    const s = stages.find(t => yy >= t.y0 && yy <= t.y1) ?? stages[0]
    butJoints.push({ y: yy, x0: s.x0, x1: s.x1, width: g.bw })
  }

  // 5. Safe theorem again: vault and flyers may settle on any admissible push, so look for the kindest set,
  // once in still air and once in the storm, and keep the worse of the two.
  const ranges: [number, number][] = [
    range ? [thrust, Math.max(thrust, Math.min(range[1], thrust * 6))] : [thrust, thrust],
    ...flyers.map(f => f.range ?? ([f.weight, f.weight] as [number, number])),
    [1e3, 3e5],
  ]
  const butAt = resultants(butJoints, butDead)
  const settle = (wind: number) => {
    const dead = naveDead(wind), naveAt = resultants(wallJoints, dead), pierAt = resultants(pierJoints, dead)
    const run = (X: number[]) => {
      const nl = naveLoads(X)
      const nave = naveAt(nl), pier = pierAt(nl), but = butAt(butLoads(X))
      return { X, nave, pier, but, score: Math.min(low(nave), low(pier), low(but)) }
    }
    const at = (u: number[]) => run(u.map((t, i) => ranges[i][0] * (ranges[i][1] / ranges[i][0]) ** Math.min(1, Math.max(0, t))))
    let u = ranges.map(() => 0.02), best = at(u)
    const starts = [0.02, 0.3, 0.6]
    for (const s of ranges.reduce<number[][]>((acc, _, i) => acc.flatMap(a => (i > 2 ? starts.slice(0, 2) : starts).map(t => [...a, t])), [[]])) {
      const r = at(s); if (r.score > best.score) { best = r; u = s }
    }
    // Seeded random descent: the score has creases that trap a coordinate search.
    let seed = 7, step = 0.2
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1 }
    for (let i = 0; i < 420; i++) {
      const t = u.map(v => Math.min(1, Math.max(0, v + rnd() * step))), r = at(t)
      if (r.score > best.score) { best = r; u = t; step = Math.min(0.4, step * 1.5) } else step = Math.max(0.004, step * 0.965)
    }
    return best
  }
  const calm = settle(0), storm = settle(1)
  const { X, nave, pier, but } = calm.score < storm.score ? calm : storm
  const F = X.slice(1, -1)
  const crushOf = (r: { stress: number }[], strength: number) => strength / (Math.max(...r.map(v => v.stress)) / 1e6)

  const wallCrush = crushOf(nave, wallMat.strength), wallSafety = Math.min(low(nave), wallCrush), when = storm.score <= calm.score ? 'In the storm' : 'Even in still air'
  add('wall', 'Upper wall', wallSafety,
    wallSafety < 1 ? (flyers.length ? 'The vault and the wind push the upper wall over before the flyers can hold it.' : 'Nothing props the wall against the push of the vault.') : 'The flyers hold the wall upright against the vault and the wind.',
    wallCrush < low(nave) ? `The stone of the wall is loaded to ${used(wallSafety)} of what it can bear.` : `${when} the push of the vault bends the load ${used(wallSafety)} of the way to the edge of the wall. At the edge it goes over.`,
    flyers.length ? 'Raise the top flyer, add a tier, or thicken the wall.' : 'Add flying buttresses.')

  if (flyers.length) {
    const worstFlyer = Math.min(...flyers.map((f, i) => Math.min(f.safety, f.range ? (2 * f.crush) / F[i] : 0)))
    add('flyer', 'Flying buttresses', worstFlyer,
      worstFlyer < 1 ? 'The flyer is too thin to hold a line of force across its span, even under its own weight.' : 'Each flyer carries its push from wall to buttress inside its depth.',
      `The line of force only just fits, using ${used(worstFlyer)} of what the flyer can give.`,
      'Deepen the flyers.')
  }

  const butStable = low(but), butCrush = crushOf(but, butMat.strength), butSafety = Math.min(butStable, butCrush)
  add('buttress', 'Buttress', butSafety,
    butSafety < 1 ? (d.buttressStone === 'oak' ? 'Oak weighs a third of stone. It has too little weight to turn the push down into the ground.' : 'The push leaves the outer face, so the buttress tips outward.') : 'Its weight turns the push of the flyers down into the ground.',
    butCrush < butStable ? `Its stone is loaded to ${used(butSafety)} of what it can bear.` : `${when} the push of the flyers comes ${used(butSafety)} of the way out to its edge. At the edge it tips.`,
    d.buttressStone === 'oak' ? 'Build it in stone.' : 'Make it deeper, or load it with a taller pinnacle.')

  const pierCrush = crushOf(pier, pierMat.strength), pierStable = low(pier), pierSafety = Math.min(pierCrush, pierStable)
  add('pier', 'Nave pier', pierSafety,
    pierSafety < 1 ? (!flyers.length && wallSafety < 1 ? 'Nothing answers the outward push of the vault, so it tips the wall and the pier beneath it.' : pierCrush < pierStable ? 'The load is more than the pier can bear, and it crushes.' : 'The load falls outside the pier, so it overturns.') : 'The load comes down inside the pier, well under crushing.',
    pierCrush < pierStable ? `Its stone is loaded to ${used(pierSafety)} of what it can bear. A crack or a poor block would crush it.` : `${when} the load comes down ${used(pierSafety)} of the way from the middle of the pier to its edge. At the edge it goes over.`,
    !flyers.length && wallSafety < 1 ? 'Add flying buttresses.' : 'Make the pier thicker.')

  const soil = SOILS[d.soil], pierLoad = pier[2].n
  const footing = (load: number, across: number, along: number, off: number) => load / (Math.max(0.2, across * d.footingSpread - 2 * off) * Math.min(g.L, along * d.footingSpread)) / 1000
  const butBase = but[but.length - 1], bs = stages[0]
  const press = Math.max(
    footing(pierLoad, side * 1.6, side * 1.6, Math.abs(pier[2].x - g.a)),
    footing(butBase.n, bs.x1 - bs.x0, g.bw, Math.abs(butBase.x - (bs.x0 + bs.x1) / 2)))
  add('ground', 'Ground', soil.bearing / press,
    soil.bearing < press ? `${soil.name} cannot carry this. The foundations sink unevenly and the building tears.` : `${soil.name} carries the foundations.`,
    `The foundations press on it with ${used(soil.bearing / press)} of what ${soil.name.toLowerCase()} can carry, so some sinking is likely.`,
    'Spread the footings wider, or build on firmer ground.')

  // Lines for the drawing.
  const find = (p: PartId) => checks.find(c => c.part === p)?.status ?? 'fails'
  lines.push({ part: 'vault', status: find('vault'), points: strip.x.map((px, i) => [px, crownFit(strip, X[0]).y0 - strip.M[i] / X[0]] as [number, number]) })
  flyers.forEach((f, i) => {
    const push = F[i] ?? f.weight, fit = strutFit(f.s, push)
    lines.push({ part: 'flyer', status: find('flyer'), points: f.s.x.map((px, j) => [g.flyX0 + px, fit.y0 + fit.q * px - f.s.M[j] / push]) })
  })
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  lines.push({ part: 'buttress', status: find('buttress'), points: but.map(r => [clamp(r.x, g.a, g.outer + g.bd * 1.6), r.j.y]) })
  lines.push({ part: 'pier', status: statusOf(Math.min(wallSafety, pierSafety)), points: [...nave, ...pier].map(r => [clamp(r.x, g.a - 4, g.a + 5), r.j.y]) })

  const vaultCrush = vaultMat.strength / vaultStress
  if (vaultCrush < vaultSafety) { const c = checks[0]; c.safety = vaultCrush; c.status = statusOf(vaultCrush); if (vaultCrush < 1) c.why = 'The thrust crushes the ribs.'; else if (vaultCrush < 1.5) c.why = `The ribs are loaded to ${used(vaultCrush)} of what they can bear.` }
  const worst = checks.reduce((p, c) => (c.safety < p.safety ? c : p))
  const butMass = stages.reduce((s, t) => s + (t.x1 - t.x0) * g.bw * (t.y1 - t.y0) * butMat.density, 0) / 1000
  const flyMass = flyers.reduce((s, f) => s + f.weight, 0) / G / 1000
  return {
    checks, lines, worst, safety: worst.safety, status: worst.status,
    figures: {
      vaultThrust: thrust / 1000, pierStress: Math.max(...pier.map(r => r.n / area)) / 1e6, pierLoad: pierLoad / 1000, buttressMass: butMass,
      bayMass: 2 * (pierLoad / G / 1000 + butMass + flyMass + (aisleW + aisleRoof) / 2 / G / 1000), windPerBay: windTotal / G / 1000,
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
