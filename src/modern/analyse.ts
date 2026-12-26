import type { Status } from '../structure/analyse'
import type { ModernDesign } from './design'
import { archLine, hangTree, type Tree } from './form'
import { solver, type Bar, type Force, type V3 } from './frame'
import { GLASS, GROUND, MODERN, type Material } from './materials'
import { box, margin, props, round, type Cut } from './section'
import { tower, towerWidthAt, type TowerResult } from './tower'
import { gust, shaking } from './wind'

export type ModernPart = 'column' | 'branch' | 'vault' | 'arch' | 'glass' | 'tower' | 'crossing' | 'sway' | 'motion' | 'ground'
export interface ModernCheck { part: ModernPart; label: string; safety: number; status: Status; why: string; fix: string }
export interface ModernLine { part: ModernPart; points: [number, number][]; status: Status }
/** The same shape as the Gothic analysis, so the same card and drawing can show it. Loads in kN, weights in tonnes. */
export interface ModernAnalysis {
  checks: ModernCheck[]; lines: ModernLine[]; safety: number; status: Status; worst: ModernCheck
  figures: {
    columnThrust: number; columnStress: number; lean: number; footPush: number
    /** Pull that the vault must carry between branch tips; its bars take it. */ vaultPull: number
    bayMass: number; naveSway: number; towerMass: number; towerSway: number; towerPeriod: number; towerWind: number; piles: number
  }
}
const statusOf = (s: number): Status => (s < 1 ? 'fails' : s < 1.5 ? 'risk' : 'stands')
const used = (s: number) => `${Math.round(100 / Math.max(0.01, s))}%`
const SNOW = 0.6

/** Shares of a section that are steel: bars for concrete, a hollow wall for steel tubes. */
export const BARS = 0.03, VAULT_BARS = 0.012
export const cutOf = (id: ModernDesign['columnMaterial'], d: number, squeeze: number): Cut => {
  const k = MODERN[id].kind
  return round(d, k === 'steel' ? { wall: Math.max(0.012, d / 30) } : k === 'concrete' ? { bar: BARS } : k === 'stone' ? { squeeze } : {})
}
/** The nave column passes the aisle vault on its way up, and the outer part of its crown carries the clerestory. */
export const overhang = (d: ModernDesign) => (d.aisleSpan > 0 ? Math.min(d.aisleSpan * 0.35, d.naveSpan * 0.25) : d.naveSpan * 0.25)
export const vaultLoad = (d: ModernDesign) => d.vaultThickness * 25 * 1.35 + d.roofLoad + SNOW

/** The two trees of half a bay, in the nave's own axes: x across, z along. */
export function trees(d: ModernDesign): { nave: Tree; aisle: Tree | null } {
  const m = MODERN[d.columnMaterial], foot = d.naveSpan / 2, z1 = d.bayLength / 2, hollow = m.kind === 'steel' ? 0.13 : 1
  const forks = Math.max(1, Math.min(3, Math.round(d.forks))), base = { fork: d.fork, forks, branching: d.branching, density: m.density * hollow, pressure: vaultLoad(d) }
  // Stone, tracery and glass of the clerestory, about 4 kPa of wall.
  const wall = Math.max(0, d.height - (d.aisleSpan > 0 ? d.aisleHeight : d.height * 0.5)) * d.bayLength * 4e3
  const nave = hangTree({ ...base, foot, top: d.height, diameter: d.columnDiameter, wall, crown: { x0: 0, x1: foot + overhang(d), z0: -z1, z1 } })
  const aisle = d.aisleSpan > 0 ? hangTree({ ...base, foot: foot + d.aisleSpan, top: d.aisleHeight, diameter: d.aisleDiameter, wall: 0, crown: { x0: foot, x1: foot + 2 * d.aisleSpan, z0: -z1, z1 } }) : null
  return { nave, aisle }
}

interface Group { part: ModernPart; bars: number[]; cut: Cut; length: number; material: Material }
interface Reach { margin: number; N: number; M: number; bar: number; when: string }

export function analyseModern(d: ModernDesign): ModernAnalysis {
  const checks: ModernCheck[] = [], lines: ModernLine[] = [], wind = d.wind / 3.6
  const add = (part: ModernPart, label: string, safety: number, good: string, close: string, bad: string, fix: string) => {
    const s = Number.isFinite(safety) ? Math.max(0, Math.min(20, safety)) : 0, status = statusOf(s)
    checks.push({ part, label, safety: s, status, why: status === 'fails' ? bad : status === 'risk' ? close : good, fix })
  }
  const figures: ModernAnalysis['figures'] = { columnThrust: 0, columnStress: 0, lean: 0, footPush: 0, vaultPull: 0, bayMass: 0, naveSway: 0, towerMass: 0, towerSway: 0, towerPeriod: 0, towerWind: 0, piles: 0 }
  const feet: { load: number; push: number; bend: number; side: number }[] = []
  /** Curved shells between supports: thrust in the curve, and the pressure at which it would snap through. */
  const shell = (width: number, bow: number, pressure: number) => {
    const f = Math.max(0.02, bow) * width, R = (width * width / 4 + f * f) / (2 * f), c = MODERN.concreteC50, t = d.vaultThickness
    const crush = c.comp * 1e6 / ((pressure * R) / (2 * t))
    // Zoelly's sphere, 1.18 E t²/R², cut to a sixth for the flaws of real shells, with concrete's lasting stiffness.
    const snap = (1.18 / 6) * c.E * 1e9 * c.lasting * (t / R) ** 2 / pressure / 1.0
    return { crush, snap, safety: Math.min(crush, snap) }
  }

  const nodes: V3[] = [], bars: Bar[] = [], held = new Set<number>(), kg: number[] = [], groups: Group[] = []
  const node = (p: V3, mass = 0) => { kg.push(mass); return nodes.push(p) - 1 }
  const link = (a: number, b: number, cut: Cut, m: Material) => { const p = props(cut); return bars.push({ a, b, E: m.E * m.lasting * 1e9, A: p.A, I: p.I }) - 1 }
  const vaultMat = MODERN.concreteC50
  let blow: Float64Array

  if (d.structure === 'forest') {
    const { nave, aisle } = trees(d), m = MODERN[d.columnMaterial], rows: Record<string, number[]> = {}
    const plant = (t: Tree, side: number, name: string) => {
      const ids = t.knots.map(k => node([side * k.x, k.y, k.z], k.load / 9.81)), pieces: { bars: number[]; diameter: number; length: number; level: number }[] = []
      for (let f = 0; f < 6; f++) held.add(ids[0] * 6 + f)
      t.knots.forEach((k, i) => {
        if (k.parent < 0) return
        const p = t.knots[k.parent], cut = cutOf(d.columnMaterial, k.diameter, d.prestress), parts = k.level === 1 ? 3 : k.level === 2 ? 2 : 1, len = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z), w = (props(cut).A * m.density * len) / parts, own: number[] = []
        let below = ids[k.parent]
        for (let j = 1; j <= parts; j++) {
          const s = j / parts, up = j === parts ? ids[i] : node([side * (p.x + (k.x - p.x) * s), p.y + (k.y - p.y) * s, p.z + (k.z - p.z) * s])
          own.push(link(below, up, cut, m)); kg[below] += w / 2; kg[up] += w / 2; below = up
        }
        pieces.push({ bars: own, diameter: k.diameter, length: len, level: k.level })
      })
      const top = Math.max(...t.knots.map(k => k.level)), tips = t.knots.map((k, i) => ({ k, id: ids[i] })).filter(v => v.k.level === top)
      rows[name] = tips.map(v => v.id)
      for (const p of pieces) groups.push({ part: p.level === 1 ? 'column' : 'branch', bars: p.bars, cut: cutOf(d.columnMaterial, p.diameter, d.prestress), length: p.length, material: m })
      return { ids, tips }
    }
    // The vault as a grid of strips from tip to tip, running on into the bays on either side.
    const vault = (tips: { id: number }[], close?: { id: number }[]) => {
      const all = [...tips, ...(close ?? [])].map(t => t.id), key = (v: number) => Math.round(v * 1e4)
      const xs = [...new Set(all.map(i => key(nodes[i][0])))].sort((a, b) => a - b), zs = [...new Set(all.map(i => key(nodes[i][2])))].sort((a, b) => a - b)
      const at = new Map(all.map(i => [`${key(nodes[i][0])},${key(nodes[i][2])}`, i]))
      const strip = (a: number, b: number, wide: number) => { const c = box(d.vaultThickness, wide, { bar: VAULT_BARS }), g = link(a, b, c, vaultMat); groups.push({ part: 'vault', bars: [g], cut: c, length: 0, material: vaultMat }) }
      for (const z of zs) xs.forEach((x, i) => { if (i) strip(at.get(`${xs[i - 1]},${z}`)!, at.get(`${x},${z}`)!, d.bayLength / zs.length) })
      xs.forEach((x, i) => {
        const wide = Math.max(0.3, ((xs[Math.min(xs.length - 1, i + 1)] - xs[Math.max(0, i - 1)]) / 1e4) / 2)
        zs.forEach((z, j) => { if (j) strip(at.get(`${x},${zs[j - 1]}`)!, at.get(`${x},${z}`)!, wide) })
        for (const [z, edge] of [[zs[0], -1], [zs[zs.length - 1], 1]]) {
          const from = at.get(`${x},${z}`)!, e = node([nodes[from][0], nodes[from][1], (edge * d.bayLength) / 2])
          held.add(e * 6 + 2); held.add(e * 6 + 3); held.add(e * 6 + 4); strip(from, e, wide)
        }
      })
    }
    const L = plant(nave, -1, 'naveL'), R = plant(nave, 1, 'naveR')
    vault(L.tips, R.tips)
    const outer: number[] = [], windowTips = [...R.tips, ...L.tips].filter(t => Math.abs(Math.abs(nodes[t.id][0]) - Math.max(...nave.knots.map(k => k.x))) < 1e-6).map(t => t.id)
    let sideTips: number[] = []
    if (aisle) for (const [side, main] of [[1, R], [-1, L]] as const) {
      const t = plant(aisle, side, `aisle${side}`)
      vault(t.tips)
      const far = Math.max(...aisle.knots.map(k => k.x)), inner = Math.min(...t.tips.map(v => v.k.x))
      sideTips = [...sideTips, ...t.tips.filter(v => Math.abs(v.k.x - far) < 1e-6).map(v => v.id)]
      // Gaudí's hidden flying buttress: the aisle vault leans against the nave column's outer branches.
      const near = t.tips.filter(v => Math.abs(v.k.x - inner) < 1e-6), hold = nave.knots.map((k, i) => ({ k, i })).filter(v => v.k.level >= 1 && v.k.level <= Math.max(1, d.forks) && v.k.x >= nave.knots[1].x - 1e-6).sort((p, q) => Math.abs(p.k.y - d.aisleHeight) - Math.abs(q.k.y - d.aisleHeight))
      for (const v of near) {
        const target = hold.filter(h => Math.abs(h.k.y - hold[0].k.y) < 1e-6).sort((p, q) => Math.abs(p.k.z - v.k.z) - Math.abs(q.k.z - v.k.z))[0], c = box(d.vaultThickness, d.bayLength / 4, { bar: VAULT_BARS })
        groups.push({ part: 'vault', bars: [link(v.id, main.ids[target.i], c, vaultMat)], cut: c, length: 0, material: vaultMat })
      }
    }
    outer.push(...windowTips)
    blow = new Float64Array(nodes.length * 6)
    const face = (ids: number[], from: number, to: number) => {
      if (!ids.length) return
      // A gust does not reach both sides at once: 0.85 (EN 1991-1-4, 7.2.2).
      const load = 0.85 * gust(wind, to) * (to - from) * d.bayLength
      for (const [side, c] of [[-1, 0.8], [1, 0.5]]) { const mine = ids.filter(i => nodes[i][0] * side > 0); for (const i of mine) blow[i * 6] += (load * c) / mine.length }
    }
    const roof = d.naveSpan * 0.3
    if (aisle) { face(windowTips, (d.height + d.aisleHeight) / 2, d.height + roof); face(sideTips, d.aisleHeight / 2, (d.height + d.aisleHeight) / 2) } else face(windowTips, d.height / 2, d.height + roof)
    figures.lean = (Math.atan2(nave.knots[0].x - nave.knots[1].x, nave.knots[1].y) * 180) / Math.PI
    figures.footPush = nave.foot / 1000
    lines.push(...[nave, aisle].flatMap(t => (t ? [1, -1].flatMap(s => t.knots.filter(k => k.parent >= 0).map(k => ({ part: (k.level === 1 ? 'column' : 'branch') as ModernPart, status: 'stands' as Status, points: [[s * t.knots[k.parent].x, t.knots[k.parent].y], [s * k.x, k.y]] as [number, number][] }))) : [])))
  } else {
    const m = MODERN[d.archMaterial], cut = (s: number) => archCut(d, s), line = hallLine(d), rise = line[line.length / 2 | 0][1], ids = line.map(([x, y]) => node([x, y, 0]))
    for (const i of [0, ids.length - 1]) for (let f = 0; f < 6; f++) held.add(ids[i] * 6 + f)
    // Shells between the arches hold them upright, so they can only bend in their own plane.
    for (const i of ids) { held.add(i * 6 + 2); held.add(i * 6 + 3); held.add(i * 6 + 4) }
    for (let i = 1; i < ids.length; i++) {
      const s = (line[i][1] + line[i - 1][1]) / 2 / rise, c = cut(s), len = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), w = props(c).A * m.density * len + hallPressure(d) * 1e3 / 9.81 * d.bayLength * len
      kg[ids[i]] += w / 2; kg[ids[i - 1]] += w / 2
      groups.push({ part: 'arch', bars: [link(ids[i - 1], ids[i], c, m)], cut: c, length: line.length > 2 ? len : 0, material: m })
    }
    blow = new Float64Array(nodes.length * 6)
    for (let i = 1; i < ids.length; i++) {
      // Wind presses on the near side and draws on the far side and the crown (EN 1991-1-4, 7.2.8, rounded).
      const [x0, y0] = line[i - 1], [x1, y1] = line[i], mid = (y0 + y1) / 2, steep = Math.abs(y1 - y0) / Math.hypot(x1 - x0, y1 - y0), near = x0 + x1 < 0
      const c = near ? 0.8 * steep - 0.9 * (1 - steep) : -0.5 - 0.4 * (1 - steep), q = gust(wind, mid) * d.bayLength * c * 0.9
      const fx = q * (y1 - y0), fy = -q * (x1 - x0)
      for (const n of [ids[i - 1], ids[i]]) { blow[n * 6] += fx / 2; blow[n * 6 + 1] += fy / 2 }
    }
    lines.push({ part: 'arch', status: 'stands', points: line })
  }

  const s = solver({ nodes, bars, held }), dead = new Float64Array(nodes.length * 6), shake = new Float64Array(nodes.length * 6)
  const bayHz = s.frequency(Float64Array.from(kg)) / Math.sqrt(MODERN[d.structure === 'forest' ? d.columnMaterial : d.archMaterial].lasting), a = shaking(d.quake, bayHz, d.isolated) / 1.5
  kg.forEach((w, i) => { dead[i * 6 + 1] = -w * 9.81; shake[i * 6] = w * a })
  const D = s.load(dead), W = s.load(blow), Q = s.load(shake), critical = s.buckling(D.bars)
  figures.bayMass = kg.reduce((x, y) => x + y, 0) / 1000
  const worst = (part: ModernPart) => {
    let low: Reach = { margin: 20, N: 0, M: 0, bar: 0, when: 'at rest' }
    for (const g of groups) if (g.part === part) for (const b of g.bars) for (const [L, when, signs] of [[null, 'at rest', [0]], [W, 'in the storm', [1]], [Q, 'in the earthquake', [1, -1]]] as [typeof W | null, string, number[]][]) for (const sign of signs) {
      const v = D.bars[b], w = L?.bars[b] ?? ({ N: 0, Ma: 0, Mb: 0, V: 0 } as Force), N = v.N + sign * w.N, M = Math.max(v.Ma + w.Ma, v.Mb + w.Mb)
      const k = margin(g.cut, g.material, N, M, part === 'vault' ? Infinity : critical, g.length)
      if (k < low.margin) low = { margin: k, N, M, bar: b, when }
    }
    return low
  }
  const by = (id: number) => Math.hypot(W.u[id * 6], W.u[id * 6 + 2]), swayAt = nodes.map((p, i) => ({ y: p[1], u: by(i) })).filter(v => v.y > d.height * 0.5), naveSway = Math.max(...swayAt.map(v => v.u)) * 0.7
  figures.naveSway = naveSway * 1000
  const footOf = (b: number) => D.bars[b]
  bars.forEach((b, i) => {
    if (nodes[b.a][1] > 1e-6 && nodes[b.b][1] > 1e-6) return
    const lean = Math.abs(nodes[b.a][0] - nodes[b.b][0]) / (Math.hypot(nodes[b.a][0] - nodes[b.b][0], nodes[b.a][1] - nodes[b.b][1]) || 1)
    const N = footOf(i).N + Math.max(0, Math.abs(W.bars[i].N)), M = Math.max(footOf(i).Ma + W.bars[i].Ma, footOf(i).Mb + W.bars[i].Mb)
    feet.push({ load: N * Math.sqrt(1 - lean * lean), push: N * lean, bend: Math.min(M, N * 2), side: d.footing })
  })

  const gale = (r: Reach) => (r.when === 'at rest' ? 'Even in still air' : `${r.when[0].toUpperCase()}${r.when.slice(1)}`)
  if (d.structure === 'forest') {
    const col = worst('column'), br = worst('branch'), va = worst('vault'), c = props(cutOf(d.columnMaterial, d.columnDiameter, d.prestress)), thrust = Math.max(...groups.filter(g => g.part === 'column').flatMap(g => g.bars.map(b => D.bars[b].N)))
    figures.columnThrust = thrust / 1000; figures.columnStress = thrust / c.A / 1e6
    const slender = critical < 3
    add('column', 'Tree columns', col.margin, 'Each column leans into its load, so the weight runs down the middle of the stem.', `${gale(col)} the columns use ${used(col.margin)} of what they can bear.`,
      slender ? 'The columns are too slender for their height, so they bow and give way before the stone is crushed.' : `${gale(col)} the load and the bending are more than the columns can bear.`, slender ? 'Make the columns thicker, or fork them lower.' : 'Make the columns thicker, or build them of something stronger.')
    add('branch', 'Branches', br.margin, 'Every branch points along the force it carries.', `${gale(br)} the branches use ${used(br.margin)} of what they can bear.`, `${gale(br)} the branches are too thin for their load.`, 'Give the branches a larger share of the stem, or fork the columns higher.')
    const sorted = (v: number[]) => [...new Set(v.map(x => Math.round(x * 1e3) / 1e3))].sort((p, q) => p - q), nx = sorted(trees(d).nave.knots.filter(k => k.level === Math.max(1, Math.min(3, Math.round(d.forks))) + 1).map(k => k.x))
    const cell = Math.max(d.bayLength / 2 ** Math.max(1, Math.round(d.forks)), nx[0] * 2, ...nx.map((x, i) => (i ? x - nx[i - 1] : 0))), sh = shell(cell, d.vaultBow, vaultLoad(d) * 1e3), vs = Math.min(va.margin, sh.safety)
    figures.vaultPull = Math.max(0, ...groups.filter(g => g.part === 'vault').flatMap(g => g.bars.map(b => -D.bars[b].N))) / 1000
    add('vault', 'Hyperboloid vaults', vs, 'The curved shells press from tip to tip, and their steel bars take the pull between branches.', `The vaults use ${used(vs)} of what they can bear.`,
      vs === sh.snap ? 'The shells are too thin for their width and would snap through.' : `${gale(va)} the vault cannot tie the branches together.`, 'Thicken the vaults, curve them more, or let the columns divide once more.')
  } else {
    const ar = worst('arch'), foot = D.bars[0], c = props(archCut(d, 0)), sh = shell(d.bayLength, d.vaultBow, (hallPressure(d) + gust(wind, d.height) / 1000 * 0.9) * 1e3)
    figures.columnThrust = foot.N / 1000; figures.columnStress = foot.N / c.A / 1e6; figures.footPush = Math.abs(foot.N * (nodes[1][0] - nodes[0][0]) / Math.hypot(nodes[1][0] - nodes[0][0], nodes[1][1] - nodes[0][1])) / 1000
    const m = MODERN[d.archMaterial], hung = d.archShape === 'hung'
    add('arch', 'Great arches', ar.margin, hung ? 'The arches follow a hung chain, so their weight runs along them in pure thrust. Their depth is there for the wind.' : 'The arches are deep enough to hold the bending that their shape brings.', `${gale(ar)} the arches use ${used(ar.margin)} of what they can bear.`,
      critical < 1.5 ? 'The arches are too slender and would buckle.' : m.kind === 'stone' && d.prestress < 1 ? `${gale(ar)} the arch bends, and bare stone cannot pull.` : `${gale(ar)} the arches bend more than they can bear.`,
      m.kind === 'stone' ? 'Deepen the arches, or squeeze the stone harder with its tendons.' : hung ? 'Deepen the arches, or set them closer.' : 'Let the arches follow the hung chain, or deepen them.')
    add('vault', 'Shells between the arches', sh.safety, 'Thin curved shells carry the roof from arch to arch.', `The shells use ${used(sh.safety)} of what they can bear.`, sh.snap < sh.crush ? 'The shells are too thin for their width and would snap through.' : 'The shells are crushed.', 'Thicken the shells, curve them more, or set the arches closer.')
  }
  const droop = Math.max(0, ...nodes.map((_, i) => Math.abs(D.u[i * 6 + 1]))), stiff = Math.min((1.5 * d.height / 300) / Math.max(1e-6, naveSway), d.structure === 'hall' ? (1.5 * d.naveSpan / 250) / Math.max(1e-6, droop) : 20)
  add('sway', 'Stiffness', stiff, `The building moves only ${mm(naveSway)} in the storm.`, `It moves ${mm(Math.max(naveSway, d.structure === 'hall' ? droop : 0))}, more than glass and plaster like.`, `It moves ${mm(Math.max(naveSway, d.structure === 'hall' ? droop : 0))}. Glass would crack and vaults would open.`, d.structure === 'hall' ? 'Deepen the arches.' : 'Make the columns thicker.')

  // Laminated glass: two plies that share the wind without help from the film between them.
  const press = gust(wind, d.height) * 1.0, ply = d.glassThickness / 2, glass = GLASS.dependable * 1e6 / ((press * d.paneWidth ** 2 / 8) / ((2 * ply * ply) / 6))
  add('glass', 'Glass', glass, 'The panes are thick enough for the strongest gust.', `The strongest gust uses ${used(glass)} of what the glass can bear.`, 'The strongest gust would break the panes.', 'Use thicker glass, or narrower panes.')

  let tall: TowerResult | null = null
  if (d.structure === 'forest' && d.towerHeight > d.towerFrom + 5) {
    tall = tower(towerAsk(d))
    figures.towerMass = tall.mass / 1000; figures.towerSway = tall.sway * 1000; figures.towerPeriod = 1 / tall.hz; figures.towerWind = tall.windForce / 1000
    const kind = MODERN[d.towerMaterial].kind, at = `about ${Math.round(tall.shaftAt)} m up`
    add('tower', 'Central tower', tall.shaft, kind === 'stone' ? 'Steel tendons squeeze the stone so hard that the wind never pulls it open.' : 'The shaft carries the wind down in bending without strain.', `Its walls use ${used(tall.shaft)} of what they can bear, ${at}.`,
      kind === 'stone' && d.prestress < 1 ? `The wind pulls the stone open ${at}. Bare stone cannot pull.` : `The wind bends the shaft more than its walls can bear, ${at}.`, kind === 'stone' ? 'Squeeze the stone harder, thicken the wall, or widen the foot.' : 'Thicken the wall, or widen the foot.')
    add('crossing', 'Crossing columns', tall.legs, 'The columns beneath the tower share its weight and the push of the wind.', `The columns beneath the tower use ${used(tall.legs)} of what they can bear.`, 'The tower is too heavy for the columns beneath it.', 'Make the crossing columns thicker, add more, or thin the tower’s walls.')
    const motion = Math.min((1.5 * d.towerHeight / 500) / Math.max(1e-6, tall.sway), (1.5 * 0.25) / Math.max(1e-6, tall.shake))
    add('motion', 'Tower’s sway', motion, `The top moves ${mm(tall.sway)} in the storm, and sways once in ${(1 / tall.hz).toFixed(1)} seconds.`, `The top moves ${mm(tall.sway)} in the storm. Anyone up there would feel it.`, tall.shake > 0.375 ? 'In a storm the sway would frighten anyone up there, and tire the structure.' : `The top moves ${mm(tall.sway)} in the storm, which is too much.`, 'Widen the foot, thicken the wall, or hang a damper inside.')
    feet.push({ load: tall.legThrust, push: 0, bend: 0, side: crossingFooting(d) })
    lines.push({ part: 'tower', status: 'stands', points: [[0, d.towerFrom], [0, d.towerHeight]] }, ...[1, -1].map(k => ({ part: 'crossing' as ModernPart, status: 'stands' as Status, points: [[k * d.naveSpan / 2, 0], [k * d.naveSpan / 2, d.towerFrom]] as [number, number][] })))
  }

  const soil = GROUND[d.soil], heavy = feet.map(f => {
    const side = f.side, own = side * side * Math.max(1, side * 0.3) * 24e3 * 0.4, V = f.load + own
    if (d.foundation === 'piles') { const n = pileCount(d, side), one = (Math.PI * d.pileDiameter * d.pileLength * soil.grip + (Math.PI / 4) * d.pileDiameter ** 2 * soil.point) * 1e3 / 1.8; return (n * one) / (V + (n > 1 ? (f.bend * 3) / side * Math.sqrt(n) : f.bend)) }
    const grip = Math.max(0.05, side - (2 * f.bend) / V); return (soil.bearing * 1e3 / 1.4) / (V / (grip * side))
  }), ground = Math.min(...heavy)
  figures.piles = d.foundation === 'piles' ? pileCount(d) : 0
  add('ground', 'Foundations', ground, d.foundation === 'piles' ? `Under each column, ${count(pileCount(d))} grip the ${soil.name.toLowerCase()} deep down.` : `${soil.name} carries the footings.`, `The foundations use ${used(ground)} of what the ground can bear.`, `${soil.name} cannot carry this, and the foundations sink.`, d.foundation === 'piles' ? 'Make the piles longer or wider, or enlarge the footing to hold more of them.' : 'Widen the footings, or go down to deep piles.')

  const find = (p: ModernPart) => checks.find(c => c.part === p)?.status ?? 'stands'
  for (const l of lines) l.status = find(l.part)
  const low = checks.reduce((p, c) => (c.safety < p.safety ? c : p))
  return { checks, lines, worst: low, safety: low.safety, status: low.status, figures }
}

const mm = (v: number) => (v >= 1 ? `${v.toFixed(1)} m` : v >= 0.1 ? `${Math.round(v * 100)} cm` : `${Math.max(1, Math.round(v * 1000))} mm`)
const count = (n: number) => (n === 1 ? 'one pile' : `${n} piles`)
/** Piles stand three diameters apart beneath a square footing. */
export const pileCount = (d: ModernDesign, side = d.footing) => Math.max(1, Math.floor(side / (3 * d.pileDiameter) + 1e-6)) ** 2

/**
 * Where the crossing's columns stand: one at each corner of the crossing, then one more down the nave and one more down
 * the transept from each corner. With all twelve this is the plan of the Sagrada Família.
 */
export function crossingPlan(d: ModernDesign): [number, number][] {
  const f = d.naveSpan / 2, k = Math.max(1, Math.min(3, Math.round(d.crossingColumns / 4))), out: [number, number][] = []
  for (const x of [f, -f]) for (const z of [f, -f]) out.push(...([[x, z], [x, z + Math.sign(z) * d.bayLength], [x + Math.sign(x) * d.bayLength, z]] as [number, number][]).slice(0, k))
  return out
}

/** Footings grow with the columns they carry, so the crossing's are as much wider as its columns are. */
export const crossingFooting = (d: ModernDesign) => d.footing * Math.max(1, d.crossingDiameter / d.columnDiameter)

/** kPa on the slope of a hall's roof: the shell, what rests on it, and snow. */
export const hallPressure = (d: ModernDesign) => d.vaultThickness * 25 * 1.15 + d.roofLoad + SNOW * 0.5
export function archCut(d: ModernDesign, share: number): Cut {
  const h = d.archFoot + (d.archCrown - d.archFoot) * Math.min(1, Math.max(0, share)), m = MODERN[d.archMaterial], wall = m.kind === 'steel' ? Math.max(0.012, Math.min(d.archWall || h / 40, 0.06)) : d.archWall
  return box(h, h * d.archWidth, { wall, bar: m.kind === 'concrete' ? 0.02 : 0, squeeze: m.kind === 'stone' ? d.prestress : 0 })
}
/** The middle line of the hall's arches; `height` is to the crown of the space beneath. */
export const hallLine = (d: ModernDesign) => archLine(d.archShape, d.naveSpan, d.height + d.archCrown / 2, s => ({ own: props(archCut(d, s)).A * MODERN[d.archMaterial].density * 9.81 + hallPressure(d) * 1e3 * d.bayLength, flat: 0 }))

export const towerAsk = (d: ModernDesign) => ({
  from: d.towerFrom, top: d.towerHeight, width: towerWidthAt(d.towerWidth, d.towerTop), wall: () => d.towerWall, material: MODERN[d.towerMaterial], squeeze: MODERN[d.towerMaterial].kind === 'stone' ? d.prestress : 0, bar: MODERN[d.towerMaterial].kind === 'concrete' ? 0.015 : 0, drag: 1.1,
  legs: { at: crossingPlan(d), diameter: d.crossingDiameter, braced: [d.fork * d.height, ...(d.aisleSpan > 0 ? [d.aisleHeight] : []), d.height], material: MODERN[d.columnMaterial], bar: MODERN[d.columnMaterial].kind === 'concrete' ? 0.04 : 0 },
  // A cross like the Sagrada Família's, 17 m high and 13.5 m wide on an 8 m top; its 100 t is our estimate.
  extra: [[d.towerHeight, 1e5 * (d.towerTop / 8) ** 2, 80 * (d.towerTop / 8) ** 2]] as [number, number, number][],
  wind: d.wind / 3.6, quake: d.quake, isolated: d.isolated, damper: d.damper,
})
