import * as THREE from 'three'

/** A place that can take mosaic. Points run in rows from the bottom left, as seen by someone looking at it, in metres. */
export interface Surface {
  id: string; name: string; kind: 'wall' | 'vault' | 'dome' | 'apse' | 'floor'
  /** Surfaces that share one choice. */
  group?: string
  /** What the whole group is called, such as “All nave vaults”. */
  groupName?: string
  nu: number; nv: number; pos: Float32Array
  /** Its outline and openings, as parts of its width and height. Only a flat surface (nu = nv = 1) can have them. */
  outline?: [number, number][]; holes?: [number, number][][]
}
type P2 = [number, number]

/** A surface unrolled: every point keeps its true distance along its own row and up the middle line. */
export interface Skin { w: number; h: number; /** Metres from the left and from the top. */ at: Float32Array; outline: P2[]; holes: P2[][] }

export function unroll(s: Surface): Skin {
  const { nu, nv, pos } = s, C = nu + 1, R = nv + 1, at = new Float32Array(C * R * 2)
  const gap = (a: number, b: number) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2])
  const mid = (j: number): [number, number, number] => { const a = j * C + (nu >> 1), b = nu % 2 ? a + 1 : a; return [0, 1, 2].map(k => (pos[a * 3 + k] + pos[b * 3 + k]) / 2) as [number, number, number] }
  let w = 0, y = 0
  for (let j = 0; j < R; j++) {
    if (j) { const p = mid(j - 1), q = mid(j); y += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
    let x = 0; for (let i = 0; i < C; i++) { if (i) x += gap(j * C + i, j * C + i - 1); at[(j * C + i) * 2] = x; at[(j * C + i) * 2 + 1] = y }
    for (let i = 0; i < C; i++) at[(j * C + i) * 2] -= x / 2
    w = Math.max(w, x)
  }
  for (let i = 0; i < at.length; i += 2) { at[i] += w / 2; at[i + 1] = y - at[i + 1] }
  const p = (i: number, j: number): P2 => [at[(j * C + i) * 2], at[(j * C + i) * 2 + 1]]
  const lay = (q: [number, number][]) => q.map(([u, v]): P2 => { const m = (a: number, b: number, t: number) => a + (b - a) * t, a = p(0, 0), b = p(nu, 0), c = p(0, nv), d = p(nu, nv); return [m(m(a[0], b[0], u), m(c[0], d[0], u), v), m(m(a[1], b[1], u), m(c[1], d[1], u), v)] })
  const rim: P2[] = [...Array.from({ length: R }, (_, j) => p(0, j)), ...Array.from({ length: R }, (_, j) => p(nu, nv - j))]
  return { w, h: y, at, outline: s.outline && nu === 1 && nv === 1 ? lay(s.outline) : rim, holes: nu === 1 && nv === 1 ? (s.holes ?? []).map(lay) : [] }
}

export interface Flesh { pos: number[]; nor: number[]; uv: number[]; idx: number[] }
/** Adds the surface, lifted a little off the stone, to a mesh that others share. */
export function addSkin(out: Flesh, s: Surface, k: Skin, lift = 0.004) {
  const { nu, nv, pos } = s, C = nu + 1, base = out.pos.length / 3, P = (i: number, j: number) => { const q = (j * C + i) * 3; return new THREE.Vector3(pos[q], pos[q + 1], pos[q + 2]) }
  const face = (i: number, j: number) => {
    const u = P(Math.min(nu, i + 1), j).sub(P(Math.max(0, i - 1), j)), v = P(i, Math.min(nv, j + 1)).sub(P(i, Math.max(0, j - 1)))
    // At a point where a row has shrunk to nothing, the next row tells which way is across.
    if (u.lengthSq() < 1e-8) { const near = j > nv / 2 ? j - 1 : j + 1; u.copy(P(Math.min(nu, i + 1), near).sub(P(Math.max(0, i - 1), near))) }
    return u.cross(v).normalize()
  }
  const put = (p: THREE.Vector3, n: THREE.Vector3, x: number, y: number) => { p.addScaledVector(n, lift); out.pos.push(p.x, p.y, p.z); out.nor.push(n.x, n.y, n.z); out.uv.push(x, y) }
  if (nu === 1 && nv === 1 && (s.outline || k.holes.length)) {
    const o = P(0, 0), a = P(1, 0).sub(o), b = P(0, 1).sub(o), n = face(0, 0), ring = (r: P2[]) => r.map(([x, y]) => new THREE.Vector2(x, y))
    const rim = ring(k.outline), holes = k.holes.map(ring); if (THREE.ShapeUtils.area(rim) < 0) rim.reverse(); for (const h of holes) if (THREE.ShapeUtils.area(h) > 0) h.reverse()
    const tris = THREE.ShapeUtils.triangulateShape(rim, holes)
    for (const v of [...rim, ...holes.flat()]) put(o.clone().addScaledVector(a, v.x / k.w).addScaledVector(b, 1 - v.y / k.h), n, v.x, v.y)
    // The flat map has its y down, so its turning is the other way round.
    for (const t of tris) out.idx.push(base + t[0], base + t[2], base + t[1])
    return
  }
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = (j * C + i) * 2; put(P(i, j), face(i, j), k.at[q], k.at[q + 1]) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * C + i; out.idx.push(a, a + 1, a + C + 1, a, a + C + 1, a + C) }
}
