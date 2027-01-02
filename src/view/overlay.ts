import { reach } from '../dome/dome'
import { baseOf } from '../build/names'
import { opensAt } from '../chapels/beside'
import * as THREE from 'three/webgpu'
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { BayDesign, Dims } from '../model/params'
import { figure, guides, type FigureView } from '../model/figure'
import { outline, type Drawn, type Paper } from '../model/compass'
import type { Analysis } from '../structure/analyse'
import type { Shape } from '../build/pack'
import type { Plan } from '../model/plan'
import { STATUS_COLOR } from './materials'

type V = [number, number, number]
const run = (pts: V[]) => pts.slice(1).flatMap((p, i) => [...pts[i], ...p])
const circle = (r: number, at: (x: number, y: number) => V, n = 96) => run(Array.from({ length: n + 1 }, (_, i) => at(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r)))

/** Lines are redrawn at every touch of a slider, so their pens are kept. */
const pens = new Map<string, THREE.Line2NodeMaterial>()
function pen(color: string, width: number, opacity: number, dash: number) {
  const key = [color, width, opacity, dash].join(), hit = pens.get(key)
  if (hit) return hit
  const mat = new THREE.Line2NodeMaterial({ color, linewidth: width, transparent: true, opacity, depthTest: false, dashed: dash > 0 } as never)
  if (dash) { mat.dashSize = dash; mat.gapSize = dash * 0.7 }
  pens.set(key, mat)
  return mat
}

/** Draws every line wider or finer, for a picture of another size. */
export function broaden(by: number) { for (const m of pens.values()) m.linewidth *= by }

function lines(pos: number[], color: string, width: number, opacity = 1, dash = 0) {
  const mat = pen(color, width, opacity, dash)
  const o = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), mat)
  if (dash) o.computeLineDistances()
  o.frustumCulled = false
  return o
}

/** The figure that rules the design, with the lines that can be moved, and the storeys drawn faintly beside it. */
export function geometryLines(d: BayDesign, g: Dims, view: FigureView, z = 0, reach = g.L, held?: string) {
  const group = new THREE.Group(), gold = '#d6a84c', all = guides(d, g, view, z, reach).filter(l => view !== 'other' || !l.faint), flat = (l: [V, V][]) => l.flat(2)
  const hot = all.find(l => l.id === held), fixed: number[] = []
  if (view === 'plan') {
    const y = g.H + 60, P = (x: number, w: number): V => [x, y, w], h = g.L / 2
    for (const [x0, x1] of [[-g.outer, -g.a], [-g.a, g.a], [g.a, g.outer]]) fixed.push(...run([P(x0, -h), P(x1, h)]), ...run([P(x0, h), P(x1, -h)]))
    group.add(lines(circle(Math.hypot(g.a, h), P), gold, 1.2, 0.5), lines([...fixed, ...all.flatMap(l => flat(l.segments))], gold, 1.4, 0.75, 0.35))
  } else {
    const P = (x: number, y: number): V => [x, y, z], f = figure(d, g), T = f.T
    if (view !== 'elevation') {
      if (d.scheme === 'triangulum') { fixed.push(...run([P(-T, 0), P(T, 0), P(0, g.H), P(-T, 0)])); group.add(lines(circle(g.H / 3, (x, y) => P(x, y + g.H / 3)), gold, 1.2, 0.5)) }
      else {
        fixed.push(...run([P(-T, 0), P(T, 0)]), ...run([P(-f.xl, f.low), P(-f.xh, f.high)]), ...run([P(f.xl, f.low), P(f.xh, f.high)]))
        if (d.scheme === 'quadratum') group.add(lines(circle(T, (x, y) => P(x, y + g.H / 2)), gold, 1.2, 0.5))
      }
      fixed.push(...run([P(0, 0), P(0, g.H)]))
    }
    const strong = all.filter(l => !l.faint), faint = all.filter(l => l.faint)
    group.add(lines([...fixed, ...strong.flatMap(l => flat([...l.segments, ...(l.sloping ?? [])]))], gold, 1.5, 0.8))
    if (faint.length) group.add(lines(faint.flatMap(l => flat(l.segments)), gold, 1.2, 0.5, 0.5))
  }
  if (hot) group.add(lines(flat(hot.segments), '#ffe2a0', 4))
  return group
}

/** What the user has drawn with compass and square, on the sheet it was drawn on. */
export function drawnLines(all: Drawn[], g: Dims, view: Paper, z: number, fresh?: Drawn | null) {
  const group = new THREE.Group(), P = ([a, b]: [number, number]): V => (view === 'plan' ? [a, g.H + 60, b] : view === 'elevation' ? [0, b, a] : [a, b, z]), of = (d: Drawn) => run(outline(d).map(P))
  const old = all.filter(d => d.s === view).flatMap(of); if (old.length) group.add(lines(old, '#8fd3ff', 2, 0.95))
  if (fresh) { const c = P([fresh.x, fresh.y]), t = fresh.r * 0.04, arm = (i: number): number[] => { const a: V = [...c], b: V = [...c]; a[i] -= t; b[i] += t; return [...a, ...b] }; group.add(lines([...of(fresh), ...[0, 1, 2].flatMap(arm)], '#e2f5ff', 3)) }
  return group
}

/** Outlines whatever a choice shapes, in every bay at once. */
export function traceLines(shape: Shape, keys: (keyof BayDesign)[], inked: boolean) {
  const pos: number[] = []
  for (const { set, path } of keys.flatMap(k => shape.traces[k] ?? [])) for (const p of set === 'whole' ? [{ x: 0, z: 0, turn: 0 }] : shape.places[set] ?? []) {
    const c = Math.cos(p.turn), s = Math.sin(p.turn)
    pos.push(...run(path.map(([x, y, z]) => [x * c + z * s + p.x, y, z * c - x * s + p.z] as V)))
  }
  return pos.length ? lines(pos, inked ? '#1f93ff' : '#9fd0ff', inked ? 3.6 : 2.6) : null
}

/** Where the push of the stones actually travels, on both sides of the nave. */
export function thrustLines(a: Analysis, z = 0, width = 3) {
  const group = new THREE.Group()
  for (const s of ['stands', 'risk', 'fails'] as const) {
    const pos: number[] = []
    for (const l of a.lines) if (l.status === s) for (const k of [1, -1]) pos.push(...run(l.points.map(([x, y]) => [x * k, y, z] as V)))
    if (pos.length) group.add(lines(pos, STATUS_COLOR[s], width))
  }
  return group
}

const INSIDE = { concrete: '#5f9bd0', steel: '#ff8a4c', timber: '#c98f4e', pile: '#5f9bd0' } as const, paints = new Map<string, THREE.MeshBasicNodeMaterial>()
/** What stands inside the stone, laid over the section on both sides of the church. */
export function withinShapes(a: Analysis, z = 0) {
  const group = new THREE.Group()
  for (const kind of ['concrete', 'steel', 'timber', 'pile'] as const) {
    const edge: number[] = [], shapes: THREE.Shape[] = []
    for (const w of a.within) if (w.kind === kind) for (const k of [1, -1]) { const p = w.points.map(([x, y]) => new THREE.Vector2(x * k, y)); shapes.push(new THREE.Shape(p)); edge.push(...run([...p, p[0]].map(v => [v.x, v.y, z] as V))) }
    if (!shapes.length) continue
    const paint = paints.get(kind) ?? new THREE.MeshBasicNodeMaterial({ color: INSIDE[kind], transparent: true, opacity: kind === 'steel' ? 0.9 : kind === 'pile' ? 0.35 : 0.5, depthTest: false, side: THREE.DoubleSide }); paints.set(kind, paint)
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(shapes).translate(0, 0, z), paint); fill.frustumCulled = false; group.add(fill, lines(edge, INSIDE[kind], 1.4, 0.95))
  }
  return group
}

/** Vault ribs seen from below, dashed on the plan as a mason would draw them. */
export function ribLines(shape: Shape) {
  const g = shape.dims, l = shape.plan, y = g.H + 59, h = g.L / 2, xo = g.a + g.tw / 2, x1 = xo + 2 * g.aisleHalf, pos: number[] = []
  const cross = (at: (x: number, z: number) => V, x0: number, xb: number, q: number) => pos.push(...run([at(x0, -q), at(xb, q)]), ...run([at(x0, q), at(xb, -q)]), ...run([at(x0, -q), at(xb, -q)]), ...run([at(x0, q), at(xb, q)]))
  const from = (p: { x: number; z: number; turn: number }) => { const c = Math.cos(p.turn), s = Math.sin(p.turn); return (x: number, z: number): V => [x * c + z * s + p.x, y, z * c - x * s + p.z] }
  for (const p of shape.places.centre ?? []) cross(from(p), -g.va, g.va, h)
  for (const [k, at] of Object.entries(shape.places)) if (baseOf(k) === 'aisle') for (const p of at) { cross(from(p), xo, x1, h); if (l.beside && p.x === 0 && opensAt(l, p.z)) cross(from(p), l.beside.x0, l.beside.x1, l.beside.half) }
  if (shape.scope === 'church') {
    for (const p of shape.places['corner centre'] ?? []) cross(from(p), -g.va, g.va, g.A / 2)
    // A dome is drawn as the ring it stands on and the eye at its top.
    const D = l.dome
    if (!D) cross((x, z) => [x, y, z], -g.a, g.a, g.a)
    else for (const r of [D.R, D.eye]) if (r) pos.push(...run(Array.from({ length: 97 }, (_, i): V => { const a = (i / 96) * Math.PI * 2, q = r * (r === D.R ? reach(D.sides, a) : 1); return [Math.cos(a) * q, y, Math.sin(a) * q] })))
    for (const x of [1, -1]) for (const z of [1, -1]) cross((a, b) => [x * a, y, z * (g.a + g.A / 2) + b], xo, l.corner, g.A / 2)
    for (let i = 0; i <= l.sides; i++) { const a = i * 2 * l.half, P = (r: number, t: number): V => [Math.cos(t) * r, y, -l.east - Math.sin(t) * r]; pos.push(...run([P(0, 0), P(g.va, a)]), ...run([P(xo, a), P(l.corner, a)])); if (i < l.sides) { const b = a + 2 * l.half; pos.push(...run([P(xo, a), P(l.corner, b)]), ...run([P(xo, b), P(l.corner, a)])) } }
  }
  return lines(pos, '#c9d8e6', 1.2, 0.7, 0.25)
}

/** The square of the crossing, and the circles and squares that the whole plan grows from. */
export function planLines(l: Plan) {
  const g = l.g, y = g.H + 60, group = new THREE.Group(), gold = '#d6a84c', P = (x: number, z: number): V => [x, y, z], box = (x0: number, x1: number, z0: number, z1: number) => run([P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1), P(x0, z0)])
  const arc = (r: number) => run(Array.from({ length: 65 }, (_, i) => P(Math.cos((i / 64) * Math.PI) * r, -l.east - Math.sin((i / 64) * Math.PI) * r))), c = l.corner
  // Axes, the crossing square turned within its circle, and the round of the east end.
  group.add(lines([...run([P(0, l.west), P(0, -l.far)]), ...run([P(-l.south, 0), P(l.south, 0)]), ...box(-c, c, -c, c), ...run([P(c, 0), P(0, c), P(-c, 0), P(0, -c), P(c, 0)]), ...arc(g.a), ...arc(c)], gold, 1.4, 0.75))
  group.add(lines([...circle(c, P), ...circle(Math.hypot(c, c), P), ...circle(g.a * Math.SQRT2, P)], gold, 1.2, 0.5))
  const beats: number[] = []
  for (let z = c; z <= l.west + 0.01; z += g.L) beats.push(...run([P(-c, z), P(c, z)]))
  for (let z = c; z <= l.east + 0.01; z += g.L) beats.push(...run([P(-c, -z), P(c, -z)]))
  for (let x = c; x <= l.south + 0.01; x += g.L) for (const s of [1, -1]) beats.push(...run([P(s * x, -c), P(s * x, c)]))
  for (const s of [1, -1]) beats.push(...run([P(s * g.a, -l.east), P(s * g.a, l.west)]), ...run([P(s * c, -l.east), P(s * c, l.west)]), ...run([P(-l.south, s * g.a), P(l.south, s * g.a)]))
  group.add(lines(beats, gold, 1.1, 0.42))
  return group
}

export function disposeGroup(o: THREE.Object3D) {
  o.traverse(c => { (c as THREE.Mesh).geometry?.dispose() })
  o.removeFromParent()
}

/** The ground in a drawing: lines of equal height on the plan, or the ground cut through, with the land as it was found drawn faintly. */
export function landLines(l: { thin: number[]; bold: number[]; done: number[]; found: number[] }) {
  const group = new THREE.Group(), earth = '#c39a63'
  if (l.thin.length) group.add(lines(l.thin, earth, 1, 0.4)); if (l.bold.length) group.add(lines(l.bold, earth, 1.6, 0.8)); if (l.found.length) group.add(lines(l.found, earth, 1.2, 0.5)); if (l.done.length) group.add(lines(l.done, earth, 2.4, 0.95))
  return group
}
