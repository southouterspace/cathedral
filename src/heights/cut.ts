import * as THREE from 'three'
import { ccw, poly } from '../build/shapes'
import type { MeshBuilder, P2, Vec3 } from '../build/mesh'

/** An upright face that looks along (nx, nz), whichever way its corners were listed. */
export function face(b: MeshBuilder, q: [Vec3, Vec3, Vec3, Vec3], n: Vec3) {
  const [a, c, d] = q, ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]
  const s = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]
  if (s >= 0) b.quad(q[0], q[1], q[2], q[3]); else b.quad(q[3], q[2], q[1], q[0])
}

export interface Block { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Block => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) })
/** The inner faces of a passage cut through stone: whatever bounds the blocks, except where they meet a place that is open. */
export function hollow(b: MeshBuilder, rooms: Block[], open: Block[] = [], floor?: MeshBuilder) { skin(b, rooms, open, -1, floor) }
/** The outer faces of stone made of several blocks, less those that touch `against`. */
export function mass(b: MeshBuilder, blocks: Block[], against: Block[] = []) { skin(b, blocks, against, 1) }
function skin(b: MeshBuilder, blocks: Block[], open: Block[], way: 1 | -1, floor?: MeshBuilder) {
  const cuts = (lo: 'x0' | 'y0' | 'z0', hi: 'x1' | 'y1' | 'z1') => [...new Set([...blocks, ...open].flatMap(q => [q[lo], q[hi]]).map(v => +v.toFixed(5)))].sort((p, q) => p - q)
  const X = cuts('x0', 'x1'), Y = cuts('y0', 'y1'), Z = cuts('z0', 'z1'), within = (l: Block[], x: number, y: number, z: number) => l.some(q => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && z > q.z0 && z < q.z1)
  const mid = (l: number[], i: number) => (i < 0 ? l[0] - 1 : i >= l.length - 1 ? l[l.length - 1] + 1 : (l[i] + l[i + 1]) / 2)
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) for (let k = 0; k < Z.length - 1; k++) {
    if (!within(blocks, mid(X, i), mid(Y, j), mid(Z, k))) continue
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const x = mid(X, i + dx), y = mid(Y, j + dy), z = mid(Z, k + dz)
      if (within(blocks, x, y, z) || within(open, x, y, z)) continue
      const n: Vec3 = [dx * way, dy * way, dz * way], to = dy < 0 && floor ? floor : b
      const fx = dx > 0 ? X[i + 1] : X[i], fy = dy > 0 ? Y[j + 1] : Y[j], fz = dz > 0 ? Z[k + 1] : Z[k]
      if (dx) face(to, [[fx, Y[j], Z[k]], [fx, Y[j], Z[k + 1]], [fx, Y[j + 1], Z[k + 1]], [fx, Y[j + 1], Z[k]]], n)
      else if (dy) face(to, [[X[i], fy, Z[k]], [X[i + 1], fy, Z[k]], [X[i + 1], fy, Z[k + 1]], [X[i], fy, Z[k + 1]]], n)
      else face(to, [[X[i], Y[j], fz], [X[i + 1], Y[j], fz], [X[i + 1], Y[j + 1], fz], [X[i], Y[j + 1], fz]], n)
    }
  }
}


/** Openings in a slab: right through it, or only in the face at x0 or the face at x1, where a passage begins behind it. */
export interface Cuts { through?: P2[][]; inner?: P2[][]; outer?: P2[][]; /** The one face that is drawn, where the other lies buried in stone. */ only?: 'inner' | 'outer' }
/**
 * A slab like MeshBuilder.slab, whose two faces may be cut differently. `edge` says whether the side that leaves a corner of
 * the outline is drawn; sides that lie buried in other stone need not be.
 */
export function cutSlab(b: MeshBuilder, outline: P2[], cuts: Cuts, x0: number, x1: number, edge: (p: P2, q: P2) => boolean = () => true) {
  const { through = [], inner = [], outer = [], only } = cuts, shape = (holes: P2[][]) => { const s = poly(new THREE.Shape(), ccw(outline)); for (const h of holes) s.holes.push(poly(new THREE.Path(), h)); return new THREE.ShapeGeometry(s, 1) }
  if (only !== 'outer') b.addGeometry(shape([...through, ...inner]), (s, y) => [x0, y, s], () => [-1, 0, 0])
  const from = b.idx.length; if (only !== 'inner') b.addGeometry(shape([...through, ...outer]), (s, y) => [x1, y, s], () => [1, 0, 0])
  for (let i = from; i < b.idx.length; i += 3) { const t = b.idx[i]; b.idx[i] = b.idx[i + 1]; b.idx[i + 1] = t }
  const sides = (line: P2[], out: 1 | -1, all: boolean) => { const l = ccw(line); l.forEach((p, i) => { const q = l[(i + 1) % l.length], n: Vec3 = [0, -(q[0] - p[0]) * out, (q[1] - p[1]) * out]; if (Math.hypot(n[1], n[2]) > 1e-5 && (all || edge(p, q))) face(b, [[x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]]], n) }) }
  sides(outline, 1, false); for (const h of through) sides(h, -1, true)
}

/** An upright face of stone at one z, between x0 and x1, open wherever a passage crosses it. */
export function pierce(b: MeshBuilder, z: number, n: 1 | -1, x0: number, x1: number, y0: number, y1: number, rooms: Block[]) {
  const holes = rooms.filter(q => q.z0 < z - 1e-3 && q.z1 > z + 1e-3), cuts = (a: number, c: number, l: number[]) => [...new Set([a, c, ...l.filter(v => v > a && v < c)])].sort((p, q) => p - q)
  const X = cuts(x0, x1, holes.flatMap(q => [q.x0, q.x1])), Y = cuts(y0, y1, holes.flatMap(q => [q.y0, q.y1]))
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
    const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (holes.some(q => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1)) continue
    face(b, [[X[i], Y[j], z], [X[i + 1], Y[j], z], [X[i + 1], Y[j + 1], z], [X[i], Y[j + 1], z]], [0, 0, n])
  }
}

/** A squared timber from one point to another, `w` wide and `h` deep. */
export function beam(b: MeshBuilder, from: Vec3, to: Vec3, w: number, h = w) {
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), long = d.length(); if (long < 0.02) return
  d.divideScalar(long)
  const side = new THREE.Vector3(0, 1, 0).cross(d); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize().multiplyScalar(w / 2)
  const up = d.clone().cross(side).normalize().multiplyScalar(h / 2), P = (e: Vec3, i: number, j: number): Vec3 => [e[0] + side.x * i + up.x * j, e[1] + side.y * i + up.y * j, e[2] + side.z * i + up.z * j]
  // The grain runs along the timber.
  const lay = (q: [Vec3, Vec3, Vec3, Vec3], wide: number) => b.quad(q[0], q[1], q[2], q[3], [[0, 0], [wide, 0], [wide, long], [0, long]])
  lay([P(from, 1, -1), P(from, 1, 1), P(to, 1, 1), P(to, 1, -1)], h); lay([P(from, -1, 1), P(from, -1, -1), P(to, -1, -1), P(to, -1, 1)], h)
  lay([P(from, 1, 1), P(from, -1, 1), P(to, -1, 1), P(to, 1, 1)], w); lay([P(from, -1, -1), P(from, 1, -1), P(to, 1, -1), P(to, -1, -1)], w)
  b.quad(P(from, -1, -1), P(from, -1, 1), P(from, 1, 1), P(from, 1, -1)); b.quad(P(to, 1, -1), P(to, 1, 1), P(to, -1, 1), P(to, -1, -1))
}
