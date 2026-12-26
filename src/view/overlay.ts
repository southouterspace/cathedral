import * as THREE from 'three/webgpu'
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { BayDesign, Dims } from '../model/params'
import { figure, guides, type FigureView } from '../model/figure'
import type { Analysis } from '../structure/analyse'
import { places, type Shape } from '../build/pack'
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

/** Outlines whatever a choice shapes, in every bay at once. */
export function traceLines(shape: Shape, keys: (keyof BayDesign)[], bays: number, inked: boolean) {
  const pos: number[] = []
  for (const { set, path } of keys.flatMap(k => shape.traces[k] ?? [])) for (const p of places(set, shape.dims.L, bays)) {
    const c = Math.cos(p.turn), s = Math.sin(p.turn)
    pos.push(...run(path.map(([x, y, z]) => [x * c + z * s, y, z * c - x * s + p.z] as V)))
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

/** Vault ribs seen from below, dashed on the plan as a mason would draw them. */
export function ribLines(g: Dims) {
  const y = g.H + 59, h = g.L / 2, xo = g.a + g.tw / 2, x1 = xo + 2 * g.aisleHalf, pos: number[] = []
  for (const [a, b] of [[-g.va, g.va], [xo, x1], [-x1, -xo]]) pos.push(...run([[a, y, -h], [b, y, h]]), ...run([[a, y, h], [b, y, -h]]), ...run([[a, y, -h], [b, y, -h]]), ...run([[a, y, h], [b, y, h]]))
  return lines(pos, '#c9d8e6', 1.2, 0.7, 0.25)
}

export function disposeGroup(o: THREE.Object3D) {
  o.traverse(c => { (c as THREE.Mesh).geometry?.dispose() })
  o.removeFromParent()
}
