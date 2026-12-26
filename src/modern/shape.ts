import * as THREE from 'three'
import { merge, type Packed } from '../build/pack'
import { MeshBuilder, type P2, type Vec3 } from '../build/mesh'
import { LAYERS, PARTS, TONES, type SurfaceId, type Tone } from '../build/stone'
import type { Part } from '../build/pieces'
import { archCut, crossingPlan, fin, glassy, hallLine, overhang, spire, trees } from './analyse'
import type { ModernDesign } from './design'
import type { Tree } from './form'
import type { ModernId } from './materials'
import { interior, plan, wedges } from './members'
import { cage } from './section'
import { MODERN } from './materials'
import { SPIRE_TUBES, spireTube, towerWidthAt } from './tower'

/** A set of parts and every place it stands: moved to (x, z) after a turn about the vertical. */
export interface ModernSet { name: string; stone: Packed; glass: Packed; at: { x: number; z: number; turn: number }[] }
export interface ModernShape { sets: ModernSet[]; interior: ReturnType<typeof interior> }
type Piece = { b: MeshBuilder; part: Part; surface: SurfaceId; tone: Tone }

const kind = (p: Piece) => PARTS.indexOf(p.part) + 32 * LAYERS.indexOf(p.surface) + 512 * TONES.indexOf(p.tone)
const steel = (id: ModernId) => MODERN[id].kind === 'steel'
/** Steel is painted white, so that it gives back the light. */
const toneOf = (id: ModernId): Tone => (id === 'glulam' ? 'oak' : id === 'porphyry' ? 'porphyry' : id === 'sandstone' ? 'sandstone' : steel(id) ? 'linen' : id === 'basalt' || id === 'granite' ? 'lead' : 'limestone')
const skin = (id: ModernId): SurfaceId => (id === 'glulam' ? 'oak' : steel(id) ? 'web' : 'dressed')

/**
 * Gaudí's double-twisted column. A star is turned one way and the other as it rises, and only the stone inside both is
 * kept. Then the pair is turned again by half as much over half the height, which doubles the edges, and again: the
 * column starts as a star and ends nearly round. The first turn takes 12/21 of the shaft, the next 6/21 and the last 3/21.
 */
export function twistedRadius(points: number, angle: number, share: number) {
  const star = (a: number) => 1 + 0.2 * (0.5 + 0.5 * Math.cos(points * a)) ** 1.4, full = Math.PI / points
  const turns = [Math.min(1, share / (12 / 21)) * full, Math.min(1, Math.max(0, (share - 12 / 21) / (6 / 21))) * (full / 2), Math.min(1, Math.max(0, (share - 18 / 21) / (3 / 21))) * (full / 4)]
  let r = Infinity
  for (let k = 0; k < 8; k++) r = Math.min(r, star(angle + (k & 1 ? turns[0] : -turns[0]) + (k & 2 ? turns[1] : -turns[1]) + (k & 4 ? turns[2] : -turns[2])))
  return r
}

/** A stem from a to b whose outline is `size(share, angle)`; angles are kept level, so that flutes run true. */
function stem(m: MeshBuilder, a: Vec3, b: Vec3, seg: number, rings: number, size: (s: number, t: number) => number) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length() || 1; d.normalize()
  const u = new THREE.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), w = new THREE.Vector3().crossVectors(u, d)
  const wide = Math.max(size(0, 0), 0.05)
  m.surface(seg, rings, (p, v) => {
    const t = p * 2 * Math.PI, r = size(v, t), c = Math.cos(t) * r, s = Math.sin(t) * r
    return [a[0] + d.x * len * v + u.x * c + w.x * s, a[1] + d.y * len * v + u.y * c + w.y * s, a[2] + d.z * len * v + u.z * c + w.z * s]
  }, (p, v) => [p * 2 * Math.PI * wide, a[1] + v * len], true)
}
/** The swelling where a stem divides, which hides the many cuts of the branches. */
function knot(m: MeshBuilder, at: Vec3, r: number, tall: number, seg = 20) {
  m.surface(seg, 10, (p, v) => { const t = p * 2 * Math.PI, f = (v - 0.5) * Math.PI * 0.98, c = Math.cos(f) * r; return [at[0] + Math.cos(t) * c, at[1] + Math.sin(f) * tall, at[2] - Math.sin(t) * c] }, (p, v) => [p * 6 * r, v * 2 * tall])
}

/** A plain steel tube. */
const tube = (m: MeshBuilder, a: Vec3, b: Vec3, r: number, seg = 6, r1 = r) => stem(m, a, b, seg, 1, s => r + (r1 - r) * s)

function growTree(m: MeshBuilder, t: Tree, points: number, put: (x: number, z: number) => [number, number]) {
  const last = Math.max(...t.knots.map(k => k.level)), at = t.knots.map((k): Vec3 => { const [x, z] = put(k.x, k.z); return [x, k.y, z] })
  t.knots.forEach((k, i) => {
    if (k.parent < 0) return
    const r = k.diameter / 2, a = at[k.parent], b = at[i]
    if (!points) {
      // Steel: round tubes that meet in cast knots.
      const trunk = k.level === 1
      stem(m, a, b, trunk ? 28 : k.level === 2 ? 16 : 10, 1, () => r)
      if (k.level < last) knot(m, b, r * 1.12, r * 1.3, trunk ? 24 : 12)
      return
    }
    if (k.level === 1) {
      // The foot stands a tenth of its points in metres high, splayed like a root.
      const foot = Math.min(0.1 * points, k.y * 0.06)
      stem(m, a, b, points * 10, 44, (s, q) => r * twistedRadius(points, q, s) * (1 + 0.16 * Math.max(0, 1 - (s * k.y) / foot) ** 2))
      knot(m, b, r * 1.5, r * 2.5, 28)
    } else {
      const far = k.level === last
      const fine = k.level === 2
      stem(m, a, b, far ? 8 : fine ? Math.max(4, Math.round(points / 2)) * 6 : 14, far ? 4 : fine ? 12 : 5, (s, q) => r * (far ? 1 + 0.55 * Math.max(0, (s - 0.8) / 0.2) ** 2 : twistedRadius(Math.max(4, Math.round(points / 2)), q, s)))
      if (!far) knot(m, b, r * 1.45, r * 2.2, fine ? 16 : 10)
    }
  })
}

/**
 * Hyperboloid vault over a grid of branch tips. Between every four tips a hyperboloid opens upwards to a ring of sky;
 * where neighbours meet they leave the folds that run down to the branches.
 */
function vault(stone: MeshBuilder, glass: MeshBuilder, back: MeshBuilder, tipsX: number[], tipsZ: number[], edges: { x0: number; x1: number; z0: number; z1: number }, y: number, bow: number, neck: number, mirror: boolean, put: (x: number, z: number) => [number, number], cap: number, bar = 0) {
  const centres = (t: number[], lo: number, hi: number, openLo: boolean, openHi: boolean) => { const s = [...t].sort((a, b) => a - b); return [{ c: lo, lo: 0, hi: s[0] - lo, sky: openLo }, ...s.slice(1).map((v, i) => ({ c: (v + s[i]) / 2, lo: (v - s[i]) / 2, hi: (v - s[i]) / 2, sky: true })), { c: hi, lo: hi - s[s.length - 1], hi: 0, sky: openHi }] }
  const xs = centres(tipsX, edges.x0, edges.x1, mirror, false), zs = centres(tipsZ, edges.z0, edges.z1, true, true), a = Math.min(0.85, Math.max(0.08, neck)), steep = Math.sqrt(2 / (a * a) - 1)
  // Many small cells need fewer triangles each: they hang far overhead.
  const rays = tipsX.length > 5 ? 3 : 6, m = rays * 2
  for (const X of xs) for (const Z of zs) {
    const wide = Math.max(X.lo, X.hi, 0.2) + Math.max(Z.lo, Z.hi, 0.2), rise = bow * wide, sky = X.sky && Z.sky
    const height = (r: number) => y + rise * (1 - Math.sqrt(Math.max(0, (r * r) / (a * a) - 1)) / steep)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const hx = sx < 0 ? X.lo : X.hi, hz = sz < 0 ? Z.lo : Z.hi
      if (hx < 1e-4 || hz < 1e-4) continue
      const spot = (q: number, r: number): Vec3 => {
        // q runs a quarter turn; r from the ring of the neck out to the square between the tips.
        const t = (q * Math.PI) / 2, edge = 1 / Math.max(Math.cos(t), Math.sin(t)), s = a + (edge - a) * r
        // Straight rays, alternately raised and sunk like a star, dying out at the folds.
        const ray = 0.05 * rise * Math.sin(Math.PI * Math.min(1, r * 1.02)) * (Math.abs(((q * rays) % 1) - 0.5) * 4 - 1)
        const [x, z] = put(X.c + sx * hx * s * Math.cos(t), Z.c + sz * hz * s * Math.sin(t))
        return [x, height(s) + ray, z]
      }
      const turned = sx * sz > 0
      if (bar) {
        // Glass on straight bars: rays from the crown of each cell to the folds, and a bar along each fold.
        glass.surface(m, 4, spot, (q, r) => [q * wide, r * wide], turned)
        const run = (at: (t: number) => Vec3, n: number, r: number) => { for (let i = 0; i < n; i++) tube(stone, at(i / n), at((i + 1) / n), r, 4) }
        for (const q of [0, 0.5, 1]) if (q === 0.5 || (q ? sx > 0 || X.hi < 1e-4 : sz > 0 || Z.hi < 1e-4)) run(t => spot(q, t), 4, bar)
        run(t => spot(t, 0), 4, bar); run(t => spot(t, 1), 2, bar * 1.3)
      } else {
      stone.surface(m, rays + 3, spot, (q, r) => [q * wide, r * wide], turned)
      back.surface(rays, 3, (q, r) => { const p = spot(q, r); return [p[0], p[1] + cap, p[2]] }, (q, r) => [q * wide, r * wide], !turned)
      }
      // The rim of the opening, and its pane of sky; a closed one ends in a boss.
      const ring = (q: number, h: number): Vec3 => { const t = (q * Math.PI) / 2, [x, z] = put(X.c + sx * hx * a * Math.cos(t), Z.c + sz * hz * a * Math.sin(t)); return [x, y + rise + h, z] }
      if (!bar) stone.surface(m, 1, (q, h) => ring(q, h * cap * 1.6), (q, h) => [q * a * wide, h * cap], !turned)
      const mid = put(X.c, Z.c);
      (sky || bar ? glass : stone).surface(m, 1, (q, h) => { const p = ring(q, bar ? 0 : cap * (sky ? 1.2 : 0.2)); return [mid[0] + (p[0] - mid[0]) * h, p[1], mid[1] + (p[2] - mid[1]) * h] }, (q, h) => [q, h], !turned)
    }
  }
}

interface Hole { x: number; y: number; rx: number; ry: number; /** A pointed arch instead of an oval. */ sharp?: boolean }
/** The outline of an opening, once round for a turn from 0 to 1. */
function rim(e: Hole, turn: number): P2 {
  const t = turn * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t)
  if (!e.sharp) return [e.x + c * e.rx, e.y + s * e.ry]
  // Up one side, over two arcs struck from the opposite springings, and down the other.
  const rise = Math.min(e.ry * 1.6, Math.sqrt(3) * e.rx), spring = e.y + e.ry - rise, foot = e.y - e.ry
  if (turn < 0.5) { const side = turn < 0.25 ? 1 : -1, u = (turn < 0.25 ? turn : 0.5 - turn) * 4, a = (u * Math.PI) / 3; return [e.x + side * e.rx * (2 * Math.cos(a) - 1), spring + (rise * Math.sin(a)) / Math.sin(Math.PI / 3)] }
  const u = (turn - 0.5) * 2
  return u < 1 / 3 ? [e.x - e.rx, spring + (foot - spring) * u * 3] : u < 2 / 3 ? [e.x + e.rx * (u * 6 - 3), foot] : [e.x + e.rx, foot + (spring - foot) * (u * 3 - 2)]
}
/** A Gothic light: two sharp lancets under a small oval, stacked where the wall is tall. */
function lancets(w: number, h: number): Hole[] {
  const n = Math.max(1, Math.round(w / Math.max(2.4, h * 0.3))), s = w / n, out: Hole[] = []
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + s * (i + 0.5), eye = s * 0.17, long = h * 0.9 - 2 * eye - s * 0.1
    for (const k of [-1, 1]) out.push({ x: x + k * s * 0.205, y: h * 0.04 + long / 2, rx: s * 0.17, ry: long / 2, sharp: true })
    out.push({ x, y: h * 0.04 + long + eye * 0.75, rx: eye, ry: eye })
  }
  return out
}
/** Openings of a tall wall: a long light, with round eyes above it, as in the clerestory of the Sagrada Família. */
function eyes(w: number, h: number): Hole[] {
  const n = Math.max(1, Math.round(w / Math.max(2.2, h * 0.3))), s = w / n, out: Hole[] = []
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + s * (i + 0.5)
    let y = h * 0.06
    const long = Math.min(h * 0.55, s * 3.2)
    out.push({ x, y: y + long / 2, rx: s * 0.36, ry: long / 2 }); y += long + s * 0.12
    while (y + s * 0.5 < h * 0.98) { const r = Math.min(s * 0.36, (h * 0.98 - y) / 2); out.push({ x, y: y + r, rx: r, ry: r }); y += 2 * r + s * 0.14 }
  }
  return out
}
/** An upright wall in a plane: along runs left to right as seen from inside. */
function wall(stone: MeshBuilder, glass: MeshBuilder, w: number, y0: number, y1: number, thick: number, put: (s: number, y: number, t: number) => Vec3, holes = eyes(w, y1 - y0), gable = 0) {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, y1 - y0), ...Array.from({ length: gable ? 23 : 0 }, (_, i) => { const u = 1 - (i + 1) / 12; return new THREE.Vector2((u * w) / 2, y1 - y0 + gable * (1 - u * u)) }), new THREE.Vector2(-w / 2, y1 - y0)])
  for (const e of holes) { shape.holes.push(new THREE.Path(Array.from({ length: 36 }, (_, i) => new THREE.Vector2(...rim(e, 1 - i / 36))))) }
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, curveSegments: 20, bevelEnabled: false }), o = put(0, 0, 0), X = put(1, 0, 0), T = put(0, 0, 1)
  const ax: Vec3 = [X[0] - o[0], 0, X[2] - o[2]], at: Vec3 = [T[0] - o[0], 0, T[2] - o[2]]
  // Keep the triangles facing outwards whichever way the wall is laid.
  if (ax[0] * at[2] - ax[2] * at[0] < 0) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { P.setZ(i, thick - P.getZ(i)); N.setZ(i, -N.getZ(i)) } }
  stone.addGeometry(g, (s, y, t) => put(s, y0 + y, t), (s, y, t) => [ax[0] * s + at[0] * t, y, ax[2] * s + at[2] * t])
  for (const e of holes) { const at = (q: number, r: number): P2 => { const [x, y] = rim(e, q); return [e.x + (x - e.x) * r, y0 + e.y + (y - e.y) * r] }; glass.surface(36, 1, (q, r) => put(...at(q, r), thick / 2), at) }
}

/** A parabolic spirelet with a twisted shaft and a knop, for the corners of the walls. */
function pinnacle(m: MeshBuilder, x: number, z: number, y0: number, y1: number, r: number, tall: number) {
  stem(m, [x, y0, z], [x, y1, z], 24, 2, () => r)
  stem(m, [x, y1, z], [x, y1 + tall, z], 32, 14, (s, t) => r * (1 - s * s * 0.92) * (1 + 0.12 * Math.cos(8 * t + s * 5)))
  knot(m, [x, y1 + tall + r * 0.3, z], r * 0.5, r * 0.6, 12)
}

/** How far a flyer's soffit drops at its ends, as a share of its reach. */
const DIP = 0.13
/** A flyer: a straight coping over a flat arch, from the wall at (x0, y0) down to its pier at (x1, y1). */
function flyer(m: MeshBuilder, x0: number, y0: number, x1: number, y1: number, z: number, w: number, deep: number) {
  const dip = (x1 - x0) * DIP, top = (u: number) => y0 + (y1 - y0) * u, low = (u: number) => top(u) - deep - dip * (1 - Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)))
  const at = (u: number, y: number, s: number): Vec3 => [x0 + (x1 - x0) * u, y, z + s * w / 2]
  m.surface(16, 1, (u, v) => at(u, top(u), 1 - 2 * v), (u, v) => [u * (x1 - x0), v * w]); m.surface(16, 1, (u, v) => at(u, low(u), 2 * v - 1), (u, v) => [u * (x1 - x0), v * w])
  for (const s of [1, -1]) m.surface(16, 2, (u, v) => at(u, low(u) + (top(u) - low(u)) * v, s), (u, v) => [u * (x1 - x0), v * deep], s < 0)
}
/** The precast buttress: a pier in three set-offs with its spirelet, and two flyers to the wall. Hollow, and idle. */
function buttress(m: MeshBuilder, d: ModernDesign, inner: number, outer: number, roof: number, z: number) {
  const g = fin(d), mid = outer + g.deep / 2
  for (let i = 0; i < 3; i++) { const y0 = (g.high * i) / 3, y1 = (g.high * (i + 1)) / 3, k = 1 - i * 0.13, x1 = outer + g.deep * k; m.box([outer, y0, z - (g.w * k) / 2], [x1, y1, z + (g.w * k) / 2], i > 0); if (i < 2) m.frustum([(outer + x1) / 2, z], [(x1 - outer) / 2, (g.w * k) / 2 + 0.001], y1, [(g.deep * (k - 0.13)) / 2, (g.w * (k - 0.13)) / 2], y1 + g.w * 0.4, [outer + (g.deep * (k - 0.13)) / 2, z]) }
  m.frustum([mid - g.deep * 0.13, z], [g.deep * 0.37, g.w * 0.37], g.high, [0.02, 0.02], g.high + d.bayLength * 0.75)
  // Both clear the aisle's roof; where there is no room for two, one is enough.
  const reach = outer - inner, low = roof + g.arm + reach * DIP + 0.2, high = Math.max(low, g.high * 0.98), up = (y: number) => Math.min(d.height, y + reach * 0.45)
  for (const y of high - low > g.arm * 1.5 ? [low, high] : [high]) flyer(m, inner, up(y), outer + 0.05, y, z, g.w * 0.7, g.arm)
}

const both = (at: { x: number; z: number; turn: number }[]) => at.flatMap(p => [p, { ...p, turn: p.turn + Math.PI }])

/** The whole church as sets of ready triangles in the same packing as the Gothic bay, for the same stone material. */
export function buildModern(d: ModernDesign): ModernShape {
  const sets: ModernSet[] = [], p = plan(d), L = d.bayLength, f = d.naveSpan / 2
  const add = (name: string, at: ModernSet['at'], fill: (piece: (part: Part, surface: SurfaceId, tone: Tone) => MeshBuilder, glass: MeshBuilder) => void) => {
    if (!at.length) return
    const pieces: Piece[] = [], glass = new MeshBuilder()
    fill((part, surface, tone) => { const b = new MeshBuilder(); pieces.push({ b, part, surface, tone }); return b }, glass)
    const g = glass.build()
    sets.push({ name, at, stone: merge(pieces.filter(q => q.b.count).map(q => ({ g: q.b.build(), kind: kind(q) }))), glass: glass.count ? merge([{ g, kind: 0 }]) : { pos: new Float32Array(), nor: new Float32Array(), uv: new Float32Array(), kind: new Float32Array(), idx: new Uint32Array() } })
  }
  const floor = (b: MeshBuilder, x0: number, x1: number, z0: number, z1: number) => b.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0])

  if (d.structure === 'hall') {
    const line = hallLine(d), rise = line[line.length >> 1][1], n = line.length - 1, tone = toneOf(d.archMaterial), at = p.rows.map(r => ({ x: 0, z: r.z, turn: 0 }))
    const spot = (u: number) => { const i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i, [x0, y0] = line[i], [x1, y1] = line[i + 1]; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as P2 }
    const out = (u: number): P2 => { const a = spot(Math.max(0, u - 0.004)), b = spot(Math.min(1, u + 0.004)), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }
    add('arches', [...at.map(q => ({ ...q, z: q.z - L / 2 })), { x: 0, z: p.west, turn: 0 }], piece => {
      const m = piece('vault', skin(d.archMaterial), tone)
      if (steel(d.archMaterial)) {
        // Four tubes laced on every face. Each bay of the lacing is as long as the truss is deep.
        let u = 0, i = 0
        const long = line.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - line[k][0], q[1] - line[k][1]), 0), corners = (u: number) => { const [x, y] = spot(u), o = out(u), c = archCut(d, y / rise), r = c.tube! / 2, a = c.d / 2 - r, b = c.b / 2 - r; return { r, panel: c.panel!, at: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]): Vec3 => [x + o[0] * a * p, Math.max(0, y + o[1] * a * p), b * q]) } }
        let a = corners(0)
        while (u < 1 - 1e-6) {
          u = Math.min(1, u + a.panel / long); if (1 - u < (a.panel / long) * 0.4) u = 1
          const b = corners(u)
          for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; tube(m, a.at[k], b.at[k], a.r, 8, b.r); tube(m, b.at[k], b.at[j], b.r / 2, 5); tube(m, i % 2 ? a.at[k] : a.at[j], i % 2 ? b.at[j] : b.at[k], a.r / 2, 5) }
          a = b; i++
        }
        return
      }
      // Four faces, their edges drawn in to a lens towards the crown so that the light slides around them.
      const face = (from: P2, to: P2) => m.surface(72, 3, (u, v) => {
        const [x, y] = spot(u), o = out(u), c = archCut(d, y / rise), a = from[0] + (to[0] - from[0]) * v, b = from[1] + (to[1] - from[1]) * v
        return [x + (o[0] * a * c.d) / 2, y + (o[1] * a * c.d) / 2, (b * c.b * (a < 0 ? 0.45 : 1)) / 2]
      }, (u, v) => [v * 2, u * n])
      face([-1, -1], [-1, 1]); face([-1, 1], [1, 1]); face([1, 1], [1, -1]); face([1, -1], [-1, -1])
    })
    add('shells', at, (piece, glass) => {
      const shell = (b: MeshBuilder, lift: number, v0: number, v1: number, flip: boolean) => b.surface(80, 8, over(lift, v0, v1), (u, v) => [u * rise * 2, v * L], flip)
      const over = (lift: number, v0: number, v1: number) => (u: number, v: number): Vec3 => {
        const [x, y] = spot(u), o = out(u), c = archCut(d, y / rise), q = v0 + (v1 - v0) * v, e = c.d / 2 + d.vaultBow * L * (1 - (2 * q - 1) ** 2) * Math.min(1, 6 * Math.min(u, 1 - u)) + lift
        return [x + o[0] * e, Math.max(0, y + o[1] * e) * (u <= 0 || u >= 1 ? 0 : 1), (q - 0.5) * L]
      }
      if (glassy(d)) {
        const m = piece('vault', 'web', 'linen'), at = over(0, 0, 1), r = d.vaultThickness / 2.5, nu = 80, nv = Math.max(2, Math.min(10, Math.round(L / d.paneWidth)))
        shell(glass, r, 0, 1, false)
        for (let i = 0; i < nu; i++) for (let j = 0; j <= nv; j++) { if (j < nv) tube(m, at(i / nu, j / nv), at((i + 1) / nu, j / nv), r, 4); if (i && j) tube(m, at(i / nu, (j - 1) / nv), at(i / nu, j / nv), r, 4) }
        floor(piece('floor', 'paving', 'paving'), -f - d.archFoot, f + d.archFoot, -L / 2, L / 2)
        return
      }
      const m = piece('vault', 'web', 'limestone'), back = piece('roof', 'lead', 'lead')
      // Between two shells a blade of glass runs from the floor over the crown and down again.
      const slit = Math.min(0.4, Math.max(0, d.skylight) / 2)
      shell(m, 0, 0, 0.5 - slit / 2, false); shell(m, 0, 0.5 + slit / 2, 1, false); shell(back, d.vaultThickness, 0, 0.5 - slit / 2, true); shell(back, d.vaultThickness, 0.5 + slit / 2, 1, true)
      if (slit > 0.01) shell(glass, d.vaultThickness / 2, 0.5 - slit / 2, 0.5 + slit / 2, false)
      floor(piece('floor', 'paving', 'paving'), -f - d.archFoot, f + d.archFoot, -L / 2, L / 2)
    })
    add('ends', [{ x: 0, z: p.west, turn: 0 }, { x: 0, z: p.east, turn: Math.PI }], (piece, glass) => {
      const m = piece('window', skin(d.archMaterial), tone), count = Math.max(4, Math.round(d.naveSpan / Math.max(2.5, d.naveSpan / 24)))
      for (let i = 1; i < count; i++) { const [x, y] = spot(i / count), w = Math.max(0.12, y / 110); m.box([x - w / 2, 0, -w], [x + w / 2, y, w]) }
      glass.surface(80, 1, (u, v) => { const [x, y] = spot(u); return [x, y * v, 0] }, (u, v) => { const [x, y] = spot(u); return [x, y * v] })
    })
    return { sets, interior: interior(d) }
  }

  const { nave, aisle } = trees(d), over = f + overhang(d), tone = toneOf(d.columnMaterial), points = steel(d.columnMaterial) ? 0 : Math.max(4, Math.round(d.points)), bar = glassy(d) ? d.vaultThickness / 2.5 : 0, vaultSkin: [Part, SurfaceId, Tone] = bar ? ['vault', 'web', 'linen'] : ['vault', 'dressed', 'limestone'], dressed = d.ornament !== 'none', gothic = d.ornament === 'gothic', cap = Math.max(0.12, d.vaultThickness), thick = Math.max(0.35, d.height / 90)
  const topOf = (t: Tree) => { const last = Math.max(...t.knots.map(k => k.level)), u = (v: number[]) => [...new Set(v.map(x => Math.round(x * 1e4) / 1e4))]; const tips = t.knots.filter(k => k.level === last); return { x: u(tips.map(k => k.x)), z: u(tips.map(k => k.z)) } }
  const legs = d.towerHeight ? crossingPlan(d) : crossingPlan({ ...d, crossingColumns: 4 }), taken = (x: number, z: number) => legs.some(l => Math.hypot(l[0] - x, l[1] - z) < 0.5)
  const flat = (x: number, z: number): [number, number] => [x, z], ends = { z0: -L / 2, z1: L / 2 }
  const spots = p.rows.map(r => ({ x: r.x, z: r.z, turn: r.turn })), columnsAt = (q: ModernSet['at'], foot: number) => both(q).filter(s => !taken(s.x + foot * Math.cos(s.turn), s.z - foot * Math.sin(s.turn)))
  add('nave trees', columnsAt(spots, f), piece => growTree(piece('pier', skin(d.columnMaterial), tone), nave, points, flat))
  add('nave vault', both(spots), (piece, glass) => {
    const t = topOf(nave)
    vault(piece(...vaultSkin), glass, piece('roof', 'lead', 'lead'), t.x, t.z, { x0: 0, x1: over, ...ends }, d.height, d.vaultBow, d.skylight, true, flat, cap, bar)
    floor(piece('floor', 'paving', 'paving'), 0, over, -L / 2, L / 2)
  })
  const naveTop = d.height + d.vaultBow * L * 0.5 + cap
  // Over each bay a parabolic gable with an eye, and a spirelet between them.
  const gable = dressed ? L * 0.55 : 0, spike = L * 0.75, crowned = (w: number, h: number, g: number): Hole[] => [...(gothic ? lancets : eyes)(w, h), ...(g ? [{ x: 0, y: h + g * 0.42, rx: g * 0.24, ry: g * 0.24 }] : [])]
  const side = (y0: number) => (piece: Parameters<Parameters<typeof add>[2]>[0], glass: MeshBuilder) => {
    wall(piece('window', 'dressed', 'limestone'), glass, L, y0, naveTop, thick, (s, y, t) => [over + t, y, s], crowned(L, naveTop - y0, gable), gable)
    if (dressed) pinnacle(piece('buttress', 'dressed', 'limestone'), over + thick * 1.35, L / 2, y0, naveTop, thick * 1.1, spike)
  }
  add('clerestory', both(p.rows.filter(r => !r.open)), side(d.aisleHeight))
  add('tall walls', both(p.rows.filter(r => r.open)), side(0))
  if (aisle) {
    const rows = p.rows.filter(r => r.aisles).map(r => ({ x: 0, z: r.z, turn: 0 })), edge = f + 2 * d.aisleSpan
    add('aisle trees', columnsAt(rows, f + d.aisleSpan), piece => growTree(piece('aisle', skin(d.columnMaterial), points ? 'sandstone' : tone), aisle, points && Math.max(4, points - 2), flat))
    add('aisle vault', both(rows), (piece, glass) => {
      const t = topOf(aisle)
      vault(piece('aisle', vaultSkin[1], vaultSkin[2]), glass, piece('roof', 'lead', 'lead'), t.x, t.z, { x0: f, x1: edge, ...ends }, d.aisleHeight, d.vaultBow, d.skylight, false, flat, cap, bar)
      floor(piece('floor', 'paving', 'paving'), over, edge, -L / 2, L / 2)
      const h = d.aisleHeight + d.vaultBow * L * 0.5 + cap
      wall(piece('wall', 'dressed', 'limestone'), glass, L, 0, h, thick, (s, y, q) => [edge + q, y, s], crowned(L, h, gable * 0.8), gable * 0.8)
      if (gothic) buttress(piece('buttress', 'dressed', 'limestone'), d, over + thick, edge + thick, h, L / 2)
      else if (dressed) pinnacle(piece('buttress', 'dressed', 'limestone'), edge + thick * 1.35, L / 2, 0, h, thick * 1.1, spike * 0.8)
    })
    // Close the gap beside the transept, and the aisles' ends.
    add('aisle ends', [{ x: 0, z: p.west, turn: 0 }, { x: 0, z: p.east, turn: Math.PI }], (piece, glass) => { for (const s of [1, -1]) wall(piece('wall', 'dressed', 'limestone'), glass, edge - over, 0, d.aisleHeight + d.vaultBow * L * 0.5 + cap, thick, (x, y, t) => [s * (over + edge) / 2 + x, y, t], (gothic ? lancets : eyes)(edge - over, d.aisleHeight + d.vaultBow * L * 0.5 + cap)) })
    // The aisle may end in the middle of a bay of the transept. Beyond its edge that bay has a wall of its own down to the ground.
    const past = p.c + L * Math.ceil((edge - p.c) / L - 1e-6), low = d.aisleHeight
    if (past - edge > 0.05 && past <= p.reach + 1e-6) add('transept returns', [0, Math.PI].map(turn => ({ x: 0, z: 0, turn })), (piece, glass) => { for (const s of [1, -1]) wall(piece('wall', 'dressed', 'limestone'), glass, past - edge, 0, low, thick, (x, y, t) => [(past + edge) / 2 + x, y, s * (over + t)], (gothic ? lancets : eyes)(past - edge, low)) })
    const strip = L / 2 - overhang(d)
    if (strip > 0.05) add('aisle strips', [0, Math.PI].map(turn => ({ x: 0, z: 0, turn })), piece => { const m = piece('aisle', 'dressed', 'limestone'), g = piece('floor', 'paving', 'paving'); for (const s of [1, -1]) { const [a, b] = s > 0 ? [over, p.c] : [-p.c, -over]; m.box([p.c - 0.01, d.aisleHeight, a], [edge, d.aisleHeight + cap, b]); floor(g, p.c, edge, a, b) } })
  }

  const front = (piece: Parameters<Parameters<typeof add>[2]>[0], glass: MeshBuilder, doors: boolean) => {
    const w = 2 * over, R = w * 0.3, holes = [{ x: 0, y: naveTop - R * 1.35, rx: R, ry: R }], petals = 12
    // A rose of twelve about one, over three doors; or tall lights where there is no door.
    const rose: Hole[] = [{ ...holes[0], rx: R * 0.3, ry: R * 0.3 }]
    for (let i = 0; i < petals; i++) { const a = ((i + 0.5) / petals) * 2 * Math.PI; rose.push({ x: Math.cos(a) * R * 0.66, y: holes[0].y + Math.sin(a) * R * 0.66, rx: R * 0.15, ry: R * 0.15 }) }
    const below = holes[0].y - R * 1.1, foot = doors ? w * 0.42 : below * 0.04
    for (let i = 0; i < 5; i++) { const h = (below - foot) * (1 - 0.09 * Math.abs(i - 2)) * 0.94; if (h > 1) rose.push({ x: ((i - 2) * w) / 5.6, y: foot + h / 2, rx: w / 15, ry: h / 2, sharp: gothic }) }
    if (doors) for (const i of [-1, 0, 1]) { const h = w * (i ? 0.27 : 0.36); rose.push({ x: i * w * 0.31, y: h / 2 + 0.02, rx: w * (i ? 0.1 : 0.13), ry: h / 2, sharp: gothic }) }
    wall(piece('wall', 'dressed', 'limestone'), glass, w, 0, naveTop, thick * 1.5, (x, y, t) => [x, y, t], dressed ? [...rose, { x: 0, y: naveTop + w * 0.17, rx: w * 0.08, ry: w * 0.08 }] : rose, dressed ? w * 0.42 : 0)
    if (!dressed) return
    const m = piece('buttress', 'dressed', 'limestone')
    for (const s of [1, -1]) pinnacle(m, s * over, thick * 2.4, 0, naveTop, thick * 2.2, w * 0.7)
  }
  add('west front', [{ x: 0, z: p.west, turn: 0 }], (piece, glass) => front(piece, glass, true))
  if (p.reach > p.c) add('transept fronts', [{ x: p.reach, z: 0, turn: Math.PI / 2 }, { x: -p.reach, z: 0, turn: -Math.PI / 2 }], (piece, glass) => front(piece, glass, false))
  if (d.apse === 'round') {
    const n = wedges(d), turn = Math.PI / n
    add('apse', Array.from({ length: n }, (_, i) => ({ x: 0, z: p.east, turn: Math.PI - (i + 0.5) * turn })), (piece, glass) => {
      const bend = (x: number, z: number): [number, number] => { const w = (z / L) * turn; return [x * Math.cos(w), x * Math.sin(w)] }, t = topOf(nave)
      growTree(piece('pier', skin(d.columnMaterial), tone), nave, points, bend)
      vault(piece(...vaultSkin), glass, piece('roof', 'lead', 'lead'), t.x, t.z, { x0: 0, x1: over, ...ends }, d.height, d.vaultBow, d.skylight, true, bend, cap, bar)
      const w = 2 * over * Math.sin(turn / 2), r = over * Math.cos(turn / 2), a = bend(over, -L / 2), b = bend(over, L / 2)
      wall(piece('window', 'dressed', 'limestone'), glass, w, 0, naveTop, thick, (s, y, q) => [r + q, y, s], crowned(w, naveTop, gable), gable)
      if (dressed) pinnacle(piece('buttress', 'dressed', 'limestone'), b[0] * 1.01, b[1] * 1.01, 0, naveTop, thick * 1.1, spike)
      piece('floor', 'paving', 'paving').quad([0, 0, 0], [b[0], 0, b[1]], [a[0], 0, a[1]], [0, 0, 0])
    })
  } else add('east wall', [{ x: 0, z: p.east, turn: Math.PI }], (piece, glass) => front(piece, glass, false))

  // The crossing: four great columns, or twelve, under one hyperboloid that rises a third higher than the nave.
  const top = d.height * 4 / 3, c = p.c, legR = (d.towerHeight ? d.crossingDiameter : Math.max(d.columnDiameter, d.crossingDiameter)) / 2
  // Under a tower they go on through the roof to carry it. Without one they stop inside the thickness of the vault.
  const eye = Math.min(0.5, Math.max(0.16, d.skylight * 0.8)), bellAt = (share: number) => d.height + (top - d.height) * (1 - Math.sqrt(Math.max(0, (share * share) / (eye * eye) - 1)) / Math.sqrt(2 / (eye * eye) - 1))
  const tall = d.towerHeight ? d.towerFrom : bellAt((f * Math.SQRT2) / c) + cap / 2
  add('crossing columns', legs.map(([x, z]) => ({ x, z, turn: 0 })), piece => {
    if (!points) { const m = piece('pier', 'web', tone); stem(m, [0, 0, 0], [0, tall, 0], 36, 1, () => legR); return }
    const m = piece('pier', 'dressed', d.columnMaterial === 'glulam' ? 'oak' : 'porphyry'), h = d.height * Math.min(0.62, d.fork * 1.35), q = points + 4
    stem(m, [0, 0, 0], [0, h, 0], q * 10, 44, (s, t) => legR * twistedRadius(q, t, s) * (1 + 0.16 * Math.max(0, 1 - (s * h) / 1.2) ** 2)); knot(m, [0, h, 0], legR * 1.45, legR * 2.3, 32)
    stem(m, [0, h, 0], [0, tall, 0], q * 6, 28, (s, t) => legR * 0.86 * twistedRadius(q, t, s))
  })
  add('crossing vault', [{ x: 0, z: 0, turn: 0 }], (piece, glass) => {
    const m = piece(...vaultSkin), back = piece('roof', 'lead', 'lead'), a = eye, rise = top - d.height
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const spot = (q: number, r: number): Vec3 => { const t = (q * Math.PI) / 2, edge = 1 / Math.max(Math.cos(t), Math.sin(t)), s = a + (edge - a) * r, ray = 0.022 * rise * Math.sin(Math.PI * r) * (Math.abs(((q * 9) % 1) - 0.5) * 4 - 1); return [sx * c * s * Math.cos(t), bellAt(s) + ray, sz * c * s * Math.sin(t)] }
      if (bar) {
        glass.surface(24, 16, spot, (q, r) => [q * c * 2, r * c], sx * sz > 0)
        for (let i = 0; i <= 9; i++) for (let j = 0; j < 14; j++) tube(m, spot(i / 9, j / 14), spot(i / 9, (j + 1) / 14), bar * 1.5, 5)
        for (let j = 0; j <= 14; j += 1) for (let i = 0; i < 9; i++) tube(m, spot(i / 9, j / 14), spot((i + 1) / 9, j / 14), bar, 4)
        continue
      }
      m.surface(36, 30, spot, (q, r) => [q * c * 2, r * c], sx * sz > 0); back.surface(12, 10, (q, r) => { const v = spot(q, r); return [v[0], v[1] + cap, v[2]] }, (q, r) => [q * c, r * c], sx * sz < 0)
    }
    glass.surface(48, 1, (q, r) => [Math.cos(q * 2 * Math.PI) * a * c * r, top + cap, Math.sin(q * 2 * Math.PI) * a * c * r], (q, r) => [q, r], true)
    floor(piece('floor', 'paving', 'paving'), -c, c, -c, c)
    if (dressed && !d.towerHeight) {
      // With no tower the opening wears an open lantern: eight shafts, a spirelet and a cross. Light still falls through.
      const q = piece('spire', 'dressed', 'limestone'), r = a * c, y0 = top, h = c * 0.55, g = piece('spire', 'web', 'gold'), y1 = y0 + h + c * 1.1, u = c * 0.02
      for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * 2 * Math.PI; tube(q, [Math.cos(t) * r, y0, Math.sin(t) * r], [Math.cos(t) * r, y0 + h, Math.sin(t) * r], r * 0.09, 10) }
      stem(q, [0, y0 + h, 0], [0, y1, 0], 32, 10, (s, t) => Math.max(0.05, r * 1.12 * (1 - s) ** 1.2 * (1 + 0.05 * Math.cos(8 * t))))
      q.surface(32, 1, (p, v) => [Math.cos(p * 2 * Math.PI) * r * 1.17 * v, y0 + h, Math.sin(p * 2 * Math.PI) * r * 1.17 * v], (p, v) => [p, v], true)
      g.box([-u, y1 - u, -u], [u, y1 + 12 * u, u]); g.box([-u, y1 + 7 * u, -4 * u], [u, y1 + 9 * u, 4 * u])
    }
    // Beside the arms' own walls the crossing is a little wider than they are.
    const lap = c - over, y0 = d.aisleSpan > 0 ? d.aisleHeight : 0, y1 = bellAt(Math.hypot(1, over / c)) + cap
    if (lap > 0.01) for (const x of [-1, 1]) for (const z of [-1, 1]) { const q = piece('wall', 'dressed', 'limestone'), s = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)], [a, b] = s(x * over, x * c), [e, g] = s(z * over, z * c), [h, i] = s(x * c, x * (c + thick)), [j, k] = s(z * c, z * (c + thick)); q.box([a, y0, j], [b, y1, k]); q.box([h, y0, e], [i, y1, g]) }
    // Lunettes close the space between this vault and the lower ones around it.
    for (let k = 0; k < 4; k++) { const cs = Math.cos((k * Math.PI) / 2), sn = Math.sin((k * Math.PI) / 2); glass.surface(24, 1, (u, v) => { const s = 2 * u - 1, y = d.height + d.vaultBow * L * 0.3, q = y + (Math.max(y, bellAt(Math.hypot(1, s))) - y) * v; return [cs * c - sn * s * c, q, sn * c + cs * s * c] }, (u, v) => [u * c * 2, v * rise]) }
  })
  if (d.towerHeight > d.towerFrom + 5) add('tower', [{ x: 0, z: 0, turn: 0 }], (piece, glass) => {
    const w = towerWidthAt(d.towerWidth, d.towerTop, spire(d)), H = d.towerHeight - d.towerFrom, m = piece('wall', spire(d) ? 'web' : 'ashlar', toneOf(d.towerMaterial))
    if (spire(d)) {
      // Twelve tubes in a ring, laced to one another, all the way up. The ring at the foot gathers the columns beneath.
      const ring = (s: number) => { const c = cage(w(s), SPIRE_TUBES, d.towerTube * spireTube(s)), r = (c.d - c.tube!) / 2; return { r: c.tube! / 2, panel: c.panel!, at: Array.from({ length: SPIRE_TUBES }, (_, i): Vec3 => { const t = ((i + 0.5) / SPIRE_TUBES) * 2 * Math.PI; return [Math.cos(t) * r, d.towerFrom + s * H, Math.sin(t) * r] }) } }
      let a = ring(0), s = 0, i = 0
      for (let k = 0; k < SPIRE_TUBES; k++) tube(m, a.at[k], a.at[(k + 1) % SPIRE_TUBES], a.r * 1.4, 10)
      // Beams from the ring to the head of every column.
      for (const [x, z] of legs) { const near = [...a.at].sort((p, q) => Math.hypot(p[0] - x, p[2] - z) - Math.hypot(q[0] - x, q[2] - z)); for (const q of near.slice(0, 2)) tube(m, [x, d.towerFrom, z], q, a.r * 1.2, 10); tube(m, [x, d.towerFrom, z], [0, d.towerFrom, 0], a.r, 8) }
      while (s < 1 - 1e-6) {
        s = Math.min(1, s + a.panel / H); if (1 - s < (a.panel / H) * 0.4) s = 1
        const b = ring(s)
        for (let k = 0; k < SPIRE_TUBES; k++) { const j = (k + 1) % SPIRE_TUBES, even = (i + k) % 2; tube(m, a.at[k], b.at[k], a.r, 8, b.r); tube(m, b.at[k], b.at[j], b.r / 2, 5); tube(m, even ? a.at[k] : a.at[j], even ? b.at[j] : b.at[k], a.r / 2, 5) }
        a = b; i++
      }
    } else {
    stem(m, [0, d.towerFrom, 0], [0, d.towerHeight, 0], 96, 60, (s, t) => (w(s) / 2) * (1 + 0.035 * Math.cos(12 * t)))
    // A shallow bell gathers the columns' heads into the foot of the shaft.
    const reach = Math.max(w(0) / 2, ...legs.map(([x, z]) => Math.hypot(x, z) + legR * 1.6)), lip = legR, bell = Math.max(lip * 2, (reach - w(0) / 2) * 1.1)
    stem(m, [0, d.towerFrom, 0], [0, d.towerFrom + lip, 0], 96, 1, () => reach)
    stem(m, [0, d.towerFrom + lip, 0], [0, d.towerFrom + lip + bell, 0], 96, 12, (s, t) => { const r = (w(0) / 2) * (1 + 0.035 * Math.cos(12 * t)); return r + (reach - r) * (1 - s) ** 2.4 })
    m.surface(64, 1, (p, v) => [Math.cos(p * 2 * Math.PI) * reach * v, d.towerFrom, Math.sin(p * 2 * Math.PI) * reach * v], (p, v) => [p * reach, v * reach], true)
    // Lancets climb the twelve faces.
    const rows = Math.max(3, Math.round(H / 14))
    for (let j = 0; j < rows; j++) for (let i = 0; i < 12; i++) {
      const t = ((i + (j % 2 ? 0.5 : 0)) / 12) * 2 * Math.PI, s0 = (j + 0.2 + (lip + bell) / (H / rows)) / (rows + 0.6 + (lip + bell) / (H / rows)), h = (0.55 * H) / rows, r = (w(s0 + h / H / 2) / 2) * 1.045, half = Math.min(0.9, r * 0.09)
      glass.surface(8, 6, (u, v) => { const x = (2 * u - 1) * half * Math.sqrt(Math.max(0.02, 1 - (2 * v - 1) ** 4)), rr = (w(s0 + (h * v) / H) / 2) * 1.04; return [Math.cos(t) * rr - Math.sin(t) * x, d.towerFrom + s0 * H + h * v, Math.sin(t) * rr + Math.cos(t) * x] }, (u, v) => [u * half * 2, v * h], true)
    }
    }
    // The cross: four arms, 17 parts high to 13.5 wide on the Sagrada Família.
    const u = d.towerTop / 8, y = d.towerHeight, q = piece('roof', spire(d) ? 'web' : 'dressed', spire(d) ? 'gold' : 'limestone'), arm = 1.35 * u
    q.frustum([0, 0], [arm, arm], y, [arm * 0.8, arm * 0.8], y + 7.5 * u); q.frustum([0, 0], [arm * 0.8, arm * 0.8], y + 10 * u, [arm * 1.3, arm * 1.3], y + 17 * u)
    q.box([-6.75 * u, y + 7.5 * u, -arm], [6.75 * u, y + 10.2 * u, arm]); q.box([-arm, y + 7.5 * u, -6.75 * u], [arm, y + 10.2 * u, 6.75 * u])
  })
  return { sets, interior: interior(d) }
}
