import * as THREE from 'three'
import type { BayDesign } from '../model/params'
import { webUv } from '../masonry/stones'
import { MeshBuilder, type P2, type Vec3 } from './mesh'
import { archPoints, opening, poly, rollProfile, type TraceryPlan } from './shapes'

export type Part =
  | 'pier' | 'arcade' | 'triforium' | 'window' | 'wall' | 'vault' | 'flyer' | 'buttress' | 'roof' | 'floor' | 'aisle'
  | 'tower' | 'portal' | 'rose' | 'crossing' | 'chapel' | 'fitting' | 'spire' | 'figure' | 'stair' | 'crypt' | 'seat' | 'altar' | 'dome'
/** `cut` is a run of voussoirs and `whole` a single stone; both are used only where the masonry is set out. */
export type Finish = 'wall' | 'dressed' | 'shaft' | 'stem' | 'carved' | 'cut' | 'whole' | 'web' | 'lead' | 'tile' | 'paving' | 'glass' | 'timber' | 'gold' | 'linen' | 'marble' | 'dark' | 'white' | 'black' | 'wax' | 'iron' | 'flame' | 'bronze' | 'tin' | 'azure' | 'rush' | 'red' | 'green' | 'violet'
/** `pane` names the kind of window a sheet of glass belongs to, and `turn` which picture of that kind it shows. */
export interface Piece { part: Part; finish: Finish; geometry: THREE.BufferGeometry; pane?: string; turn?: number }

/** How finely the carving is worked, wherever a shaft or a capital stands. */
export type Carving = Pick<BayDesign, 'leafRows' | 'leafCurl' | 'capitalSize' | 'baseSize' | 'ringSize'>

export const PLAIN: Carving = { leafRows: 2, leafCurl: 1, capitalSize: 1, baseSize: 1, ringSize: 1 }

export class Pieces {
  map = new Map<string, { part: Part; finish: Finish; pane?: string; turn?: number; b: MeshBuilder }>()
  private at: THREE.Matrix4 | null = null
  get(part: Part, finish: Finish, pane?: string, turn = 0) {
    const k = `${part}|${finish}|${pane ?? ''}|${turn}`
    let v = this.map.get(k)
    if (!v) this.map.set(k, (v = { part, finish, pane, turn, b: new MeshBuilder() }))
    v.b.at = this.at
    return v.b
  }
  /** Where a place falls once whatever holds it has been set down. */
  here(m: THREE.Matrix4) { return this.at ? this.at.clone().multiply(m) : m }
  /** Lays whatever `work` builds as if from another place. Ask for a builder inside it. */
  from(m: THREE.Matrix4, work: () => void) {
    const was = this.at
    this.at = was ? was.clone().multiply(m) : m
    try { work() } finally { this.at = was; for (const v of this.map.values()) v.b.at = was }
  }
  build(): Piece[] { return [...this.map.values()].filter(v => v.b.idx.length).map(v => ({ part: v.part, finish: v.finish, pane: v.pane, turn: v.turn, geometry: v.b.build() })) }
}

export const atticBase = (r: number, y: number, h: number): P2[] => {
  const p: P2[] = [[r * 1.42, y], [r * 1.42, y + h * 0.18]]
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI; p.push([r * (1.26 + 0.15 * Math.cos(a)), y + h * (0.32 + 0.14 * Math.sin(a))]) }
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI; p.push([r * (1.2 - 0.1 * Math.sin(a)), y + h * (0.48 + 0.24 * (i / 4))]) }
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * Math.PI; p.push([r * (1.08 + 0.08 * Math.cos(a)), y + h * (0.82 + 0.1 * Math.sin(a))]) }
  p.push([r, y + h])
  return p
}

/** A bell capital with two rings of curled leaves under a moulded abacus. */
export function capital(b: MeshBuilder, r: number, y: number, h: number, cx: number, cz: number, seg = 24, leaves = 8, c: Carving = PLAIN) {
  // A leaf a hand high needs fewer facets than one a man could stand on.
  const small = r < 0.3, steps = small ? 5 : 7
  const bell: P2[] = [[r * 1.12, y - h * 0.08], [r * 1.12, y], [r, y + 0.01]]
  for (let i = 1; i <= 6; i++) { const t = i / 6; bell.push([r * (1 + 0.42 * t * t * t), y + h * 0.78 * t]) }
  bell.push([r * 1.55, y + h * 0.8], [r * 1.62, y + h * 0.88], [r * 1.62, y + h], [r * 0.6, y + h])
  b.lathe(bell, cx, cz, seg)
  const rows = Math.round(c.leafRows), gap = 0.6 / Math.max(1, rows)
  for (let ring = 0; ring < rows; ring++) for (let k = 0; k < leaves; k++) {
    const a = ((k + ring * 0.5) / leaves) * Math.PI * 2, y0 = y + h * (0.05 + ring * gap), top = Math.min(y + h * 0.79, y0 + h * (0.23 + gap * 0.6))
    const dir = [Math.cos(a), Math.sin(a)], perp: Vec3 = [-dir[1], 0, dir[0]]
    const path: Vec3[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, curl = Math.max(0, t - 0.7) / 0.3
      const R = r * (1.04 + 0.42 * (ring * gap * 1.17 + t * 0.75) ** 2.4) + r * 0.17 * c.leafCurl * Math.sin(curl * Math.PI * 0.8)
      path.push([cx + dir[0] * R, y0 + (top - y0) * (t - curl * 0.13), cz + dir[1] * R])
    }
    const w = ((r * Math.PI) / leaves) * 0.72
    b.sweep(path, perp, small ? [[-w, 0], [0, r * 0.11], [w, 0]] : [[-w, 0], [-w * 0.4, r * 0.07], [0, r * 0.11], [w * 0.4, r * 0.07], [w, 0]])
    b.lathe([[0, top - r * 0.13], [r * 0.1, top - r * 0.07], [r * 0.12, top], [r * 0.07, top + r * 0.08], [0, top + r * 0.1]], path[steps][0] + dir[0] * r * 0.03, path[steps][2] + dir[1] * r * 0.03, small ? 5 : 7)
  }
}

export function shaft(b: MeshBuilder, r: number, y0: number, y1: number, x: number, z: number, o: { base?: number; cap?: number; seg?: number; rings?: number[]; leaves?: number; carving?: Carving; /** Where the plain length goes, if not with its base and capital. */ body?: MeshBuilder; /** Where its capital stands, if it leans. */ to?: P2 } = {}) {
  const c = o.carving ?? PLAIN, body = o.body ?? b, base = (o.base ?? r * 1.5) * c.baseSize, cap = Math.min((o.cap ?? r * 2.6) * c.capitalSize, (y1 - y0) * 0.4), seg = o.seg ?? 14
  if (base) b.lathe(atticBase(r, y0, base), x, z, seg)
  const to = o.to ?? [x, z]
  body.lathe([[r, y0 + base], [r, y1 - cap]], x, z, seg, undefined, to)
  b.bed(r, y0 + base, x, z, seg)
  for (const y of o.rings ?? []) if (y > y0 + 0.5 && y < y1 - cap - 0.3) { const q = c.ringSize; if (q > 0.02) b.lathe([[r, y - 0.12 * q], [r * (1 + 0.35 * q), y - 0.06 * q], [r * (1 + 0.35 * q), y + 0.06 * q], [r, y + 0.12 * q]], x, z, seg) }
  if (cap) capital(b, r, y1 - cap, cap, to[0], to[1], seg, o.leaves ?? 6, c)
}

export const lift = (pts: P2[], x: number): Vec3[] => pts.map(([s, y]) => [x, y, s])

/** Stone net, mouldings, sill and glass, seen from -x. */
export function addWindow(p: Pieces, t: TraceryPlan, x: number, face: number, o: { pane?: string; turn?: number; part?: Part; bar?: number; coarse?: boolean } = {}) {
  const { pane = 'window', turn = 0, part = 'window', bar = 1, coarse = false } = o
  const stone = p.get(part, 'dressed'), glass = p.get(part, 'glass', pane, turn)
  const outline = opening(t.half + 0.03, t.sill - 0.02, t.spring, t.rise + 0.03, 16)
  const shape = poly(new THREE.Shape(), outline)
  for (const h of t.holes) shape.holes.push(poly(new THREE.Path(), h))
  // Where the stone beside a small light is slim, its edges are broken less, or the light would close.
  const slim = t.half + 0.03 - Math.max(...t.holes.flat().map(([a]) => Math.abs(a)))
  stone.slab(shape, x - 0.13, x + 0.13, Math.min(0.05, Math.max(0.005, slim * 0.4)), 1)
  // The double that gathers light has no use for mouldings.
  if (!coarse && bar > 0.05) for (const r of t.rims) for (const s of [-1, 1]) stone.sweep(lift(r.path, x + s * 0.12), [1, 0, 0], rollProfile(0.045 * bar, 5), r.closed)
  if (!coarse) for (let i = 0; i < 2; i++) stone.sweep([[face + i * 0.24, t.sill, -t.half], ...lift(archPoints(t.half, t.rise, t.spring, 16), face + i * 0.24), [face + i * 0.24, t.sill, t.half]], [1, 0, 0], rollProfile(0.1 - i * 0.03, 7))
  stone.quad([face - 0.12, t.sill - 0.12, -t.half - 0.1], [face - 0.12, t.sill - 0.12, t.half + 0.1], [x, t.sill + 0.12, t.half + 0.1], [x, t.sill + 0.12, -t.half - 0.1])
  const w = t.half * 2, h = t.spring + t.rise - t.sill
  const geo = new THREE.ShapeGeometry(poly(new THREE.Shape(), outline), 1)
  const u = geo.attributes.uv
  for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) + t.half) / w, (u.getY(i) - t.sill) / h)
  // Seen from inside, so it faces the nave (-x).
  glass.addGeometry(geo, (a, b) => [x, b, a], () => [-1, 0, 0])
}

/** The same net carved in low relief on a solid wall whose face is at x. */
export function blindTracery(p: Pieces, t: TraceryPlan, x: number, bar = 1, part: Part = 'window') {
  const stone = p.get(part, 'dressed')
  for (const r of t.rims) stone.sweep(lift(r.path, x), [1, 0, 0], rollProfile(0.07 * Math.max(0.3, bar), 6), r.closed)
  stone.sweep([[x, t.sill, -t.half], ...lift(archPoints(t.half, t.rise, t.spring, 16), x), [x, t.sill, t.half]], [1, 0, 0], rollProfile(0.12, 7))
}

/** Four severies meeting on the diagonals, intrados and extrados. */
export function vaultCell(under: MeshBuilder, over: MeshBuilder, a: number, b: number, cx: number, Y: (x: number, z: number) => number, thick: number, coarse = false, warp: (x: number, z: number) => [number, number] = (x, z) => [x, z], /** Leaves a square opening at the crown, as a share of the span. */ eye = 0, /** How the courses of the webs run, where they are set out. */ way?: 'french' | 'english') {
  const nu = coarse ? 4 : 16, nv = coarse ? 4 : 14
  for (const dir of [0, 1, 2, 3]) {
    const f = (lift: number) => (u: number, v: number): Vec3 => {
      const s = Math.max(1e-4, eye + (1 - eye) * Math.sin(u * Math.PI / 2)), t = Math.sin((v - 0.5) * Math.PI)
      let x: number, z: number
      if (dir < 2) { const k = dir ? -1 : 1; x = k * s * a; z = k * s * t * b } else { const k = dir === 2 ? 1 : -1; z = k * s * b; x = -k * s * t * a }
      const [wx, wz] = warp(x, z)
      return [cx + wx, Y(x, z) + lift, wz]
    }
    const len = dir < 2 ? a : b, wide = dir < 2 ? b : a
    // The girth of the web from its ridge, found by walking across it.
    const girth = (x: number, share: number) => { const s = Math.max(1e-4, x / len), at = (q: number) => (dir < 2 ? Y(s * a, s * q * b) : Y(s * q * a, s * b)); let sum = 0, was = at(0); for (let i = 1; i <= 10; i++) { const h = at((share * i) / 10); sum += Math.hypot((s * wide * share) / 10, h - was); was = h } return sum }
    const laid = way && !coarse ? webUv(way, len, wide, girth) : null
    const uv = (u: number, v: number): P2 => { const s = Math.sin(u * Math.PI / 2); return laid ? laid(Math.max(1e-4, eye + (1 - eye) * s) * len, Math.sin((v - 0.5) * Math.PI)) : [s * len, (v - 0.5) * wide * 2.4] }
    under.surface(nu, nv, f(0), uv, false)
    if (!coarse) over.surface(8, 8, f(thick), uv, true)
  }
}
