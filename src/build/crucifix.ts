import * as THREE from 'three'
import { CROSS_PRE, CRUCIFIED } from '../model/crucified'
import { readSaints } from '../model/saints'
import { crucifix as simple } from './figures'
import { nicheAt, walled, type Yard } from './front'
import type { MeshBuilder, P2, Vec3 } from './mesh'
import type { Finish, Part } from './pieces'

/** Where a crucifix is, and how it is made. `metal` is a small one of goldsmith's work, as on an altar. */
export interface Hung { part: Part; /** Its name among the places for statues. */ at: string; where: string; metal?: boolean }
const disc = (b: MeshBuilder, r: number, x0: number, x1: number, y: number, z: number, n = 20) => {
  const was = b.at, m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(0, y, z); b.at = was ? was.clone().multiply(m) : m
  b.lathe([[r, x0], [r, x1 - r * 0.12], [r * 0.9, x1], [0, x1]], 0, 0, n); b.at = was
}
/** A polished stone in its setting. */
const gem = (b: MeshBuilder, gold: MeshBuilder, r: number, x: number, y: number, z: number) => {
  disc(gold, r * 1.35, x - r * 0.3, x + r * 0.3, y, z, 12); const was = b.at, m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x + r * 0.2, y, z); b.at = was ? was.clone().multiply(m) : m
  b.lathe([[r, 0], [r * 0.85, r * 0.42], [r * 0.5, r * 0.72], [0, r * 0.82]], 0, 0, 10); b.at = was
}
const round = (r: number, n = 6): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] })
const around = (r: number, y: number, z: number, n = 24): Vec3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [0, y + Math.cos(a) * r, z + Math.sin(a) * r] })

/** How tall the man is on a cross `h` tall, as a share of life, and where the middle of the beam comes. */
export const sizeOf = (h: number) => ({ k: h * 0.34, beam: h * 0.74, half: h * 0.31 })

/** A crucifix `h` tall, its foot at the origin of `m`, facing +x with its arms along z. */
export function crucifix(y: Yard, m: THREE.Matrix4, h: number, o: Hung) {
  const { d, p } = y, b = (f: Finish) => p.get(o.part, f), wood: Finish = o.metal ? 'gold' : 'timber'
  if (d.corpus === 'simple') { p.from(m, () => simple(b(wood), b('gold'), b('linen'), b(o.metal ? 'gold' : o.part === 'altar' ? 'red' : 'gold'), h)); return }
  const { k, half } = sizeOf(h), W = h * 0.03, T = h * 0.019, form = d.cross
  const id = `${o.at}/corpus/0`, who = readSaints(d.saints).get(id)?.who, c = CRUCIFIED.find(c => CROSS_PRE + c.id === who) ?? CRUCIFIED.find(c => c.id === d.corpus) ?? CRUCIFIED[0]
  // A head held up needs the beam a little lower, or his crown hides the title.
  const beam = sizeOf(h).beam - (c.id === 'reigning' ? h * 0.03 : 0), foot = beam - c.hand * k
  // The backs of his hands touch the wood.
  const place = p.here(m.clone().multiply(new THREE.Matrix4().setPosition(T - 0.014 * k, foot, 0)))
  y.niches.push({ ...nicheAt(place, c.high * k, 'corpus'), at: o.at, where: o.where, usual: CROSS_PRE + d.corpus, ...(o.metal ? { finish: 'gildedWood' as const } : {}) })
  if (y.coarse) { p.from(m, () => { b(wood).box([-T, 0, -W], [T, h, W]); b(wood).box([-T, beam - W, -half], [T, beam + W, half]) }); return }
  p.from(m, () => {
    const gold = b('gold')
    if (form === 'plain') {
      // The beam is let into the post by half its depth and held with oak pegs.
      b(wood).box([-T * 1.2, 0, -W * 1.05], [T, h * 0.965, W * 1.05]); b(wood).box([-T, beam - W, -half], [T * 1.02, beam + W, half])
      for (const [a, e] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) disc(b(o.metal ? 'bronze' : 'wax'), W * 0.13, T, T * 1.1, beam + a * W * 0.62, e * W * 0.62, 8)
    } else if (form === 'tree') {
      // A round trunk. Its two limbs rise and then run out level behind his arms.
      const bark = b(wood), R = W * 1.05, trunk = (x: number, z: number) => x + z
      bark.sweep([[T - R, -h * 0.002, 0], [T - R * 1.1, h * 0.3, W * 0.25], [T - R, h * 0.6, -W * 0.1], [T - R, h * 0.86, W * 0.15], [T - R, h * 0.97, 0]], [0, 0, 1], round(R, 12))
      for (const s of [1, -1]) bark.sweep(Array.from({ length: 9 }, (_, i): Vec3 => { const t = i / 8; return [T - R * 0.8, beam - h * 0.13 * (1 - t) ** 2.4 + h * 0.012 * t, s * half * 1.03 * t] }), [1, 0, 0], round(R * 0.8, 10))
      const stub = (at: Vec3, to: Vec3, r: number) => { bark.sweep([at, [(at[0] + to[0]) / 2, (at[1] + to[1]) / 2, (at[2] + to[2]) / 2], to], [1, 0, 0], round(r, 8)); const g = b(o.metal ? 'gold' : 'wax'), was = g.at, dir = new THREE.Vector3(to[0] - at[0], to[1] - at[1], to[2] - at[2]).normalize(), q = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)).setPosition(...to); g.at = was ? was.clone().multiply(q) : q; g.lathe([[r * 0.97, 0], [0, r * 0.1]], 0, 0, 8); g.at = was }
      const leaf = (at: Vec3, a: number, l: number) => { const u: Vec3 = [0.25, Math.sin(a), Math.cos(a)], e = (t: number, w: number): Vec3 => [at[0] + u[0] * l * t + (w ? 0 : l * 0.1), at[1] + u[1] * l * t - u[2] * w * l, at[2] + u[2] * l * t + u[1] * w * l], g = b(o.metal ? 'gold' : 'green'); for (const [t0, w0, t1, w1] of [[0, 0.02, 0.35, 0.24], [0.35, 0.24, 0.7, 0.2], [0.7, 0.2, 1, 0.01]]) for (const s of [1, -1]) { const q: [Vec3, Vec3, Vec3, Vec3] = [e(t0, 0), e(t1, 0), e(t1, s * w1), e(t0, s * w0)]; g.quad(q[0], q[1], q[2], q[3]); g.quad(q[3], q[2], q[1], q[0]) } }
      const x = T - R
      for (const [v, s, l] of [[0.09, 1, 1], [0.2, -1, 1.2], [0.36, 1, 1.1], [0.5, -1, 0.9], [0.87, 1, 1], [0.92, -1, 0.9]]) { const z = s * (R * 0.6), e: Vec3 = [x + R * 0.3, h * v + W * 1.5 * l, trunk(z, s * W * 1.25 * l)]; stub([x, h * v, z], e, R * 0.42); for (let i = 0; i < 3; i++) leaf([e[0], e[1] - W * 0.25 * i, e[2]], (s > 0 ? 0 : Math.PI) + s * (0.9 - i * 0.75), W * (1.7 - i * 0.2)) }
      for (const s of [1, -1]) for (const [t, u] of [[0.45, 1], [0.72, -1], [1.03, 1]]) { const at: Vec3 = [x, beam - h * 0.13 * (1 - Math.min(1, t)) ** 2.4 + u * R * 0.5, s * half * t], e: Vec3 = [x + R * 0.2, at[1] + u * W * 1.1, at[2] + s * W * 0.6]; stub(at, e, R * 0.36); for (let i = 0; i < 3; i++) leaf(e, (s > 0 ? 0 : Math.PI) + s * u * (0.3 + i * 0.6), W * 1.45) }
    } else if (form === 'gemmed') {
      const flare = W * 2.1, lip = W * 0.16, body = b('gold')
      const out: P2[] = [[-W, beam - W], [-W * 1.15, h * 0.28], [-flare, 0], [flare, 0], [W * 1.15, h * 0.28], [W, beam - W], [W * 1.15, beam - W * 1.1], [half, beam - flare], [half, beam + flare], [W * 1.15, beam + W * 1.1], [W, beam + W], [flare * 0.95, h], [-flare * 0.95, h], [-W, beam + W], [-W * 1.15, beam + W * 1.1], [-half, beam + flare], [-half, beam - flare], [-W * 1.15, beam - W * 1.1]]
      body.slab(walled(out, []), -T, T, T * 0.25, 1); b('bronze').sweep([...out].reverse().map(([z, v]) => [T, v, z] as Vec3), [1, 0, 0], round(lip, 6), true)
      const stones: Finish[] = ['red', 'azure', 'green'], r = W * 0.34; let n = 0
      // The stones at the ends leave room for his hands between them.
      for (const s of [1, -1]) for (const t of [0.3, 0.45, 0.6, 0.97]) { const z = s * half * t * 0.94, big = t > 0.9; if (big) for (const e of [1, -1]) gem(b(stones[n++ % 3]), b('bronze'), r, T, beam + e * flare * 0.66, z); else gem(b(stones[n++ % 3]), b('bronze'), r, T, t > 0.5 ? beam + W * 0.62 : beam - W * 0.3, z) }
      for (const v of [0.035, 0.105, 0.17, 0.96]) { gem(b(stones[n++ % 3]), b('bronze'), v === 0.035 || v === 0.96 ? r * 1.5 : r, T, h * v, 0); if (v === 0.035 || v === 0.96) for (const e of [1, -1]) gem(b('linen'), b('bronze'), r * 0.55, T, h * v, e * flare * 0.66) }
    } else {
      // Oak, painted blue along the middle and edged with a gilded roll. Each end opens into four leaves round a medallion.
      b(wood).box([-T, 0, -W], [T, h - W * 1.5, W]); b(wood).box([-T, beam - W, -half + W], [T, beam + W, half - W])
      if (!o.metal) { const f = b('azure'), e = T * 1.06; f.box([T * 0.9, W, -W * 0.62], [e, h - W * 2, W * 0.62]); f.box([T * 0.9, beam - W * 0.62, -half + W], [e, beam + W * 0.62, half - W]) }
      const roll = W * 0.14, lines: [P2, P2][] = []
      for (const s of [1, -1]) { lines.push([[W * s, W * 2], [W * s, beam - W]], [[W * s, beam + W], [W * s, h - W * 2]]); for (const e of [1, -1]) lines.push([[s * W, beam + e * W], [s * (half - W), beam + e * W]]) }
      for (const [[z0, y0], [z1, y1]] of lines) gold.sweep([[T, y0, z0], [T, y1, z1]], z0 === z1 ? [0, 0, 1] : [0, 1, 0], round(roll, 6))
      for (const [i, [v, z]] of ([[h - W * 1.9, 0], [beam, half - W * 1.9], [beam, -half + W * 1.9], [W * 1.9, 0]] as P2[]).entries()) {
        for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { disc(gold, W * 1.02, -T, T * 1.25, v + dy * W * 0.95, z + dz * W * 0.95, 18); gold.sweep(around(W * 0.86, v + dy * W * 0.95, z + dz * W * 0.95, 18).map(([, a, e]) => [T * 1.25, a, e] as Vec3), [1, 0, 0], round(W * 0.07, 5), true) }
        disc(b(i % 2 ? 'azure' : 'red'), W * 0.98, T, T * 1.55, v, z, 20); gold.sweep(around(W * 0.98, v, z).map(([, a, e]) => [T * 1.55, a, e] as Vec3), [1, 0, 0], round(W * 0.1, 5), true)
        // A star of eight points for each Evangelist.
        gold.slab(walled(Array.from({ length: 16 }, (_, j): P2 => { const a = (j / 16) * Math.PI * 2, r = W * (j % 2 ? 0.3 : 0.68); return [z + Math.sin(a) * r, v + Math.cos(a) * r] }), []), T * 1.4, T * 1.85, 0, 1)
      }
    }
    // Behind his head, a halo with the cross in it that only he wears.
    if (form === 'gothic' || form === 'gemmed') {
      const [hz, hy] = c.head, cy = foot + (hy + 0.03) * k, cz = -hz * k, r = 0.185 * k, x = T * 1.1
      disc(gold, r, T * 0.9, x + r * 0.05, cy, cz, 40); gold.sweep(around(r * 0.97, cy, cz, 40).map(([, a, e]) => [x + r * 0.05, a, e] as Vec3), [1, 0, 0], round(r * 0.05, 6), true)
      for (const [dy, dz] of [[1, 0], [0, 1], [0, -1]]) b('red').slab(walled(([[0.3, -0.1], [0.9, -0.2], [0.9, 0.2], [0.3, 0.1]] as P2[]).map(([u, w]): P2 => [cz + (dz * u + dy * w) * r, cy + (dy * u + dz * w) * r]), []), x, x + r * 0.09, 0, 1)
    }
    // The slope under his feet.
    const [up, far] = c.rest, w = (c.id === 'reigning' ? 0.19 : 0.085) * k
    b(wood).slabZ(walled([[T * 0.5, foot + up * k], [T + far * k, foot - 0.012 * k], [T + far * k, foot - 0.045 * k], [T * 0.5, foot + (up - 0.12) * k]], []), -w, w, 1)
    title(b(o.metal ? 'gold' : 'linen'), b('dark'), h * 0.875 + (form === 'plain' || form === 'tree' ? 0 : h * 0.005), T, h * 0.011)
  })
}

/** “Jesus of Nazareth, King of the Jews”, by its first letters in Latin. `u` is the width of a stroke's cell. */
function title(board: MeshBuilder, ink: MeshBuilder, y: number, x: number, u: number) {
  const X = x + u * 0.9, H = u * 2.1, W = u * 5.4; board.box([x * 0.9, y - H, -W], [X, y + H, W])
  const s = u * 0.19, t = u * 1.35, bar = (z0: number, y0: number, z1: number, y1: number) => { const l = Math.hypot(z1 - z0, y1 - y0), nz = (-(y1 - y0) / l) * s, ny = ((z1 - z0) / l) * s; ink.slab(walled([[z0 + nz, y + y0 + ny], [z0 - nz, y + y0 - ny], [z1 - nz, y + y1 - ny], [z1 + nz, y + y1 + ny]], []), X - u * 0.05, X + u * 0.1, 0, 1) }
  // Whoever looks at it from the nave has +z on the left, so letters run toward -z.
  const I = (c: number) => bar(c, -t, c, t)
  I(u * 3.9); bar(u * 2.5, -t, u * 2.5, t); bar(u * 2.5, t, u * 0.7, -t); bar(u * 0.7, -t, u * 0.7, t)
  bar(-u * 0.9, -t, -u * 0.9, t); bar(-u * 0.9, t, -u * 2.2, t * 0.9); bar(-u * 2.2, t * 0.95, -u * 2.2, t * 0.1); bar(-u * 2.2, t * 0.05, -u * 0.9, 0); bar(-u * 1.4, 0, -u * 2.4, -t); I(-u * 3.9)
}
