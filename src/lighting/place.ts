import { opensAt } from '../chapels/beside'
import type { Niche } from '../build/front'
import type { Step } from '../build/fittings'
import { flecheOf } from '../dome/dome'
import { m, vaultY, type BayDesign } from '../model/params'
import type { Plan } from '../model/plan'
import { isHung, webOf, type Fixture, type Group, type LightingDesign, type Station } from './design'
import { waveOf } from '../wave/wave'
import type { Web } from './photometry'

type V3 = [number, number, number]
/** One fitting: where it is, where it points, and what comes out of it. */
export interface Lamp {
  id: string; group: string; station: Station; fixture: Fixture
  at: V3
  /** Unit vector along its beam, and another across it, along the length of the fitting. */
  aim: V3; side: V3
  web: Web; lumens: number; kelvin: number; louvre: number
  /** Share of its group's light, set for it alone. */
  level: number
  /** Where its chain is made fast. */
  hook?: number
}
/** What the lights need to know of the church about them. A packed shape and a built church both have it. */
export interface Church { scope: string; plan: Plan; niches: Niche[]; fitted: { steps: Step[]; altar?: number }; site?: { outside(x: number, z: number): boolean; height(x: number, z: number): number } }

const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const acrossOf = (aim: V3): V3 => (Math.hypot(aim[0], aim[2]) < 1e-4 ? [0, 0, 1] : unit(cross(aim, [0, 1, 0])))
/** Where the floor or the ground lies. */
export function footAt(s: Church, x: number, z: number) {
  if (s.site?.outside(x, z)) return s.site.height(x, z)
  return s.fitted.steps.reduce((h, p) => (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && (!p.r || Math.hypot(x, z + s.plan.east) < p.r) ? Math.max(h, p.y) : h), 0)
}
/** Where the high altar stands, which whoever designs the sanctuary may move. */
export const altarZ = (s: Church) => s.fitted.altar ?? -s.plan.east + s.plan.g.a * 0.12

interface Spot { at: V3; to: V3; /** 1 or -1 on the two sides of the church, so that a pair turns alike. */ hand: number; /** Counts bays, for lights that are set only at some. */ bay: number; name: string; hook?: number }

/** Every place where a light of this kind may stand, before its own corrections. */
function spots(q: Group, d: BayDesign, s: Church): Spot[] {
  const l = s.plan, g = l.g, out: Spot[] = [], rows = Math.max(1, q.rows), both = [1, -1] as const, R = g.D * 0.55, foot = (x: number, z: number) => footAt(s, x, z)
  const fan = (n: number, w: number) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : (i / (n - 1) - 0.5) * w))
  // Along an arm `t` runs out from the crossing and `u` to the right of whoever walks out.
  const arms = [
    { name: 'nave', n: l.nave, put: (u: number, y: number, t: number): V3 => [u, y, t], east: -1 }, { name: 'choir', n: l.choir, put: (u: number, y: number, t: number): V3 => [u, y, -t], east: 1 },
    { name: 'south', n: l.transept, put: (u: number, y: number, t: number): V3 => [t, y, u], east: 0 }, { name: 'north', n: l.transept, put: (u: number, y: number, t: number): V3 => [-t, y, u], east: 0 },
  ]
  /** The middle of each bay, its half length, and its number. The first is as long as the aisles are wide. */
  const bays = (a: (typeof arms)[number]) => [{ t: g.a + g.A / 2, b: g.A / 2, i: 0 }, ...Array.from({ length: a.n }, (_, i) => ({ t: l.corner + (i + 0.5) * g.L, b: g.L / 2, i: i + 1 }))]
  const ledge = g.triTop + 0.45, wall = g.va - 0.18, wave = waveOf(d, g), edge = g.outer + g.outerWall / 2 + (wave ? Math.max(0, wave.foot.size, wave.top.size) + Math.max(0, wave.bow) : 0), west = l.west + l.front
  const each = (work: (a: (typeof arms)[number], t: number, b: number, i: number, k: 1 | -1) => void, only?: string[]) => { for (const a of arms) if (!only || only.includes(a.name)) for (const v of bays(a)) for (const k of both) work(a, v.t, v.b, v.i, k) }

  switch (q.station) {
    case 'vault': each((a, t, b, i, k) => { for (const [j, o] of fan(rows, b * 0.9).entries()) out.push({ at: a.put(k * wall, ledge, t + o), to: a.put(-k * g.a * 0.3, g.H - 0.8, t + o * 0.8), hand: k, bay: i, name: `${a.name} ${i + 1} ${k} ${j}` }) }); break
    case 'aisles': each((a, t, b, i, k) => { if (i === 0 && (a.name === 'south' || a.name === 'north')) return; for (const [j, o] of fan(rows, b * 0.7).entries()) out.push({ at: a.put(k * (g.a + R + 0.35), g.capital + 0.3, t - b + 0.75 + o), to: a.put(k * (g.a + g.A * 0.62), g.aisleTop - 0.6, t + o), hand: k, bay: i, name: `${a.name} ${i + 1} ${k} ${j}` }) }); break
    case 'crossing': for (const x of both) for (const z of both) { const r = g.a - R * d.crossingPier - 0.5; for (const [j, o] of fan(rows, 1).entries()) out.push({ at: [x * (r + o * 0.3), g.spring - 1.2, z * (r - o * 0.3)], to: [-x * g.a * 0.2, l.dome ? l.dome.spring + l.dome.rise * 0.5 : g.H - 0.5, -z * g.a * 0.2], hand: x * z, bay: 0, name: `${x} ${z} ${j}` }) } break
    case 'apse': for (let i = 1; i < l.sides; i++) { const f = i * 2 * l.half, c = Math.cos(f), v = -Math.sin(f), r = g.a - R - 0.4; out.push({ at: [c * r, ledge, -l.east + v * r], to: [-c * g.a * 0.25, g.H - 1, -l.east - g.a * 0.2], hand: c >= 0 ? 1 : -1, bay: i, name: `pier ${i}` }) } break
    case 'nave': each((a, t, b, i, k) => { for (const [j, o] of fan(rows, b).entries()) out.push({ at: a.put(k * wall, ledge, t + o + 0.7), to: a.put(-k * g.a * 0.22, 0.85, t + o + a.east * 4), hand: k, bay: i, name: `${a.name} ${i + 1} ${k} ${j}` }) }, ['nave', 'south', 'north']); break
    case 'lanterns': for (const a of arms.filter(a => a.name === 'nave')) for (const v of bays(a)) { const y = Math.max(3.2, Math.min(g.capital * 0.82, 6)); for (const [j, u] of (rows === 1 ? [0] : fan(rows, g.a * 1.05)).entries()) out.push({ at: [u, y, v.t], to: [u, 0, v.t], hand: u >= 0 ? 1 : -1, bay: v.i, hook: g.spring + vaultY(g.a, v.b, g.vaultRise, u, 0), name: `${v.i + 1} ${j}` }) } break
    case 'aisleLanterns': each((a, t, b, i, k) => { if (i === 0 && (a.name === 'south' || a.name === 'north')) return; for (const [j, o] of fan(rows, b).entries()) { const u = g.a + g.A * 0.5; out.push({ at: a.put(k * u, Math.max(2.8, Math.min(g.capital * 0.62, 4.4)), t + o), to: a.put(k * u, 0, t + o), hand: k, bay: i, hook: g.aisleTop - 0.5, name: `${a.name} ${i + 1} ${k} ${j}` }) } }); break
    case 'choir': each((a, t, b, i, k) => { if (i === 0 || i >= a.n) return; for (const [j, o] of fan(rows, b).entries()) out.push({ at: a.put(k * wall, g.arcadeTop + 0.5, t + o), to: a.put(-k * (g.a - R - 1.4), 1.2, t + o), hand: k, bay: i, name: `${i + 1} ${k} ${j}` }) }, ['choir']); break
    case 'altar': { const z = altarZ(s), t = Math.max(-z - Math.max(7, g.L * 1.1), g.a); for (const k of both) for (const [j, o] of fan(rows, 1.6).entries()) out.push({ at: [k * wall, ledge, -t + o], to: [o * 0.9, foot(0, z) + 1.25, z + 0.7], hand: k, bay: 0, name: `${k} ${j}` }); break }
    case 'crucifix': { if (d.choirScreen === 'open') break; const yR = d.choirScreen === 'screen' ? Math.min(5.2, g.capital * 0.72) : Math.min(g.arcadeTop * 0.92, g.capital * 1.25), big = Math.min(6.4, (g.spring - yR) * 0.62); for (const k of both) out.push({ at: [k * (g.a - R * d.crossingPier - 0.5), g.triTop, g.a - R * d.crossingPier - 0.5], to: [0, yR + big * 0.58, -g.a - 0.1], hand: k, bay: 0, name: `${k}` }); break }
    case 'statues': for (const [i, n] of s.niches.entries()) { if (!['altar', 'great', 'relief', 'bust', 'mary', 'john'].includes(n.role) || Math.abs(n.z) > Math.max(l.west, l.far) || n.y > g.arcadeTop) continue; const f: V3 = [Math.cos(n.turn), 0, -Math.sin(n.turn)], far = 0.9 + n.height * 0.45; out.push({ at: [n.x + f[0] * far, n.y + n.height * 1.25 + 0.7, n.z + f[2] * far], to: [n.x, n.y + n.height * 0.68, n.z], hand: 1, bay: 0, name: `${i}` }) } break

    case 'west': { const far = Math.min(20, g.wallTop * 0.52); for (const x of [-1, 0, 1]) for (const [j, o] of fan(rows, x ? l.towerHalf * 1.1 : g.a).entries()) { const X = x * l.towerMid + o, z = west + far; out.push({ at: [X, foot(X, z) + 0.06, z], to: [X * 0.94, g.wallTop * (x ? (j % 2 ? 0.72 : 0.36) : 0.5), west], hand: x || 1, bay: x + 1, name: `${x} ${j}` }) } break }
    case 'portals': for (const x of [-1, 0, 1]) for (const k of both) { const X = x * l.towerMid + k * (x ? 1.5 : 2.6), z = west + l.portal + 2.4; out.push({ at: [X, foot(X, z) + 0.06, z], to: [x * l.towerMid - k * 0.5, g.arcadeTop * (x ? 0.42 : 0.55), west], hand: k, bay: x + 1, name: `${x} ${k}` }) } break
    case 'towers': { const h = l.towerHalf, y = g.wallTop + 2.6, up = l.towerTop - 1, zc = west - h; for (const k of both) for (const [n, [dx, dz]] of ([[0, 1], [k, 0], [0, -1], [-k, 0]] as const).entries()) for (const [j, o] of fan(rows, h * 0.8).entries()) { const X = k * l.towerMid, off = h + 2.3; out.push({ at: [X + dx * off + dz * o, y, zc + dz * off + dx * o], to: [X + dx * h * 0.9 + dz * o, y + (up - y) * 0.42, zc + dz * h * 0.9 + dx * o], hand: 1, bay: n, name: `${k} ${n} ${j}` }) } break }
    case 'spires': { if (l.spire < 3) break; const h = l.towerHalf * 0.86, zc = west - l.towerHalf; for (const k of both) for (const x of both) for (const z of both) out.push({ at: [k * l.towerMid + x * h, l.towerTop + 0.7, zc + z * h], to: [k * l.towerMid + x * 0.5, l.towerTop + l.spire * 0.38, zc + z * 0.5], hand: 1, bay: 0, name: `${k} ${x} ${z}` }); break }
    case 'belfry': { const y = g.wallTop + 3.6, zc = west - l.towerHalf; for (const k of both) for (const [j, o] of fan(rows, 2).entries()) out.push({ at: [k * l.towerMid + o, y, zc], to: [k * l.towerMid + o, y + 5, zc + 0.01], hand: k, bay: 0, name: `${k} ${j}` }); break }
    case 'walls': each((a, t, b, i, k) => { if (i === 0 || (a.name === 'nave' && i >= a.n)) return; const open = opensAt(l, a.put(0, 0, t)[2]) && a.east !== 0, face = open ? l.beside!.x1 + 0.7 : edge; for (const [j, o] of fan(rows, b * 0.7).entries()) { const p = a.put(k * (face + 1.5), 0, t + o); out.push({ at: [p[0], foot(p[0], p[2]) + 0.06, p[2]], to: a.put(k * (face + 0.1), g.aisleTop * 0.38, t + o), hand: k, bay: i, name: `${a.name} ${i + 1} ${k} ${j}` }) } }); break
    case 'flyers': each((a, t, b, i, k) => { if (i === 0 || (a.name === 'nave' && i >= a.n)) return; for (const [j, o] of fan(rows, b * 0.8).entries()) out.push({ at: a.put(k * (g.outer + 0.1), g.aisleTop + 1.6, t + o), to: a.put(k * (g.a + 1.2), g.wallTop - 9.5, t + o), hand: k, bay: i, name: `${a.name} ${i + 1} ${k} ${j}` }) }); break
    case 'arms': { const far = Math.min(13, g.wallTop / 3), face = l.south + 1.2; for (const k of both) for (const [j, z] of fan(Math.max(2, rows + 1), g.a * 1.7).entries()) { const x = k * (face + far); out.push({ at: [x, foot(x, z) + 0.06, z], to: [k * face, g.wallTop * 0.42, z * 0.85], hand: z >= 0 ? k : -k, bay: 0, name: `${k} ${j}` }) } break }
    case 'chevet': for (let i = 0; i < l.sides; i++) { const f = (i * 2 + 1) * l.half, c = Math.cos(f), v = -Math.sin(f), r = l.round - l.east + 6; if (l.lady.n && Math.abs(c) < 0.25) continue; const x = c * r, z = -l.east + v * r; out.push({ at: [x, foot(x, z) + 0.06, z], to: [c * g.a, g.wallTop * 0.5, -l.east + v * g.a], hand: c >= 0 ? 1 : -1, bay: i, name: `side ${i + 1}` }) } break
    case 'fleche': { const f = m(flecheOf(d)); if (f < 2) break; const top = g.wallTop + 0.15 + g.roofRise, r = 3.1, y = top - (g.roofRise * r) / g.a + 0.9; for (const x of both) for (const z of both) out.push({ at: [x * r, y, z * r], to: [x * 0.3, top + f * 0.3, z * 0.3], hand: x * z, bay: 0, name: `${x} ${z}` }); break }
    case 'path': for (let i = 0; i < 6; i++) for (const k of both) { const x = k * 3.6, z = west + l.portal + 5 + i * 5.5; out.push({ at: [x, foot(x, z) + 0.85, z], to: [x, foot(x, z), z], hand: k, bay: i, name: `${i} ${k}` }) } break
  }
  return out
}

/** Every fitting of the church, as the design sets them out. */
export function place(x: LightingDesign, d: BayDesign, s: Church): Lamp[] {
  if (s.scope !== 'church') return []
  const out: Lamp[] = [], rad = Math.PI / 180
  for (const q of x.groups) {
    if (!q.on) continue
    const web = webOf(x, q), down = isHung(q.fixture) || q.fixture === 'bollard'
    for (const p of spots(q, d, s)) {
      if (q.every > 1 && p.bay % q.every) continue
      const id = `${q.id}/${p.name}`, own = x.own[id]; if (own?.off) continue
      const at: V3 = [p.at[0], p.at[1] + (q.fixture === 'inground' ? 0 : q.lift), p.at[2]]
      let aim: V3 = down ? [0, -1, 0] : unit([p.to[0] - at[0], p.to[1] - at[1], p.to[2] - at[2]])
      if (!down && own?.aim) aim = unit([own.aim[0] - at[0], own.aim[1] - at[1], own.aim[2] - at[2]])
      else if (!down && (q.tilt || q.pan)) { const e = Math.min(1.5706, Math.max(-1.5706, Math.asin(aim[1]) + q.tilt * rad)), w = Math.atan2(aim[2], aim[0]) + q.pan * rad * p.hand; aim = [Math.cos(e) * Math.cos(w), Math.sin(e), Math.cos(e) * Math.sin(w)] }
      out.push({ id, group: q.id, station: q.station, fixture: q.fixture, at, aim, side: acrossOf(aim), web, lumens: q.lumens, kelvin: q.kelvin, louvre: q.louvre, level: own?.level ?? 1, ...(isHung(q.fixture) && p.hook ? { hook: p.hook } : {}) })
    }
  }
  return out.slice(0, MOST)
}
/** As many fittings as the live view has room for. */
export const MOST = 600
/** The names of the fittings set apart, for telling whether any still stands. */
export const named = (id: string) => id.split('/')[0]
