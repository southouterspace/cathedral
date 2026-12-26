import * as THREE from 'three'
import type { MeshBuilder, P2, Vec3 } from './mesh'

/** A simple robed figure, h metres tall, facing +x, for the places where the great statues have not been set. */
export function robed(b: MeshBuilder, h: number, o: { crown?: boolean; halo?: MeshBuilder; seed?: number; wings?: boolean; plinth?: boolean } = {}) {
  const s = h / 2.1, n = 7 + ((o.seed ?? 0) % 4), folds = (a: number) => 1 + 0.07 * Math.cos(a * n + (o.seed ?? 0)) + 0.035 * Math.cos(a * n * 2 + 1)
  if (o.plinth !== false) b.lathe([[0.3 * s, 0], [0.3 * s, 0.07 * s], [0.24 * s, 0.12 * s]], 0, 0, 8)
  b.lathe([[0.27, 0.1], [0.24, 0.5], [0.21, 0.95], [0.2, 1.2], [0.225, 1.45], [0.23, 1.58], [0.17, 1.68], [0.075, 1.73]].map(([r, y]) => [r * s, y * s] as P2), 0, 0, 22, folds)
  b.lathe([[0, 1.68], [0.06, 1.7], [0.07, 1.76], [0.1, 1.82], [0.112, 1.91], [0.1, 2.0], [0.06, 2.07], [0, 2.09]].map(([r, y]) => [r * s, y * s] as P2), 0.015 * s, 0, 12)
  // Arms folded before the breast, holding a book.
  const tube: P2[] = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [Math.cos(a) * 0.055 * s, Math.sin(a) * 0.055 * s] })
  for (const k of [1, -1]) b.sweep([[0.02, 1.58, 0.22 * k], [0.08, 1.35, 0.28 * k], [0.2, 1.2, 0.2 * k], [0.27, 1.26, 0.05 * k]].map(p => p.map(v => v * s) as Vec3), [0, 0, 1], tube)
  b.box([0.22 * s, 1.18 * s, -0.09 * s], [0.29 * s, 1.42 * s, 0.09 * s])
  if (o.crown) b.lathe([[0.1, 2.0], [0.125, 2.02], [0.135, 2.14], [0.1, 2.1]].map(([r, y]) => [r * s, y * s] as P2), 0.015 * s, 0, 10, a => 1 + 0.06 * Math.cos(a * 5))
  if (o.halo) {
    const ring: Vec3[] = Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [-0.07 * s, (1.92 + Math.sin(a) * 0.19) * s, Math.cos(a) * 0.19 * s] })
    for (let i = 0; i < 20; i++) { o.halo.quad([-0.07 * s, 1.92 * s, 0], ring[i + 1], ring[i], [-0.07 * s, 1.92 * s, 0]); o.halo.quad([-0.08 * s, 1.92 * s, 0], ring[i], ring[i + 1], [-0.08 * s, 1.92 * s, 0]) }
  }
  if (o.wings) for (const k of [1, -1]) {
    const w: Vec3[] = [[-0.12, 1.5, 0.08 * k], [-0.2, 1.95, 0.42 * k], [-0.22, 1.3, 0.55 * k], [-0.2, 0.7, 0.4 * k], [-0.14, 1.0, 0.12 * k]].map(p => p.map(v => v * s) as Vec3)
    for (let i = 1; i < 4; i++) { b.quad(w[0], w[i], w[i + 1], w[0]); b.quad(w[0], w[i + 1], w[i], w[0]) }
  }
}

const tubeOf = (r: number, n = 8): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r] })
/** A limb that narrows from one end to the other. */
function limb(b: MeshBuilder, p: Vec3, q: Vec3, r0: number, r1: number, n = 10) {
  const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), len = A.distanceTo(B), was = b.at
  const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())).setPosition(A)
  b.at = was ? was.clone().multiply(m) : m
  const mid = (r0 + r1) / 2 + r0 * 0.12
  b.lathe([[0, -r0 * 0.7], [r0 * 0.7, -r0 * 0.4], [r0, 0], [mid, len * 0.35], [r1, len], [r1 * 0.7, len + r1 * 0.5], [0, len + r1 * 0.8]], 0, 0, n)
  b.at = was
}

/** The Crucified, facing +x, with the arms of the cross along z. `h` is the height of the cross. */
export function crucifix(wood: MeshBuilder, gold: MeshBuilder, body: MeshBuilder, cloth: MeshBuilder, h: number) {
  const s = h / 5, W = 0.15 * s
  wood.box([-W * 0.6, 0, -W], [W * 0.6, 5 * s, W]); wood.box([-W * 0.6, 3.55 * s, -1.55 * s], [W * 0.6, 3.55 * s + 2 * W, 1.55 * s])
  // Trefoil ends, gilded, for the four Evangelists.
  for (const [y, z] of [[5, 0], [3.7, 1.55], [3.7, -1.55], [0.35, 0]]) for (const [dy, dz] of [[0.14, 0], [0, 0.14], [0, -0.14], [-0.14, 0]]) {
    const was = gold.at, m = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(W * 0.3, (y + dy) * s, (z + dz) * s)
    gold.at = was ? was.clone().multiply(m) : m; gold.lathe([[0.15 * s, -W * 0.7], [0.15 * s, W * 0.5], [0.09 * s, W * 0.75], [0, W * 0.8]], 0, 0, 14); gold.at = was
  }
  const X = W * 0.6 + 0.16 * s, P = (x: number, y: number, z: number): Vec3 => [X + x * s, y * s, z * s]
  // The body hangs a little to its right side, the knees bent, the head fallen.
  limb(body, P(0, 2.55, 0.03), P(0.03, 3.3, 0), 0.15 * s, 0.2 * s, 14); limb(body, P(0.03, 3.2, 0), P(0, 3.42, 0), 0.2 * s, 0.1 * s, 14)
  for (const k of [1, -1]) {
    limb(body, P(0, 3.38, 0.17 * k), P(0.01, 3.52, 0.7 * k), 0.075 * s, 0.055 * s); limb(body, P(0.01, 3.52, 0.7 * k), P(-0.08, 3.7, 1.3 * k), 0.055 * s, 0.038 * s); limb(body, P(-0.08, 3.7, 1.3 * k), P(-0.08, 3.74, 1.44 * k), 0.04 * s, 0.03 * s, 7)
    limb(body, P(0.02, 2.5, 0.09 * k), P(0.2, 1.75, 0.1 * k), 0.115 * s, 0.075 * s); limb(body, P(0.2, 1.75, 0.1 * k), P(0.0, 1.0, 0.03 * k), 0.075 * s, 0.045 * s); limb(body, P(0.0, 1.0, 0.03 * k), P(0.13, 0.82, 0.03 * k), 0.045 * s, 0.03 * s, 7)
  }
  limb(body, P(0.02, 3.42, 0), P(0.1, 3.6, -0.05), 0.06 * s, 0.06 * s); limb(body, P(0.12, 3.6, -0.06), P(0.13, 3.76, -0.07), 0.095 * s, 0.1 * s, 12)
  const crown: Vec3[] = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return P(0.13 + Math.cos(a) * 0.115, 3.77 + Math.cos(a) * 0.01, -0.07 + Math.sin(a) * 0.115) })
  wood.sweep(crown, [0, 1, 0], tubeOf(0.022 * s, 5), true)
  cloth.lathe([[0.16, 2.3], [0.21, 2.34], [0.2, 2.55], [0.17, 2.68], [0.15, 2.7]].map(([r, y]) => [r * s, y * s] as P2), X + 0.04 * s, 0.01 * s, 16, a => 1 + 0.06 * Math.cos(a * 9))
  const halo: Vec3[] = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return P(-0.02, 3.68 + Math.sin(a) * 0.26, -0.06 + Math.cos(a) * 0.26) }), c = P(-0.02, 3.68, -0.06)
  for (let i = 0; i < 24; i++) gold.quad(c, halo[i + 1], halo[i], c)
  wood.box([W * 0.6, 4.35 * s, -0.32 * s], [W * 0.6 + 0.04 * s, 4.6 * s, 0.32 * s])
}
