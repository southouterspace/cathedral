import * as THREE from 'three/webgpu'
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { BayDesign, Dims } from '../model/params'
import type { Analysis } from '../structure/analyse'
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

/** The figure that generated the design: a square or a pair of triangles, the circles inside it, and the axes. */
export function geometryLines(d: BayDesign, g: Dims, view: 'section' | 'plan' | 'other', z = 0) {
  const group = new THREE.Group(), T = g.total / 2, gold = '#d6a84c'
  if (view === 'plan') {
    const y = g.H + 60, P = (x: number, w: number): V => [x, y, w], h = g.L / 2, sq: number[] = []
    for (const [x0, x1] of [[-g.outer, -g.a], [-g.a, g.a], [g.a, g.outer]]) {
      sq.push(...run([P(x0, -h), P(x1, -h), P(x1, h), P(x0, h), P(x0, -h)]), ...run([P(x0, -h), P(x1, h)]), ...run([P(x0, h), P(x1, -h)]))
    }
    group.add(lines(sq, gold, 1.4, 0.75, 0.35), lines(circle(Math.hypot(g.a, h), P), gold, 1.2, 0.5))
    return group
  }
  const P = (x: number, y: number): V => [x, y, z], pos: number[] = []
  if (d.scheme === 'triangulum') {
    pos.push(...run([P(-T, 0), P(T, 0), P(0, g.H), P(-T, 0)]))
    // The same triangle at half size marks the storeys.
    pos.push(...run([P(-T / 2, g.H / 2), P(T / 2, g.H / 2), P(0, 0), P(-T / 2, g.H / 2)]))
    group.add(lines(circle(g.H / 3, (x, y) => P(x, y + g.H / 3)), gold, 1.2, 0.5))
  } else {
    pos.push(...run([P(-T, 0), P(T, 0), P(T, g.H), P(-T, g.H), P(-T, 0)]))
    if (d.scheme === 'quadratum') {
      pos.push(...run([P(-T, g.H / 2), P(0, 0), P(T, g.H / 2), P(0, g.H), P(-T, g.H / 2)]), ...run([P(-T / 2, g.H / 4), P(T / 2, g.H / 4), P(T / 2, g.H * 0.75), P(-T / 2, g.H * 0.75), P(-T / 2, g.H / 4)]))
      group.add(lines(circle(T, (x, y) => P(x, y + g.H / 2)), gold, 1.2, 0.5))
    }
  }
  pos.push(...run([P(0, 0), P(0, g.H)]))
  group.add(lines(pos, gold, 1.5, 0.8))
  return group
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
