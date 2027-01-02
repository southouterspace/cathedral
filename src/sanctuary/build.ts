import * as THREE from 'three'
import type { Lamp, Step } from '../build/fittings'
import { crucifix, type Hung } from '../build/crucifix'
import { robed } from '../build/figures'
import { walled, type Yard } from '../build/front'
import type { MeshBuilder, P2, Vec3 } from '../build/mesh'
import { shaft, type Finish } from '../build/pieces'
import { archPoints, foil, opening, rollProfile } from '../build/shapes'
import { casket } from '../chapels/undercroft'
import { face } from '../heights/cut'
import type { Colour, SanctuaryDesign } from './design'
import { AMBO, arrange, CREDENCE, legsOf, PEOPLE, SHRINE, TOWER, type Sanctuary, type Thing } from './layout'

const at = (x: number, y: number, z: number, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)
/** Figures are made looking along +x. This turns them to the west, where the people are. */
const WEST = -Math.PI / 2
const DYE: Record<Colour, Finish> = { white: 'linen', red: 'red', green: 'green', violet: 'violet', black: 'dark', gold: 'gold' }
/** What every piece of work here needs. Coarse work is for the light and the far view. */
interface Shop { y: Yard; s: SanctuaryDesign; q: Sanctuary; b: (f: Finish) => MeshBuilder; lamps: Lamp[] }

/** A cloth that hangs in folds from one point to another, seen from both sides. */
function drape(b: MeshBuilder, [x0, z0]: P2, [x1, z1]: P2, y0: number, y1: number, fold = 0.035) {
  const long = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / long, nz = (x1 - x0) / long, waves = Math.max(2, Math.round(long / 0.17))
  // The folds are deep at the foot, and drawn together at the rings.
  const on = (u: number, v: number): Vec3 => { const w = Math.sin(u * waves * Math.PI * 2) * fold * (1 - v * 0.45); return [x0 + (x1 - x0) * u + nx * w, y0 + (y1 - y0) * v, z0 + (z1 - z0) * u + nz * w] }
  // Two faces a finger apart, so that neither shows through the other.
  for (const back of [false, true]) b.surface(waves * 6, 2, (u, v) => { const [x, y, z] = on(u, v), o = back ? -0.006 : 0; return [x + nx * o, y, z + nz * o] }, (u, v) => [u * long, v * (y1 - y0)], back)
}
/** A slender pinnacle of goldsmith’s work, where the mason’s own would be too heavy. */
const pinnacle = (b: MeshBuilder, x: number, z: number, y: number, h: number, r: number) => { const m = y + h * 0.45, t = y + h; b.box([x - r, y, z - r], [x + r, m, z + r]); b.frustum([x, z], [r * 1.35, r * 1.35], m, [r * 1.35, r * 1.35], m + r * 0.5); b.frustum([x, z], [r, r], m + r * 0.5, [r * 0.16, r * 0.16], t - r); b.lathe([[0, t - r * 1.6], [r * 0.55, t - r * 0.9], [0, t]], x, z, 6) }
const rod = (b: MeshBuilder, a: Vec3, c: Vec3, r = 0.014) => b.sweep([a, c], [0, 1, 0], [[-r, 0], [0, -r], [r, 0], [0, r], [-r, 0]])
function candle({ b }: Shop, x: number, y: number, z: number, h: number, r = 0.024) {
  b('wax').lathe([[r, y], [r * 0.92, y + h], [0, y + h - 0.004]], x, z, 8); const f = y + h, k = 1 + r * 12
  b('flame').lathe([[0, f], [0.016 * k, f + 0.03 * k], [0.021 * k, f + 0.06 * k], [0.008 * k, f + 0.12 * k], [0, f + 0.15 * k]], x, z, 6)
}
/** A candlestick of gilded bronze, `h` tall, and what burns on it. */
function stick(c: Shop, x: number, y: number, z: number, h: number, taper: number) {
  const r = 0.05 + h * 0.07; c.b('gold').lathe([[r, y], [r * 0.94, y + 0.03], [r * 0.34, y + 0.07 + h * 0.03], [0.02, y + h * 0.3], [0.05, y + h * 0.42], [0.022, y + h * 0.5], [0.022, y + h * 0.94], [0.07, y + h * 0.97], [0.06, y + h], [0, y + h]], x, z, 12); candle(c, x, y + h, z, taper, 0.018 + h * 0.012)
}
const figure = ({ y: { p }, b }: Shop, x: number, y: number, z: number, h: number, robe: Finish, o: { seed?: number; wings?: boolean; turn?: number } = {}) => p.from(at(x, y, z, WEST + (o.turn ?? 0)), () => robed(b(robe), h, { seed: o.seed, wings: o.wings, plinth: false, halo: b('gold') }))
/** An arch bent out of a thin bar, standing on the plane z. */
const hoop = (b: MeshBuilder, c: number, h: number, y0: number, spring: number, rise: number, z: number, r: number) => b.sweep([[c - h, y0, z], ...archPoints(h, rise, spring, 7, c).map(([x, v]): Vec3 => [x, v, z]), [c + h, y0, z]], [0, 0, 1], rollProfile(r, 5))

/** A cloth of the day's colour before the altar, or a plate of beaten gold, over half a width w. */
function frontal(c: Shop, w: number, y: number, h: number, z: number) {
  const { b, s } = c
  if (s.front === 'gold') {
    // Christ among the saints, each under an arch.
    b('gold').box([-w, y, z], [w, y + h, z + 0.03]); const n = 2 * Math.max(2, Math.round(w / 0.4)) + 1, a = w / n
    for (let i = 0; i < n; i++) { const x = -w + a * (2 * i + 1), sp = y + h * 0.64; b(i % 2 ? 'azure' : 'red').slabZ(walled(opening(a * 0.76, y + 0.08, sp, a * 0.95, 6, x), []), z + 0.03, z + 0.034); hoop(b('gold'), x, a * 0.8, y + 0.07, sp, a, z + 0.034, 0.014); figure(c, x, y + 0.08, z + 0.05, h * 0.72, 'gold', { seed: i }) }
    return
  }
  const trim = b(s.colour === 'gold' ? 'red' : 'gold')
  drape(b(DYE[s.colour]), [-w, z + 0.02], [w, z + 0.02], y + 0.03, y + h, 0.006)
  trim.box([-w, y + h - 0.13, z + 0.02], [w, y + h - 0.015, z + 0.036]); trim.box([-w, y + 0.03, z + 0.02], [w, y + 0.065, z + 0.036]); for (const k of [1, -1]) trim.box([k * w * 0.58 - 0.045, y + 0.06, z + 0.02], [k * w * 0.58 + 0.045, y + h - 0.13, z + 0.034])
  // A cross whose arms widen outwards.
  const r = h * 0.21, cy = y + h * 0.46, arm = (i: number): P2[] => [[0.13, 0.13], [0.32, 1], [-0.32, 1]].map(([u, v]) => { const a = (i * Math.PI) / 2; return [(u * Math.cos(a) - v * Math.sin(a)) * r, cy + (u * Math.sin(a) + v * Math.cos(a)) * r] })
  trim.slabZ(walled([0, 1, 2, 3].flatMap(arm), []), z + 0.024, z + 0.04)
}

/** The altar itself, from the step it stands on to the linen on its table. */
function altar(c: Shop) {
  const { b, s, q, y: { coarse } } = c, { z, top: y } = q.place, w = s.wide / 2, d = s.deep / 2, t = y + s.high, u = t - s.slab, stone: Finish = s.stone === 'limestone' ? 'dressed' : s.stone, body = b(stone)
  if (coarse) { body.box([-w, y, z - d], [w, t, z + d]); return }
  // The table is one stone, with a hollow moulding under its edge.
  b(stone).box([-w, u + s.slab * 0.35, z - d], [w, t, z + d]); body.frustum([0, z], [w - 0.07, d - 0.07], u, [w, d], u + s.slab * 0.35)
  const bw = w - 0.12, bd = d - 0.1
  if (s.form === 'columns') {
    b(stone).box([-w + 0.06, y, z - d + 0.05], [w - 0.06, y + 0.07, z + d - 0.05])
    for (const x of legsOf(s)) for (const k of [1, -1]) shaft(body, 0.075, y + 0.07, u, x, z + k * (bd - 0.09), { base: 0.11, cap: 0.16, seg: 14, leaves: 6, carving: c.y.d })
  } else body.box([-bw, y, z - bd], [bw, u, z + bd])
  if (s.form === 'arches' && s.front === 'bare') {
    // Arches round all four sides, with a saint in each of those that the people see.
    const n = 2 * Math.max(2, Math.round(bw / 0.42)) + 1, a = bw / n, sp = y + (u - y) * 0.6, m = Math.max(2, Math.round(bd / 0.24)), e = bd / m
    for (let i = 0; i < n; i++) for (const k of [1, -1]) { const x = -bw + a * (2 * i + 1), f = z + k * bd; hoop(body, x, a * 0.78, y + 0.06, sp, a * 1.05, f + k * 0.012, 0.022); if (k > 0) { b('azure').slabZ(walled(opening(a * 0.74, y + 0.07, sp, a, 7, x), []), f, f + 0.005); figure(c, x, y + 0.07, f + 0.035, (u - y) * 0.68, 'gold', { seed: i }) } }
    for (const k of [1, -1]) c.y.p.from(at(k * bw, 0, z, (k * Math.PI) / 2), () => { for (let i = 0; i < m; i++) hoop(b(stone), -bd + e * (2 * i + 1), e * 0.78, y + 0.06, sp, e * 1.05, 0.012, 0.02) })
  }
  if (s.front !== 'bare') frontal(c, bw + 0.03, y + 0.02, u - y - 0.02, z + bd + 0.01)
  // Relics seen through a grille under the table, or sealed in it out of sight.
  if (s.relics === 'seen') {
    if (s.form === 'columns') casket(c.y, 0, y + 0.07, z, Math.min(1.1, s.wide * 0.42), 'altar')
    else if (s.front === 'bare') { const f = z + bd + 0.02, h = 0.24; b('dark').slabZ(walled(opening(h, y + 0.1, y + 0.42, h * 1.2, 7), []), f, f + 0.012); for (let i = -3; i <= 3; i++) b('gold').box([i * 0.062 - 0.006, y + 0.1, f + 0.012], [i * 0.062 + 0.006, y + 0.62 - Math.abs(i) * 0.05, f + 0.026]); hoop(b('gold'), 0, h, y + 0.1, y + 0.42, h * 1.2, f + 0.01, 0.024) }
  }
  // Fair linen over the table, falling at the two ends.
  const fall = Math.min(0.72, s.high * 0.72), L = b('linen')
  L.box([-w - 0.012, t, z - d + 0.03], [w + 0.012, t + 0.014, z + d + 0.012]); L.box([-w - 0.012, t - 0.11, z + d + 0.002], [w + 0.012, t + 0.012, z + d + 0.014]); for (const k of [1, -1]) drape(L, [k * (w + 0.016), z - d + 0.05], [k * (w + 0.016), z + d - 0.02], t - fall, t + 0.01, 0.008)
  for (const k of [1, -1]) b('red').box([-w - 0.014, t - 0.085 + k * 0.012, z + d + 0.013], [w + 0.014, t - 0.079 + k * 0.012, z + d + 0.017])
}

/** What rises behind the table: a row of gilded arches, painted wings, or a hanging cloth. */
function behind(c: Shop) {
  const { b, s, q, y: { p } } = c, t = q.place.top + s.high, z = q.place.z - s.deep / 2, w = s.wide / 2 - 0.02, h = s.backHigh
  if (s.behind === 'dossal') { const r = q.posts.length ? q.posts[0][0] : w + 0.15, top = t + h; if (!q.posts.length) for (const k of [1, -1]) b('gold').lathe([[0.1, q.place.top], [0.04, q.place.top + 0.08], [0.03, top], [0.06, top + 0.05], [0, top + 0.14]], k * r, z - 0.14, 10); rod(b('gold'), [-r, top, z - 0.14], [r, top, z - 0.14], 0.018); drape(b(DYE[s.colour]), [-r + 0.03, z - 0.14], [r - 0.03, z - 0.14], q.place.top + 0.15, top - 0.02, 0.03); return }
  if (s.behind === 'retable') {
    const n = 2 * Math.max(2, Math.round(w / 0.5)) + 1, a = w / n, zr = z + 0.1, g = b('gold'), foot = Math.min(0.14, h * 0.15)
    b('gold').box([-w - 0.03, t + 0.012, zr - 0.1], [w + 0.03, t + foot, zr + 0.09])
    for (let i = 0; i < n; i++) {
      const x = -w + a * (2 * i + 1), mid = i === (n - 1) / 2, tall = h * (mid ? 1 : 0.76), base = t + foot, sp = base + tall * 0.5, eaves = base + (tall - foot) * 0.72
      b('gold').slabZ(walled([[x - a, base], [x + a, base], [x + a, eaves], [x, t + tall], [x - a, eaves]], [opening(a * 0.78, base + 0.04, sp, a * 1.05, 7, x)]), zr + 0.01, zr + 0.07); b(i % 2 ? 'azure' : 'red').box([x - a, base, zr - 0.08], [x + a, eaves, zr - 0.05])
      b('gold').box([x - a, base, zr - 0.1], [x + a, eaves, zr - 0.08]); hoop(g, x, a * 0.78, base + 0.04, sp, a * 1.05, zr + 0.07, 0.014)
      figure(c, x, base + 0.04, zr, Math.min(a * 2.6, (sp - base) * 1.3 + 0.05), 'gold', { seed: i })
    }
    for (let i = 0; i <= n; i++) pinnacle(b('gold'), -w + a * 2 * i, zr + 0.03, t + foot, h * (Math.abs(i - n / 2) < 1 ? 1.12 : 0.9), 0.028 + h * 0.008)
    return
  }
  // A case of oak, gilt within: the Cross in the middle, and saints on wings that fold over it.
  const base = t + Math.min(0.3, h * 0.16), W = Math.min(w, h * 0.62), zr = z + 0.06
  b('timber').box([-W - 0.05, t + 0.012, zr - 0.1], [W + 0.05, base, zr + 0.1]); for (let i = 0; i < 5; i++) { const a = W / 5, x = -W + a * (2 * i + 1); b('gold').box([x - a * 0.88, t + 0.05, zr + 0.1], [x + a * 0.88, base - 0.03, zr + 0.106]) }
  const leaf = (x0: number, x1: number, high: number, work: () => void) => { b('timber').box([x0, base, -0.06], [x1, high, -0.03]); for (const x of [x0, x1]) b('timber').box([x - 0.03, base, -0.06], [x + 0.03, high, 0.05]); b('timber').box([x0 - 0.03, high - 0.03, -0.06], [x1 + 0.03, high + 0.04, 0.06]); b('gold').box([x0 + 0.03, base + 0.02, -0.03], [x1 - 0.03, high - 0.03, -0.024]); work() }
  const H = t + h - 0.15
  p.from(at(0, 0, zr), () => leaf(-W, W, H, () => {
    const r = (H - base) * 0.86; crucifix(c.y, at(0, base + 0.03, 0, WEST), r, { part: 'altar', at: 'altarpiece', where: 'In the altarpiece' }); figure(c, -W * 0.56, base + 0.03, 0.01, r * 0.52, 'azure', { seed: 1 }); figure(c, W * 0.56, base + 0.03, 0.01, r * 0.52, 'red', { seed: 2 })
    for (let i = -6; i <= 6; i++) b('gold').lathe([[0.02, H + 0.04], [0.035, H + 0.08], [0.012, H + 0.13], [0, H + 0.16]], (i * W) / 6, 0, 6)
  }))
  for (const k of [1, -1]) p.from(at(k * (W + 0.03), 0, zr, -k * 0.42), () => { const a = k > 0 ? 0 : -W, e = k > 0 ? W : 0; leaf(a + 0.03, e - 0.03, H, () => { for (const [i, f] of (['green', 'red', 'violet', 'azure'] as const).entries()) { const x = a + W * (i % 2 ? 0.73 : 0.27), v = base + 0.05 + (i > 1 ? (H - base) * 0.5 : 0); figure(c, x, v, 0, (H - base) * 0.38, f, { seed: i + 3 }); hoop(b('gold'), x, W * 0.2, v, v + (H - base) * 0.3, W * 0.2, 0.02, 0.012) } }) })
}

/** Curtains between columns with an angel on each, or a canopy of stone on four pillars. */
function over(c: Shop) {
  const { b, s, q, y: { p } } = c, floor = q.place.top, top = floor + s.overHigh
  if (s.over === 'curtains') {
    for (const [i, [x, z]] of q.posts.entries()) {
      b('gold').lathe([[0.14, floor], [0.14, floor + 0.05], [0.07, floor + 0.11], [0.045, floor + 0.18], [0.04, floor + s.overHigh * 0.5 - 0.05], [0.065, floor + s.overHigh * 0.5], [0.04, floor + s.overHigh * 0.5 + 0.05], [0.038, top - 0.12], [0.085, top - 0.04], [0.1, top], [0, top]], x, z, 14)
      figure(c, x, top, z, 0.62, 'gold', { seed: i, wings: true }); candle(c, x + Math.sign(x) * 0.02, top, z + 0.16, 0.24, 0.014)
    }
    for (const k of [0, 2]) { const [x, z0] = q.posts[k], z1 = q.posts[k + 1][1]; rod(b('gold'), [x, top - 0.14, z0], [x, top - 0.14, z1]); drape(b(DYE[s.colour]), [x, z0 + 0.07], [x, z1 - 0.1], floor + 0.06, top - 0.16) }
    return
  }
  const [hx, hz] = [Math.abs(q.posts[0][0]), (q.posts[1][1] - q.posts[0][1]) / 2], cz = (q.posts[0][1] + q.posts[1][1]) / 2, sp = floor + (s.overHigh - Math.max(hx, hz) * 1.15) , spring = Math.max(floor + 1.6, sp)
  for (const [x, z] of q.posts) { b('marble').box([x - 0.24, floor, z - 0.24], [x + 0.24, floor + 0.12, z + 0.24], true); shaft(b('marble'), 0.13, floor + 0.12, spring, x, z, { base: 0.2, cap: 0.34, seg: 18, leaves: 8, carving: c.y.d }); pinnacle(b('gold'), x, z, spring, (top - spring) * 1.55, 0.14) }
  // A gable over an arch on each side, and behind it a vault the colour of the sky.
  const side = (half: number) => { const r = Math.min(half * 1.12, top - spring - 0.15), peak = top + half * 0.75, a = half - 0.11; b('marble').slabZ(walled([[-half, spring], [-half, top - 0.1], [0, peak], [half, top - 0.1], [half, spring], ...archPoints(a, r, spring, 10).reverse()], [foil(0, top + half * 0.16, half * 0.17, 3)]), -0.09, 0.09); hoop(b('gold'), 0, a, spring, spring, r, 0.1, 0.03); rod(b('gold'), [-half, top - 0.08, 0.1], [0, peak + 0.02, 0.1], 0.03); rod(b('gold'), [half, top - 0.08, 0.1], [0, peak + 0.02, 0.1], 0.03); b('gold').lathe([[0.03, peak], [0.09, peak + 0.08], [0.03, peak + 0.15], [0.08, peak + 0.24], [0, peak + 0.34]], 0, 0, 8) }
  for (const k of [0, 1]) { p.from(at(0, 0, cz + (k ? hz : -hz), k ? 0 : Math.PI), () => side(hx)); p.from(at(k ? hx : -hx, 0, cz, k ? Math.PI / 2 : -Math.PI / 2), () => side(hz)) }
  const rise = top - spring - 0.15, sky = (u: number, v: number): Vec3 => { const x = (u * 2 - 1) * hx, z = (v * 2 - 1) * hz; return [x, spring + 0.1 + rise * Math.max(Math.sqrt(Math.max(0, 1 - (x / hx) ** 2)), Math.sqrt(Math.max(0, 1 - (z / hz) ** 2))), cz + z] }
  b('azure').surface(16, 16, sky, (u, v) => [u, v], false)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const [x, v, z] = sky((i + 0.5) / 5, (j + 0.5) / 5); b('gold').lathe([[0, v - 0.03], [0.035, v - 0.015], [0.035, v]], x, z, 6) }
  // A roof of four slopes, and the cross on it.
  const tip = top + Math.max(hx, hz) * 1.5, r = [[hx, hz], [-hx, hz], [-hx, -hz], [hx, -hz]]; for (let i = 0; i < 4; i++) { const [a, e] = r[i], [f, g] = r[(i + 1) % 4]; face(b('gold'), [[a, top - 0.1, cz + e], [f, top - 0.1, cz + g], [0, tip, cz], [0, tip, cz]], [a + f, 1, e + g]) }
  b('gold').lathe([[0.1, tip - 0.1], [0.12, tip], [0.05, tip + 0.1], [0, tip + 0.12]], 0, cz, 10); b('gold').box([-0.03, tip + 0.1, cz - 0.03], [0.03, tip + 0.75, cz + 0.03]); b('gold').box([-0.2, tip + 0.45, cz - 0.03], [0.2, tip + 0.51, cz + 0.03])
}

const reach = (s: SanctuaryDesign) => Math.min(0.42, s.deep * 0.36)
/** How high over the table the crozier bends, so that the pyx hangs clear of the cross and of what stands behind. */
const pyxAt = (s: SanctuaryDesign) => Math.max(1.75, s.behind === 'none' || s.behind === 'dossal' ? 0 : s.backHigh * 0.8 + 1.1, s.cross === 'altar' ? s.crossHigh + 1 + reach(s) : 0)

/** The cross and the candles. */
function crossAndLights(c: Shop) {
  const { b, s, q, y: { p, d, l } } = c, { z, top: y } = q.place, t = y + s.high + 0.014, w = s.wide / 2, count = Math.round(d.altarCandles), each = Math.floor(count / 2), back = s.behind === 'none' || s.behind === 'dossal' ? 0.24 : 0.36, zc = z - s.deep / 2 + back
  const held: Hung = { part: 'altar', at: 'altar', where: s.cross === 'hung' ? 'Hung over the high altar' : s.cross === 'rod' ? 'Behind the high altar' : 'On the high altar', metal: true }, box = s.sacrament === 'tabernacle' ? 0.72 : 0
  if (s.cross === 'altar') p.from(at(0, t + box, zc, WEST), () => { b('gold').lathe([[0.14, 0], [0.13, 0.03], [0.04, 0.08], [0.028, 0.16]], 0, 0, 12); crucifix(c.y, at(0, 0.14, 0), s.crossHigh, held) })
  else if (s.cross === 'rod') { const zr = z - s.deep / 2 - 0.16, foot = t + Math.max(s.sacrament === 'hung' ? pyxAt(s) + 0.15 : 1.05, s.behind === 'none' ? 0 : s.backHigh + 0.1); b('gold').lathe([[0.1, y], [0.04, y + 0.08], [0.022, y + 0.2], [0.022, foot - 0.06], [0.06, foot - 0.02], [0.02, foot]], 0, zr, 12); crucifix(c.y, at(0, foot, zr, WEST), s.crossHigh, held) }
  else {
    const foot = t + Math.max(1.5, s.sacrament === 'hung' ? pyxAt(s) + 0.2 : 0, s.over === 'ciborium' ? s.overHigh - s.high + 2.4 : 0), x = s.crossHigh * 0.28, head = foot + s.crossHigh * 0.74, zh = z + 0.1
    crucifix(c.y, at(0, foot, zh, WEST), s.crossHigh, held); for (const k of [1, -1]) b('iron').lathe([[0.006, head], [0.006, l.g.H - 0.3 - q.up]], k * x, zh - 0.02, 5)
  }
  // Highest next to the cross, as the custom is.
  const lit = (k: number, i: number): [number, number] => (s.lights === 'altar' ? [k * (0.34 + ((w - 0.5) * (i + 0.5)) / Math.max(1, each)), zc] : [k * (w + 0.3 + i * 0.02), z - s.deep / 2 + 0.15 + (i * (s.deep - 0.3)) / Math.max(1, each - 1 || 1)])
  for (const k of [1, -1]) for (let i = 0; i < each; i++) { const [x, zz] = lit(k, i), h = 0.34 + 0.05 * (each - i); if (s.lights === 'altar') stick(c, x, t, zz, h, 0.42); else stick(c, x, y, zz, 1.15, 0.5) }
  if (count % 2) { if (s.sacrament === 'tabernacle' || s.cross !== 'altar') stick(c, 0, t + box, zc, 0.5, 0.42); else stick(c, -w * 0.5, t, zc + 0.2, 0.34, 0.4) }
  if (s.standards === 'yes') for (const k of [1, -1]) { const x = k * (q.place.foot.half + 0.1), zs = q.place.foot.z1 + 0.45; stick(c, x, 0, zs, 1.75, 0.85) }
  // The glow of them all is set out in front, so that it falls on the altar and does not burn what hangs over it.
  c.lamps.push({ x: 0, y: q.up + y + s.high + 1.1, z: z + s.deep / 2 + 1.9, power: 0.9 })
}

/** The place where the Blessed Sacrament is kept, and the lamps before it. */
function sacrament(c: Shop) {
  const { b, s, q, y: { p, l } } = c, { z, top: y } = q.place, t = y + s.high + 0.014, tower = q.things.find(t => t.id === 'tower')
  if (s.sacrament === 'hung') {
    // A crozier bends over the altar. From it hangs the pyx, as a dove, under a small round veil.
    const zr = z - s.deep / 2 - (s.cross === 'rod' ? 0.34 : 0.2), R = reach(s), high = t + pyxAt(s), zh = zr + 2 * R
    const bend: Vec3[] = [[0, y + 0.1, zr], [0, high - R, zr], ...Array.from({ length: 13 }, (_, i): Vec3 => { const a = Math.PI - (i / 12) * Math.PI * 1.15; return [0, high - R + Math.sin(a) * R, zr + R + Math.cos(a) * R] })]
    b('gold').sweep(bend, [1, 0, 0], Array.from({ length: 9 }, (_, i): P2 => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * 0.03, Math.sin(a) * 0.03] })); b('gold').lathe([[0.13, y], [0.12, y + 0.05], [0.04, y + 0.14]], 0, zr, 12)
    const leaves = 7; for (let i = 1; i < leaves; i++) { const a = Math.PI - (i / leaves) * Math.PI, x = zr + R + Math.cos(a) * R, v = high - R + Math.sin(a) * R; b('gold').lathe([[0, v + 0.02], [0.035, v + 0.06], [0, v + 0.12]], 0, x, 6) }
    const hy = high - R - 0.5; b('gold').lathe([[0.005, hy + 0.3], [0.005, high - R - 0.02]], 0, zh, 5); b('linen').lathe([[0.19, hy - 0.06], [0.17, hy + 0.1], [0.1, hy + 0.24], [0, hy + 0.3]], 0, zh, 24, a => 1 + 0.07 * Math.cos(a * 12)); b('gold').lathe([[0.195, hy - 0.07], [0.2, hy - 0.05], [0.19, hy - 0.03]], 0, zh, 24)
    // The dove hangs just below the edge of its veil.
    p.from(at(0, hy - 0.16, zh, WEST), () => { const g = b('gold'); g.lathe([[0.1, -0.05], [0.13, -0.035], [0.1, -0.03]], 0, 0, 14); g.lathe([[0, -0.02], [0.05, 0], [0.065, 0.05], [0.04, 0.1], [0.03, 0.13], [0.035, 0.155], [0, 0.18]], 0.01, 0, 10); g.box([-0.15, 0.03, -0.035], [-0.03, 0.05, 0.035]); for (const k of [1, -1]) g.quad([0.03, 0.08, k * 0.05], [-0.11, 0.1, k * 0.11], [-0.1, 0.05, k * 0.09], [0.02, 0.03, k * 0.06]) })
  } else if (s.sacrament === 'tabernacle') {
    const zt = z - s.deep / 2 + (s.behind === 'retable' || s.behind === 'winged' ? 0.44 : 0.3), h = 0.52, w = 0.24, g = b('gold'); g.box([-w - 0.04, t, zt - 0.2], [w + 0.04, t + 0.05, zt + 0.22]); g.box([-w, t + 0.05, zt - 0.18], [w, t + h, zt + 0.18]); g.frustum([0, zt], [w + 0.03, 0.21], t + h, [0.05, 0.05], t + h + 0.19)
    b('azure').slabZ(walled(opening(w * 0.62, t + 0.1, t + h * 0.6, w * 0.8, 8), []), zt + 0.18, zt + 0.186); hoop(b('gold'), 0, w * 0.64, t + 0.09, t + h * 0.6, w * 0.82, zt + 0.19, 0.016); b('gold').slabZ(walled([[-0.012, t + 0.16], [0.012, t + 0.16], [0.012, t + 0.28], [0.06, t + 0.28], [0.06, t + 0.305], [0.012, t + 0.305], [0.012, t + 0.36], [-0.012, t + 0.36], [-0.012, t + 0.305], [-0.06, t + 0.305], [-0.06, t + 0.28], [-0.012, t + 0.28]], []), zt + 0.186, zt + 0.194)
    for (const k of [1, -1]) drape(b(s.colour === 'black' ? 'violet' : DYE[s.colour]), [k * w * 0.68, zt + 0.2], [k * (w + 0.03), zt + 0.2], t + 0.06, t + h - 0.02, 0.012)
  } else if (tower) spire(c, tower)
  // Lamps hang in a row before it, clear of the steps.
  const beside = tower && s.sacrament === 'tower', lx = beside ? tower.x : 0, lz = beside ? tower.z + 1 : s.sacrament === 'chapel' ? -l.east - l.g.a - 2 : q.place.foot.z1 + 0.5, high = (beside ? 2.5 : Math.min(l.g.capital * 0.72, 5)) + (s.sacrament === 'chapel' ? -q.up : 0)
  for (let i = 0; i < s.lamps; i++) { const x = lx + (i - (s.lamps - 1) / 2) * (beside ? 0.34 : 0.75), v = high - Math.abs(i - (s.lamps - 1) / 2) * 0.12; lamp(c, x, v, lz, s.sacrament === 'chapel' ? l.g.capital : l.g.H - 0.4 - q.up) }
  c.lamps.push({ x: lx, y: high + q.up, z: lz, power: 0.35 })
}
function lamp({ b }: Shop, x: number, y: number, z: number, top: number) {
  b('gold').lathe([[0, y - 0.24], [0.03, y - 0.19], [0.13, y - 0.08], [0.16, y + 0.03], [0.175, y + 0.05], [0.14, y + 0.04]], x, z, 14); b('red').lathe([[0.06, y], [0.075, y + 0.1], [0.07, y + 0.12]], x, z, 10); b('flame').lathe([[0, y + 0.1], [0.03, y + 0.14], [0.035, y + 0.19], [0, y + 0.3]], x, z, 6)
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b('gold').sweep([[x + Math.cos(a) * 0.17, y + 0.05, z + Math.sin(a) * 0.17], [x, y + 0.9, z]], [Math.sin(a), 0, -Math.cos(a)], [[-0.005, 0], [0, 0.006], [0.005, 0], [0, -0.006]]) }
  b('iron').lathe([[0.008, y + 0.86], [0.008, top]], x, z, 5)
}
/** A tower of stone for the Sacrament: a foot, a chamber behind a gilded grille, and open storeys that grow smaller to the top. */
function spire({ b, s, y: { d } }: Shop, { x, z }: Thing) {
  const g = b('dressed'), H = s.towerHigh, six = (pts: P2[], f: Finish = 'dressed') => b(f).lathe(pts, x, z, 6)
  six([[TOWER, 0], [TOWER, 0.14], [TOWER - 0.08, 0.18], [TOWER - 0.08, 0.28], [0.3, 0.42], [0.22, 0.6], [0.22, 0.95], [0.34, 1.15], [0.46, 1.25], [0.46, 1.34], [0, 1.34]])
  let y = 1.34, r = 0.4, h = 1.05; const last = H * 0.72; let n = 0
  while (y + h < last || n === 0) {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; shaft(g, 0.045 * (r / 0.4) + 0.012, y, y + h, px, pz, { base: 0.07, cap: 0.12, seg: 8, leaves: 4, carving: d }); pinnacle(g, px, pz, y + h, h * 0.95, 0.05 * (r / 0.4)) }
    if (!n) { six([[0.29, y], [0.29, y + h]], 'gold'); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2, e = r * 0.9; b('dark').box([x + Math.cos(a) * e - 0.01, y + h * 0.5, z + Math.sin(a) * e - 0.01], [x + Math.cos(a) * e + 0.01, y + h * 0.52, z + Math.sin(a) * e + 0.01]) } }
    six([[r + 0.09, y + h], [r + 0.11, y + h + 0.05], [r + 0.05, y + h + 0.1], [0, y + h + 0.1]]); y += h + 0.1; r *= 0.84; h = Math.max(0.7, h * 0.94); n++
  }
  six([[r, y], [r * 0.3, y + (H - y) * 0.7], [0.03, H - 0.25], [0.09, H - 0.18], [0.03, H - 0.1], [0, H]]); for (let k = 1; k < 7; k++) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, v = k / 8, e = r * (1 - v * 0.93), yy = y + (H - y) * v; g.lathe([[0, yy - 0.02], [0.03, yy + 0.02], [0, yy + 0.07]], x + Math.cos(a) * e, z + Math.sin(a) * e, 5) }
}

/** What stands about the altar: the shrine, the credence, the basin, the ambos, the rail and the veil of Lent. */
function about(c: Shop): Step[] {
  const { b, s, q, y: { coarse, l, d } } = c, steps: Step[] = []
  for (const t of q.things) {
    if (t.id === 'shrine') {
      const { half, deep, high } = SHRINE; b('dressed').box([t.x - half, 0, t.z - deep], [t.x + half, 0.12, t.z + deep], true)
      if (coarse) { b('dressed').box([t.x - half, high - 0.15, t.z - deep], [t.x + half, high + 1, t.z + deep]); continue }
      for (const i of [1, -1]) for (const k of [1, -1]) shaft(b('gold'), 0.055, 0.12, high - 0.14, t.x + i * (half - 0.14), t.z + k * (deep - 0.13), { base: 0.12, cap: 0.2, seg: 14, leaves: 6, carving: d })
      b('marble').box([t.x - half, high - 0.14, t.z - deep], [t.x + half, high, t.z + deep]); casket(c.y, t.x, high, t.z, half * 1.55, 'altar')
      // An altar of its own under it, for those who come round to the relics.
      b('dressed').box([t.x - half + 0.3, 0.12, t.z - deep + 0.14], [t.x + half - 0.3, 1, t.z + deep - 0.14]); b('linen').box([t.x - half + 0.26, 1, t.z - deep + 0.1], [t.x + half - 0.26, 1.015, t.z + deep - 0.1])
      for (const k of [1, -1]) candle(c, t.x + k * (half - 0.12), high, t.z + deep - 0.1, 0.3)
    } else if (t.id === 'credence' && !coarse) {
      const { hx, hz, high } = CREDENCE; for (const k of [1, -1]) shaft(b('dressed'), 0.06, 0, high - 0.07, t.x, t.z + k * (hz - 0.14), { base: 0.1, cap: 0.14, seg: 10, leaves: 5, carving: d }); b('marble').box([t.x - hx, high - 0.07, t.z - hz], [t.x + hx, high, t.z + hz]); b('linen').box([t.x - hx - 0.01, high, t.z - hz + 0.1], [t.x + hx + 0.01, high + 0.01, t.z + hz - 0.1]); b('linen').box([t.x - hx - 0.014, high - 0.3, t.z - hz + 0.1], [t.x - hx - 0.004, high + 0.008, t.z + hz - 0.1])
      // Cruets for the wine and the water, a bell, and the basin for the hands.
      for (const k of [1, -1]) b('gold').lathe([[0.03, high + 0.01], [0.035, high + 0.06], [0.014, high + 0.11], [0.02, high + 0.14], [0, high + 0.15]], t.x, t.z + 0.1 + k * 0.05, 10); b('gold').lathe([[0.05, high + 0.01], [0.13, high + 0.04], [0.14, high + 0.05], [0.05, high + 0.025]], t.x, t.z - 0.2, 16)
    } else if (t.id === 'piscina' && !coarse) {
      // A basin on a bundle of little shafts beside the pier. Its water runs down through them into the ground.
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; shaft(b('dressed'), 0.04, 0.08, 0.78, t.x + Math.cos(a) * 0.075, t.z + Math.sin(a) * 0.075, { base: 0.06, cap: 0.1, seg: 8, leaves: 4, carving: d }) }
      b('dressed').lathe([[0.2, 0], [0.2, 0.06], [0.16, 0.09], [0, 0.09]], t.x, t.z, 8); b('dressed').lathe([[0.1, 0.78], [0.23, 0.9], [0.24, 0.98], [0.2, 0.98], [0.15, 0.91], [0.03, 0.885], [0, 0.885]], t.x, t.z, 24, a => 1 + 0.05 * Math.abs(Math.cos(a * 4)))
    } else if (t.id === 'ambo' || t.id === 'ambo2') steps.push(...ambo(c, t))
    else if (t.id === 'people' || t.id === 'people2') steps.push(...common(c, t))
  }
  if (s.rail !== 'none') {
    // It runs from side to side, open in the middle for whoever goes up to the altar.
    const gate = 0.85, z = q.edge, r = s.rail === 'brass' ? 'gold' : 'marble', high = s.rail === 'brass' ? 0.62 : 0.78
    for (const k of [1, -1]) {
      const a = k * gate, e = k * q.span, x0 = Math.min(a, e), x1 = Math.max(a, e), n = Math.max(2, Math.round((x1 - x0) / (s.rail === 'brass' ? 0.24 : 0.2)))
      b(r).box([x0, high - 0.07, z - (s.rail === 'brass' ? 0.04 : 0.14)], [x1, high, z + (s.rail === 'brass' ? 0.04 : 0.14)]); if (s.rail === 'stone') { b(r).box([x0, 0, z - 0.11], [x1, 0.1, z + 0.11], true); b('red').box([x0 + 0.05, 0, z + 0.18], [x1 - 0.05, 0.09, z + 0.48]) }
      if (!coarse) for (let i = 0; i <= n; i++) { const x = x0 + 0.07 + ((x1 - x0 - 0.14) * i) / n; b(r).lathe(s.rail === 'brass' ? [[0.03, 0], [0.012, 0.05], [0.012, high * 0.5], [0.026, high * 0.55], [0.012, high * 0.6], [0.012, high - 0.06]] : [[0.05, 0.1], [0.035, 0.16], [0.03, 0.2], [0.058, 0.34], [0.045, 0.46], [0.028, 0.58], [0.05, 0.66], [0.05, 0.71]], x, z, 10) }
    }
  }
  if (s.lent === 'yes') { const high = Math.min(l.g.capital * 0.8, 6), z = q.edge - 0.25; if (coarse) b('linen').box([-q.span, 0.3, z - 0.02], [q.span, high, z + 0.02]); else { rod(b('gold'), [-q.span - 0.2, high, z], [q.span + 0.2, high, z], 0.03); drape(b('violet'), [-q.span, z], [q.span, z], 0.15, high - 0.03, 0.07) } }
  return steps
}
/** A raised place to read from, entered from the east, with a desk for the book. */
function ambo({ b, y: { p, d, coarse } }: Shop, t: Thing): Step[] {
  const { half: h, high } = AMBO, n = 4, z = t.z + 0.45, back = z - h, out: Step[] = [], stone = b('dressed')
  stone.box([t.x - h, 0, back], [t.x + h, high, z + h], true); out.push({ x0: t.x - h, x1: t.x + h, z0: back, z1: z + h, y: high })
  for (let i = 0; i < n - 1; i++) { const q = { x0: t.x - 0.42, x1: t.x + 0.42, z0: back - 0.3 * (n - 1 - i), z1: back, y: ((i + 1) * high) / n }; b('dressed').box([q.x0, 0, q.z0], [q.x1, q.y, q.z1], true); out.push(q) }
  if (coarse) { stone.box([t.x - h, high, z + h - 0.1], [t.x + h, high + 0.95, z + h]); return out }
  // Three sides of carved stone. The fourth is open to the steps.
  const wall = (m: THREE.Matrix4) => p.from(m, () => { const s = b('dressed'), a = h / 3; s.slabZ(walled([[-h, high], [h, high], [h, high + 0.95], [-h, high + 0.95]], []), -0.09, -0.02); for (let i = 0; i < 3; i++) { const x = -h + a * (2 * i + 1); b('azure').slabZ(walled(opening(a * 0.72, high + 0.14, high + 0.58, a, 7, x), []), -0.022, -0.014); hoop(s, x, a * 0.78, high + 0.12, high + 0.58, a * 1.1, -0.012, 0.022) } s.box([-h - 0.03, high + 0.9, -0.13], [h + 0.03, high + 0.99, 0.03]); s.box([-h - 0.02, high - 0.06, -0.04], [h + 0.02, high + 0.06, 0.02]) })
  wall(at(t.x, 0, z + h)); wall(at(t.x + h, 0, z, Math.PI / 2)); wall(at(t.x - h, 0, z, -Math.PI / 2))
  for (const k of [1, -1]) shaft(b('marble'), 0.05, 0, high - 0.06, t.x + k * (h + 0.03), z + h + 0.03, { base: 0.1, cap: 0.14, seg: 10, leaves: 5, carving: d })
  // The eagle of Saint John carries the book on its wings.
  const y = high + 0.99, e = z + h - 0.04; b('gold').lathe([[0.07, y], [0.03, y + 0.04], [0.05, y + 0.1], [0.06, y + 0.17], [0.03, y + 0.22], [0, y + 0.24]], t.x, e, 10)
  p.from(new THREE.Matrix4().makeRotationX(0.5).setPosition(t.x, y + 0.14, e - 0.16), () => { b('gold').box([-0.28, 0, -0.2], [0.28, 0.025, 0.2]); b('linen').box([-0.23, 0.025, -0.16], [0.23, 0.06, 0.16]) })
  return out
}
/** An altar for the people, dressed for the day, with two candles and a cross. */
function common(c: Shop, t: Thing): Step[] {
  const { b, s, y: { p, coarse } } = c, { half, deep, step, high } = PEOPLE, z = t.z, y = step, f: Finish = s.stone === 'limestone' ? 'dressed' : s.stone, q = { x0: t.x - t.hx, x1: t.x + t.hx, z0: z - t.hz, z1: z + t.hz, y }
  // The floor of the nave is lower than a raised choir, so this one is laid from there.
  p.from(at(0, -c.q.up, 0), () => {
    b('marble').box([q.x0, 0, q.z0], [q.x1, y, q.z1], true); b(f).box([t.x - half + 0.08, y, z - deep + 0.07], [t.x + half - 0.08, y + high - 0.12, z + deep - 0.07]); b(f).box([t.x - half, y + high - 0.12, z - deep], [t.x + half, y + high, z + deep]); if (coarse) return
    drape(b(DYE[s.colour]), [t.x - half + 0.08, z + deep - 0.05], [t.x + half - 0.08, z + deep - 0.05], y + 0.03, y + high - 0.1, 0.006); b('linen').box([t.x - half - 0.01, y + high, z - deep + 0.03], [t.x + half + 0.01, y + high + 0.012, z + deep + 0.01]); for (const k of [1, -1]) { b('linen').box([t.x + k * (half + 0.006) - 0.005, y + high - 0.5, z - deep + 0.05], [t.x + k * (half + 0.006) + 0.005, y + high + 0.01, z + deep - 0.03]); stick(c, t.x + k * (half - 0.16), y + high + 0.012, z - deep + 0.16, 0.34, 0.36) }
    crucifix(c.y, at(t.x, y + high + 0.1, z - deep + 0.18, WEST), 0.55, { part: 'altar', at: t.id, where: t.name, metal: true }); b('gold').lathe([[0.1, y + high + 0.01], [0.03, y + high + 0.06], [0.02, y + high + 0.12]], t.x, z - deep + 0.18, 10)
  })
  return [{ ...q, y: y - c.q.up }]
}

/** The floor of the sanctuary, from the end of the choir into the apse: glazed tiles, or rounds of coloured stone. */
function paving({ s, q, y: { p, l, coarse } }: Shop) {
  if (s.paving === 'church' || coarse) return
  const g = l.g, x = g.a - g.D * 0.62 - 0.2, t = 0.3, f = (k: 'marble' | 'dark' | 'gold' | 'red' | 'green') => p.get('floor', k), flat = (k: 'marble' | 'dark' | 'gold' | 'red' | 'green', c: P2[], y: number) => f(k).quad(...(c.map(([a, e]) => [a, y, e]) as [Vec3, Vec3, Vec3, Vec3]))
  const open = (cx: number, cz: number) => (l.crypt?.kind === 'hall' || !l.crypt ? false : l.crypt.wells.some(w => cx > w.x0 - t && cx < w.x1 + t && cz > w.z0 - t && cz < w.z1 + t)), P = q.place.foot, within = (cx: number, cz: number) => Math.abs(cx) < x && (cz > -l.east || Math.hypot(cx, cz + l.east) < l.apothem - g.D * 0.75 - 0.25)
  const hid = (cx: number, cz: number) => Math.abs(cx) < P.half - t && cz > P.z0 + t && cz < P.z1 - t, z1 = q.edge, ring = (cx: number, cz: number, r: number, k: 'marble' | 'dark' | 'gold' | 'red' | 'green', y: number) => { const at = (i: number): P2 => [cx + Math.cos((i / 36) * Math.PI * 2) * r, cz + Math.sin((i / 36) * Math.PI * 2) * r]; for (let i = 0; i < 36; i += 2) flat(k, [[cx, cz], at(i + 2), at(i + 1), at(i)], y) }
  const rows = Math.ceil((z1 + l.east + l.apothem) / t), cols = Math.ceil(x / t)
  for (let j = 0; j < rows; j++) for (let i = -cols; i <= cols; i++) {
    const cx = i * t, cz = z1 - (j + 0.5) * t, h = t / 2 - 0.004; if (!within(Math.abs(cx) + h, cz) || hid(cx, cz) || open(cx, cz)) continue
    // Lozenges in red and green, framed in pale stone, as glazed tiles were laid. Under the rounds the ground is plain marble.
    if (s.paving === 'rounds') { flat('marble', [[cx - t / 2, cz + t / 2], [cx + t / 2, cz + t / 2], [cx + t / 2, cz - t / 2], [cx - t / 2, cz - t / 2]], 0.02); continue }
    flat('marble', [[cx - h, cz + h], [cx + h, cz + h], [cx + h, cz - h], [cx - h, cz - h]], 0.02); const r = h * 0.94; flat((i + j) % 2 ? 'red' : i % 2 ? 'green' : 'dark', [[cx, cz + r], [cx + r, cz], [cx, cz - r], [cx - r, cz]], 0.022)
  }
  if (s.paving !== 'rounds') return
  // One great round before the steps with four about it, and a chain of smaller ones on either side.
  const room = Math.min(q.floor / 2 - 0.15, x * 0.5), put = (cx: number, cz: number, r: number, k: 'red' | 'green' | 'dark') => { if (r < 0.15 || open(cx, cz) || !within(Math.abs(cx) + r, cz - r)) return; ring(cx, cz, r, 'gold', 0.022); ring(cx, cz, r * 0.96, 'marble', 0.024)
    // A band of small triangles in two colours runs round each disc of porphyry or serpentine.
    const n = Math.max(12, Math.round(r * 22)), other = k === 'red' ? 'green' : 'red', at = (i: number, v: number): P2 => [cx + Math.cos((i / n) * Math.PI * 2) * r * v, cz + Math.sin((i / n) * Math.PI * 2) * r * v]
    for (let i = 0; i < n; i++) { flat(i % 2 ? 'red' : 'green', [at(i + 1, 0.74), at(i + 0.5, 0.93), at(i + 0.5, 0.93), at(i, 0.74)], 0.026) }
    ring(cx, cz, r * 0.7, 'gold', 0.026); ring(cx, cz, r * 0.67, k, 0.028); if (r > 0.7) { ring(cx, cz, r * 0.36, 'gold', 0.03); ring(cx, cz, r * 0.33, other, 0.032) } }
  const cz = (P.z1 + z1) / 2; put(0, cz, room, 'dark'); for (const k of [1, -1]) { put(k * room * 1.75, cz, room * 0.66, 'red'); for (let i = 0; i < 7; i++) put(k * (P.half + 0.75), P.z1 - 0.5 - i * 0.95, 0.42, i % 2 ? 'red' : 'green') }
}

/** Everything round the altar, set in its place. */
export function sanctuary(y: Yard): { steps: Step[]; lamps: Lamp[] } {
  const { d, l, p, coarse } = y, s = d.sanctuary!, q = arrange(s, d, l), lamps: Lamp[] = [], c: Shop = { y, s, q, lamps, b: f => p.get('altar', f) }, P = q.place, run = Math.max(0, P.n - 1), steps: Step[] = []
  p.from(at(0, q.up, 0), () => {
    for (let i = 0; i < P.n; i++) { const o = (run - i) * P.tread, t = { x0: -P.half - o, x1: P.half + o, z0: P.z0 - o, z1: P.z1 + o, y: (i + 1) * P.rise }; c.b(coarse || s.stone === 'limestone' ? 'dressed' : 'marble').box([t.x0, i * P.rise, t.z0], [t.x1, t.y, t.z1], true); steps.push(t) }
    altar(c); paving(c); steps.push(...about(c)); if (coarse) return
    if (s.behind !== 'none') behind(c); if (s.over !== 'none') over(c); crossAndLights(c); sacrament(c)
  })
  return { steps: steps.map(t => ({ ...t, y: t.y + q.up })), lamps }
}
