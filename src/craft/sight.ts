import * as THREE from 'three'
import { buildBelfry, atRest } from '../belfry/build'
import { TONES, toneOf } from '../build/stone'
import { flecheOf, within } from '../dome/dome'
import { derive, m } from '../model/params'
import { raise, showing } from './furnish'
import { built, towersOf, type Work } from './work'

/** Ways to look at a church without a graphics card: enough to judge its shape and its colours, though not its light. */
export const SIGHTS = { west: 'From the south-west, outside', front: 'The west front, square on', side: 'The south side, square on', choir: 'From the south-east, behind the altar', nave: 'Standing in the nave, looking east', up: 'Standing at the crossing, looking up', section: 'Cut across the nave', porch: 'From the ground before the west doors', towers: 'The heads of the west towers, close', east: 'From the ground behind the apse', bay: 'One bay of the nave, from the far aisle', altar: 'From the crossing to the high altar', plan: 'The floor from above, with the church cut at the height of the arcade' } as const
export type Sight = keyof typeof SIGHTS
export interface Picture { w: number; h: number; /** Red, green and blue. */ rgb: Uint8Array }
type V3 = [number, number, number]
/** A place to stand and what to look at, in metres: x to the south, y up, z to the west, from the middle of the crossing. */
export interface Eye { from: V3; to: V3; /** How wide the eye opens, in degrees. */ wide?: number; /** Nothing nearer than this is drawn. */ near?: number; /** Which way is up in the picture. */ up?: V3; /** True to see it in the light of indoors, wherever the eye stands. */ inside?: boolean }
/** Rows run from the top. */
export interface Cloth { w: number; h: number; rgba: Uint8Array | Uint8ClampedArray }
/** What only a painter can make: see paint.ts. Without it glass is plain and the niches are empty. */
export interface Paint { glass: (pane: string, turn: number) => Cloth; figures: { pos: ArrayLike<number>; nor: ArrayLike<number>; idx: ArrayLike<number>; rgb: ArrayLike<number>; at: THREE.Matrix4 }[]; walls: { pos: number[]; nor: number[]; uv: number[]; idx: number[]; /** Repeats, as a pavement does. */ tiled: boolean; cloth: () => Cloth }[] }
const TONE: Record<string, V3> = { red: [142, 32, 38], green: [47, 93, 58], violet: [77, 47, 107], azure: [47, 79, 134], flame: [255, 196, 110], limestone: [226, 214, 190], sandstone: [208, 176, 138], granite: [176, 172, 166], milan: [236, 230, 222], brick: [172, 104, 78], tufa: [214, 200, 172], oak: [122, 88, 58], rush: [194, 164, 103], lead: [124, 134, 142], paving: [186, 176, 158], gold: [214, 172, 74], dark: [70, 66, 62], bronze: [126, 98, 58] }

export function see(work: Work, sight: Sight | Eye, w = 900, h = 900, paint?: Paint): Picture {
  const d = built(work), raised = raise(work), b = raised.b, g = derive(d), l = b.plan, top = Math.max(l.towerTop + l.spire, g.wallTop + g.roofRise + m(flecheOf(d)), l.dome?.top ?? 0), mid = (l.west - l.far) / 2, long = l.length
  const far = (from: V3, to: V3, wide: number): { eye: V3; to: V3; fov: number; near: number } => { const k = 2000; const n = Math.hypot(...from); return { eye: [to[0] + (from[0] / n) * k, to[1] + (from[1] / n) * k, to[2] + (from[2] / n) * k], to, fov: (2 * Math.atan(wide / 2 / k) * 180) / Math.PI, near: 1 } }
  const tall = Math.max(top * 1.08, (long * h) / w)
  const cam = typeof sight === 'object' ? { eye: sight.from, to: sight.to, fov: sight.wide ?? 55, near: sight.near ?? 0.3 } : { west: { eye: [long * 1.05, top * 0.3, l.west + long * 0.95] as V3, to: [0, top * 0.46, mid + long * 0.12] as V3, fov: 42, near: 1 }, choir: { eye: [long * 0.6, top * 0.3, -l.far - long * 0.5] as V3, to: [0, top * 0.26, mid - long * 0.1] as V3, fov: 46, near: 1 },
    front: far([0, 0, 1], [0, top * 0.5, 0], top * 1.08), side: far([1, 0, 0], [0, Math.min(top * 0.5, tall * 0.5), mid], tall * 1.04), nave: { eye: [0, 1.7, l.west - 4] as V3, to: [0, g.H * 0.42, -l.east] as V3, fov: 62, near: 0.3 },
    porch: { eye: [14, 1.7, l.west + 42] as V3, to: [0, g.H * 0.45, l.west] as V3, fov: 66, near: 0.5 }, towers: { eye: [40, l.towerTop * 0.9, l.west + 75] as V3, to: [0, l.towerTop + l.spire * 0.3, l.west - 5] as V3, fov: 66, near: 0.5 }, east: { eye: [28, 1.7, -l.far - 62] as V3, to: [0, g.H * 0.62, -l.east] as V3, fov: 64, near: 0.5 },
    bay: { eye: [-3, 1.7, l.corner + g.L * 4] as V3, to: [g.a, g.H * 0.5, l.corner + g.L * 2.5] as V3, fov: 82, near: 0.3 }, altar: { eye: [0, 1.7, l.corner * 0.6] as V3, to: [0, g.H * 0.36, -l.east] as V3, fov: 66, near: 0.3 }, plan: { ...far([0, 1, 0], [0, 0, mid], long * 1.14), near: 2000 - g.arcadeTop * 0.5 },
    up: { eye: [0, 1.7, 4] as V3, to: [0, l.dome?.crown ?? g.H, -2] as V3, fov: 75, near: 0.3 }, section: { ...far([0, 0, 1], [0, g.H * 0.68, 0], g.H * 1.5), near: 2000 - (l.corner + g.L * 1.5) } }[sight]
  const view = new THREE.Matrix4().lookAt(new THREE.Vector3(...cam.eye), new THREE.Vector3(...cam.to), typeof sight === 'object' && sight.up ? new THREE.Vector3(...sight.up) : sight === 'up' || sight === 'plan' || Math.hypot(cam.eye[0] - cam.to[0], cam.eye[2] - cam.to[2]) < 0.05 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0)).setPosition(...cam.eye).invert(), f = h / 2 / Math.tan((cam.fov * Math.PI) / 360)
  const deep = new Float32Array(w * h).fill(Infinity), rgb = new Uint8Array(w * h * 3), sun = new THREE.Vector3(0.62, 0.62, 0.48).normalize(), inside = typeof sight === 'object' ? sight.inside ?? (!!l.dome && within(l.dome, ...cam.eye) || Math.abs(cam.eye[0]) < g.outer && cam.eye[1] < g.H && cam.eye[2] < l.west && cam.eye[2] > -l.far || (Math.abs(cam.eye[2]) < l.corner && Math.abs(cam.eye[0]) < l.south)) : ['nave', 'up', 'bay', 'altar', 'plan'].includes(sight)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 3, t = y / h; rgb[o] = inside ? 205 : 172 + 50 * t; rgb[o + 1] = inside ? 216 : 190 + 38 * t; rgb[o + 2] = inside ? 228 : 210 + 18 * t }
  /** The three corners in hand: x, y, depth and the place on the cloth of each. One triangle is drawn at a time, so they are never made anew. */
  const T = new Float64Array(15), near = cam.near
  const corner = (k: number, x: number, y: number, z: number, u: number, v: number) => { const o = k * 5; T[o] = x; T[o + 1] = y; T[o + 2] = z; T[o + 3] = u; T[o + 4] = v }
  /** True when nothing of the triangle in hand can be seen, which is so for most of them. */
  const gone = () => {
    const a = T[2] > near, b = T[7] > near, c = T[12] > near; if (!a && !b && !c) return true
    if (!a || !b || !c) return false
    const X = w / 2 / f, Y = h / 2 / f, e = 1 + 1e-9
    return (T[0] > T[2] * X * e && T[5] > T[7] * X * e && T[10] > T[12] * X * e) || (T[0] < -T[2] * X * e && T[5] < -T[7] * X * e && T[10] < -T[12] * X * e) || (T[1] > T[2] * Y * e && T[6] > T[7] * Y * e && T[11] > T[12] * Y * e) || (T[1] < -T[2] * Y * e && T[6] < -T[7] * Y * e && T[11] < -T[12] * Y * e)
  }
  const seen = (k: number, p: ArrayLike<number>, i: number, e: ArrayLike<number>, u = 0, v = 0) => { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; corner(k, e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], -(e[2] * x + e[6] * y + e[10] * z + e[14]), u, v) }
  const bells = atRest(buildBelfry(work.belfry, towersOf(work))), eye = view.elements, way = new THREE.Vector3()
  for (let t = 0; t < bells.idx.length; t += 3) {
    for (let k = 0; k < 3; k++) seen(k, bells.pos, bells.idx[t + k], eye)
    if (!gone()) { const i = bells.idx[t]; draw(TONE[TONES[Math.floor(bells.kind[i] / 512)]] ?? TONE.oak, light(way.set(bells.nor[i * 3], bells.nor[i * 3 + 1], bells.nor[i * 3 + 2]))) }
  }
  for (const s of Object.values(b.groups)) for (const [nth, at] of s.at.entries()) {
    const m = new THREE.Matrix4().makeRotationY(at.turn).setPosition(at.x, 0, at.z), turn = new THREE.Matrix3().setFromMatrix4(m), mv = view.clone().multiply(m).elements
    for (const p of s.pieces) {
      const P = p.geometry.attributes.position.array, N = p.geometry.attributes.normal.array, I = p.geometry.index!.array, base: V3 = p.finish === 'glass' ? (inside ? [92, 122, 176] : [58, 74, 96]) : TONE[toneOf(s.d ?? d, p.part, p.finish)] ?? [200, 190, 172], q = new Float32Array(P.length), n = new THREE.Vector3(), U = p.pane && paint ? p.geometry.attributes.uv.array : null, kind = U ? showing(raised.s, p.pane!, (p.turn ?? 0) + (at.pane ?? nth)) : null, cloth = kind ? () => paint!.glass(...kind) : undefined
      for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) q[i + k] = mv[k] * P[i] + mv[4 + k] * P[i + 1] + mv[8 + k] * P[i + 2] + mv[12 + k]
      for (let t = 0; t < I.length; t += 3) {
        for (let k = 0; k < 3; k++) { const i = I[t + k]; corner(k, q[i * 3], q[i * 3 + 1], -q[i * 3 + 2], U ? U[i * 2] : 0, U ? 1 - U[i * 2 + 1] : 0) }
        if (gone()) continue
        const i = I[t] * 3; draw(base, cloth ? (inside ? 1.25 : 0.3) : light(n.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(turn)), cloth)
      }
    }
  }
  for (const f of paint?.figures ?? []) {
    const e = view.clone().multiply(f.at).elements, turn = new THREE.Matrix3().getNormalMatrix(f.at), n = new THREE.Vector3()
    for (let t = 0; t < f.idx.length; t += 3) {
      for (let k = 0; k < 3; k++) seen(k, f.pos, f.idx[t + k], e)
      if (gone()) continue
      const i = f.idx[t] * 3; draw([f.rgb[i], f.rgb[i + 1], f.rgb[i + 2]], light(n.set(f.nor[i], f.nor[i + 1], f.nor[i + 2]).applyMatrix3(turn).normalize()))
    }
  }
  for (const f of paint?.walls ?? []) for (let t = 0; t < f.idx.length; t += 3) {
    for (let k = 0; k < 3; k++) { const i = f.idx[t + k]; seen(k, f.pos, i, eye, f.uv[i * 2], f.uv[i * 2 + 1]) }
    if (gone()) continue
    const i = f.idx[t] * 3; draw([255, 255, 255], light(way.set(f.nor[i], f.nor[i + 1], f.nor[i + 2])) + 0.15, f.cloth, f.tiled)
  }
  function light(n: THREE.Vector3) { return inside ? 0.5 + 0.22 * n.y + 0.2 * Math.abs(n.x) + 0.14 * n.z : 0.42 + 0.5 * Math.max(0, n.dot(sun)) + 0.12 * n.y }
  /** What crosses the near plane is cut there, which is also how the section is made. */
  function draw(base: V3, lit: number, cloth?: () => Cloth, tiled = false) {
    let poly = [0, 5, 10].map(o => [T[o], T[o + 1], T[o + 2], T[o + 3], T[o + 4]])
    if (!poly.every(v => v[2] > near)) {
      const cut: number[][] = []
      for (let k = 0; k < 3; k++) { const u = poly[k], v = poly[(k + 1) % 3]; if (u[2] > near) cut.push(u); if (u[2] > near !== v[2] > near) { const c = (near - u[2]) / (v[2] - u[2]); cut.push(u.map((x, i) => (i === 2 ? near : x + (v[i] - x) * c))) } }
      poly = cut
    }
    const S = poly.map(v => [w / 2 + (v[0] / v[2]) * f, h / 2 - (v[1] / v[2]) * f, 1 / v[2], v[3] / v[2], v[4] / v[2]])
    for (let k = 1; k + 1 < S.length; k++) fill(S[0], S[k], S[k + 1], base, lit, cloth, tiled)
  }
  function fill(a: number[], b: number[], c: number[], base: V3, lit: number, cloth?: () => Cloth, tiled = false) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 1e-6) return
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), x1 = Math.min(w - 1, Math.floor(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), y1 = Math.min(h - 1, Math.floor(Math.max(a[1], b[1], c[1])))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area, t = 1 - u - v; if (u < 0 || v < 0 || t < 0) continue
      const z = 1 / (u * a[2] + v * b[2] + t * c[2]), o = y * w + x; if (z >= deep[o]) continue
      let from: ArrayLike<number> = base, at = 0
      // The cloth is fetched only when some of it is seen.
      if (cloth) { const C = cloth(), on = (q: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((tiled ? q - Math.floor(q) : q) * n))), px = on((u * a[3] + v * b[3] + t * c[3]) * z, C.w), py = on((u * a[4] + v * b[4] + t * c[4]) * z, C.h); from = C.rgba; at = (py * C.w + px) * 4 }
      deep[o] = z; for (let k = 0; k < 3; k++) rgb[o * 3 + k] = Math.min(255, Math.max(0, from[at + k] * lit * 1.12))
    }
  }
  // A line of ink wherever one thing stands clear of what is behind it.
  const ink = rgb.slice(), scale = Math.max(top, g.H) * 0.012
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x, z = deep[o], step = Math.max(...[1, -1, w, -w].map(k => Math.min(deep[o + k], z + 1e3) - z)); if (z < Infinity && step > scale * (inside ? Math.max(0.3, z / 40) : 1)) for (let k = 0; k < 3; k++) ink[o * 3 + k] = rgb[o * 3 + k] * 0.45 }
  return { w, h, rgb: ink }
}
