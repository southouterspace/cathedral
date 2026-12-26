import { MODERN, type Material } from './materials'
import { solver, type Bar, type Force, type V3 } from './frame'
import { bare, cage, heft, margin, props, round, shearLimit, type Cut } from './section'
import { DAMPING, DAMPING_IN_CHURCH, dynamicFactor, gust, mean, shaking, vortex } from './wind'

export interface TowerAsk {
  from: number; top: number
  /** Outer width and wall thickness at a share (0 to 1) of the way up. */
  width: (share: number) => number; wall: (share: number) => number
  material: Material; squeeze: number; bar: number
  /** An open spire of steel tubes this thick at its foot, instead of a wall. */ tube?: number
  /** Drag on its outline: 0.7 for a smooth round shaft, more for facets and ribs. */
  drag: number
  /** Columns that carry it, each at [x, z], braced by the church at the heights given. Without them it stands on the ground. */
  legs?: { at: [number, number][]; cut: Cut; braced: number[]; material: Material }
  /** Loads fixed to it: [height, kg, area facing the wind m²]. */
  extra?: [number, number, number][]
  /** m/s */ wind: number; quake: number; isolated: boolean; damper: number
}
export interface TowerResult {
  hz: number; mass: number; windForce: number; overturning: number; sway: number
  /** Margins of the shaft in the storm and in an earthquake, and where up the tower the worst lies. */
  shaft: number; shaftAt: number; legs: number; legThrust: number; critical: number
  /** Greatest acceleration at the top in a storm, m/s², and the swing that vortices give it, m. */
  shake: number; swing: number; vortexWind: number; decrement: number; steps: { y: number; width: number; wall: number; margin: number }[]
}

/** A tall hollow shaft as a mast that bends, sways, shakes and leans on the columns beneath it. */
export function tower(a: TowerAsk): TowerResult {
  const n = 24, H = a.top - a.from, m = a.material, nodes: V3[] = [], bars: Bar[] = [], held = new Set<number>(), cuts: Cut[] = []
  // Stone and prestressed walls stay uncracked, so they keep their quick stiffness against wind.
  for (let i = 0; i <= n; i++) nodes.push([0, a.from + (H * i) / n, 0])
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n, c = a.tube ? cage(a.width(s), SPIRE_TUBES, a.tube * spireTube(s)) : round(a.width(s), { wall: a.wall(s), squeeze: a.squeeze, bar: a.bar }), p = props(c)
    cuts.push(c); bars.push({ a: i, b: i + 1, E: m.E * 1e9, A: p.A, I: p.I })
  }
  const legBars: number[] = [], legCut = a.legs?.cut
  if (a.legs && legCut) {
    const { A, I } = props(legCut), g = a.legs, levels = [0, ...g.braced.filter(y => y > 0.5 && y < a.from - 0.5).sort((x, y) => x - y), a.from]
    for (const [x, z] of g.at) {
      let below = -1
      for (let l = 0; l < levels.length; l++) {
        const y0 = l ? levels[l - 1] : 0, parts = l ? 2 : 1
        for (let p = 1; p <= parts; p++) {
          const id = nodes.push([x, l ? y0 + ((levels[l] - y0) * p) / parts : 0, z]) - 1
          if (below >= 0) { legBars.push(bars.length); bars.push({ a: below, b: id, E: g.material.E * Math.max(0.6, g.material.lasting) * 1e9, A, I }) }
          below = id
          if (!l) for (let f = 0; f < 6; f++) held.add(id * 6 + f)
          else if (p === parts && l < levels.length - 1) { held.add(id * 6); held.add(id * 6 + 2) }
        }
      }
      bars.push({ a: below, b: 0, E: 200e9, A: 5, I: 20 })
    }
  } else for (let f = 0; f < 6; f++) held.add(f)

  const kg = new Float64Array(nodes.length), area = new Float64Array(nodes.length)
  for (let i = 0; i < n; i++) {
    const w = heft(cuts[i]) * (H / n) * m.density, face = a.tube ? Math.min(1.2 * bare(cuts[i]), 1.3 * cuts[i].d) : cuts[i].d * a.drag
    kg[i] += w / 2; kg[i + 1] += w / 2
    area[i] += (face * H) / n / 2; area[i + 1] += (face * H) / n / 2
  }
  for (const [y, w, face] of a.extra ?? []) { const i = Math.min(n, Math.max(0, Math.round(((y - a.from) / H) * n))); kg[i] += w; area[i] += face }
  const mass = kg.reduce((s, v) => s + v, 0)
  if (a.legs && legCut) legBars.forEach(b => { const w = props(legCut).A * a.legs!.material.density * Math.hypot(...nodes[bars[b].a].map((v, i) => v - nodes[bars[b].b][i])) / 2; kg[bars[b].a] += w; kg[bars[b].b] += w })

  const s = solver({ nodes, bars, held }), hz = s.frequency(kg)
  const own = a.legs ? (m.kind === 'steel' ? 0.05 : DAMPING_IN_CHURCH) : (DAMPING as Record<string, number>)[m.kind], decrement = own + 2 * Math.PI * (Math.sqrt(Math.max(0, a.damper)) / 4)
  const wide = a.width(0.4), dyn = dynamicFactor(a.wind, a.top, wide, hz, decrement)
  const dead = new Float64Array(nodes.length * 6), blow = new Float64Array(nodes.length * 6), quake = new Float64Array(nodes.length * 6)
  for (let i = 0; i < nodes.length; i++) dead[i * 6 + 1] = -kg[i] * 9.81
  let windForce = 0, overturning = 0, moment = 0
  for (let i = 0; i <= n; i++) {
    const y = nodes[i][1], f = area[i] * gust(a.wind, y) * dyn.factor
    blow[i * 6] = f; windForce += f; overturning += f * (y - a.from)
    moment += kg[i] * ((y - a.from) / H + 0.02)
  }
  // Earthquake: the whole weight times the shaking, spread as the first sway moves (EN 1998-1, 4.3.3.2), eased by 1.5 for the give in the structure.
  const base = (shaking(a.quake, hz, a.isolated) / 1.5) * mass
  for (let i = 0; i <= n; i++) quake[i * 6] = (base * kg[i] * ((nodes[i][1] - a.from) / H + 0.02)) / moment
  const D = s.load(dead), W = s.load(blow), Q = s.load(quake), critical = s.buckling(D.bars)
  const steps: TowerResult['steps'] = []
  let shaft = 20, shaftAt = a.from, legs = 20, legThrust = 0
  const both = (d: Force, w: Force) => ({ N: d.N + w.N, M: Math.max(d.Ma + w.Ma, d.Mb + w.Mb), V: d.V + w.V })
  for (let i = 0; i < n; i++) {
    let low = 20
    for (const L of [W, Q]) { const f = both(D.bars[i], L.bars[i]); low = Math.min(low, margin(cuts[i], m, f.N, f.M, critical, 0))
      if (a.tube) { low = Math.min(low, shearLimit(cuts[i], m) / Math.max(1, f.V)); continue }
      // A thin wall can crumple before its stone is spent: 0.6 E t/R for a perfect tube, cut to a sixth for real ones.
      const p = props(cuts[i]), press = f.N / p.A + f.M / p.W
      low = Math.min(low, (0.6 / 6) * m.E * 1e9 * m.lasting * (cuts[i].wall / (cuts[i].d / 2)) / Math.max(1, press))
    }
    steps.push({ y: nodes[i][1], width: cuts[i].d, wall: cuts[i].wall, margin: low })
    if (low < shaft) { shaft = low; shaftAt = nodes[i][1] }
  }
  if (a.legs && legCut) {
    const free = a.legs.braced.length ? Math.max(...[0, ...a.legs.braced, a.from].sort((x, y) => x - y).map((v, i, l) => (i ? v - l[i - 1] : 0))) : a.from
    for (const b of legBars) for (const L of [W, Q]) {
      for (const sign of [1, -1]) {
        const N = D.bars[b].N + sign * L.bars[b].N, M = Math.max(D.bars[b].Ma + L.bars[b].Ma, D.bars[b].Mb + L.bars[b].Mb)
        legs = Math.min(legs, margin(legCut, a.legs.material, N, M, critical, free)); legThrust = Math.max(legThrust, N)
      }
    }
  }
  // Mass per metre as the first sway feels it, taking the shaft to lean over as the square of its height.
  let felt = 0, lean = 0
  for (let i = 0; i <= n; i++) { const p = (i / n) ** 4; felt += kg[i] * p; lean += p * (H / n) * (i === n ? 0.5 : 1) }
  const modeMass = felt / lean, often = a.wind * 0.9, v = mean(often, 0.6 * a.top), top = a.width(1), dyn10 = dynamicFactor(often, a.top, wide, hz, decrement), shed = a.tube ? { critical: Infinity, swing: 0 } : vortex(often, a.top, a.width(5 / 6), hz, modeMass, decrement, H, Math.abs(a.width(0.9) - a.width(0.767)) / (0.133 * H))
  // What people feel is judged in the storm of ten years, not of fifty: nine tenths of its speed (EN 1991-1-4, 4.2).
  // Annex B, along the wind: peak factor × drag × density × width × turbulence × speed² × resonance over the mass that moves.
  const shake = Math.max((dyn10.peak * (a.tube ? area.reduce((s, v) => s + v, 0) / H : a.drag * ((wide + top) / 2)) * 1.25 * dyn10.intensity * v * v * Math.sqrt(dyn10.resonance) * 1.6) / modeMass, shed.swing * (2 * Math.PI * hz) ** 2)
  return { hz, mass, windForce, overturning, sway: Math.abs(W.u[n * 6]), shaft, shaftAt, legs, legThrust, critical, shake, swing: shed.swing, vortexWind: shed.critical, decrement, steps }
}

/** Central tower of a design: a tapering shaft that swells a little, like a hung chain turned over. */
export const towerWidthAt = (foot: number, top: number, open = false) => (s: number) => { const t = Math.min(1, Math.max(0, s)); return top + (foot - top) * (open ? (1 - t) ** 1.7 : 1 - t ** 1.6) }
/** An open spire has twelve tubes, and they thin as they climb. Its curve is Eiffel's: the width grows downwards as the wind's bending does. */
export const SPIRE_TUBES = 12
export const spireTube = (s: number) => 1 - 0.65 * s
export const isStone = (id: keyof typeof MODERN) => MODERN[id].kind === 'stone'
