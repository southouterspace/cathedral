import * as THREE from 'three'

export type Vec3 = [number, number, number]
export type P2 = [number, number]

/** Collects triangles with UVs in metres, so every stone course is the same size wherever it is laid. */
export class MeshBuilder {
  pos: number[] = []; uv: number[] = []; idx: number[] = []; nor: number[] = []
  private v(p: Vec3, n: Vec3, u: number, w: number) {
    this.pos.push(...p); this.nor.push(...n); this.uv.push(u, w)
    return this.pos.length / 3 - 1
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, uv?: [P2, P2, P2, P2]) {
    const n = normal(a, b, c), t = uv ?? planar([a, b, c, d], n)
    const i = [a, b, c, d].map((p, k) => this.v(p, n, t[k][0], t[k][1]))
    this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3])
  }

  box(min: Vec3, max: Vec3, skipBottom = false) {
    const [x0, y0, z0] = min, [x1, y1, z1] = max
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1])
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0])
    if (!skipBottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
  }

  /** A box whose top is smaller than its base: weathered set-offs, spirelets. */
  frustum(c: P2, h0: P2, y0: number, h1: P2, y1: number, c1: P2 = c) {
    const r = (o: P2, h: P2, y: number): Vec3[] => [[o[0] - h[0], y, o[1] + h[1]], [o[0] + h[0], y, o[1] + h[1]], [o[0] + h[0], y, o[1] - h[1]], [o[0] - h[0], y, o[1] - h[1]]]
    const b = r(c, h0, y0), t = r(c1, h1, y1)
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(b[i], b[j], t[j], t[i]) }
    this.quad(t[0], t[1], t[2], t[3])
  }

  /** A bed joint hidden inside a shaft. It faces down, so that a plan cut above it reads as solid stone. */
  bed(r: number, y: number, cx: number, cz: number, seg = 16) {
    const c = this.v([cx, y, cz], [0, -1, 0], 0, 0), ring = Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; return this.v([cx + x, y, cz + z], [0, -1, 0], x, z) })
    ring.forEach((v, i) => this.idx.push(c, v, ring[(i + 1) % seg]))
  }

  /** Turned stone: profile is [radius, y] from bottom to top. */
  lathe(profile: P2[], cx: number, cz: number, seg = 24, lobes?: (a: number) => number) {
    let run = 0
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1]
      const len = Math.hypot(r1 - r0, y1 - y0)
      if (len < 1e-5) continue
      const nr = (y1 - y0) / len, ny = -(r1 - r0) / len
      const row: number[][] = [[], []]
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = lobes ? lobes(a) : 1
        const n: Vec3 = [c * nr, ny, s * nr], u = -(i / seg) * Math.PI * 2 * Math.max(r0, r1, 0.05)
        row[0].push(this.v([cx + c * r0 * l, y0, cz + s * r0 * l], n, u, y0 === y1 ? run : y0))
        row[1].push(this.v([cx + c * r1 * l, y1, cz + s * r1 * l], n, u, y0 === y1 ? run + len : y1))
      }
      for (let i = 0; i < seg; i++) this.idx.push(row[0][i], row[1][i], row[1][i + 1], row[0][i], row[1][i + 1], row[0][i + 1])
      run += len
    }
  }

  /**
   * Sweeps a moulding along a path. The profile runs in the (side, out) plane, where `out` points away from the
   * stone behind it. `out(i)` may be given; otherwise it is the path's own inner normal in its plane.
   */
  sweep(path: Vec3[], side: Vec3, drawn: P2[], closed = false) {
    // A moulding must face away from its stone, whichever way its profile was drawn.
    const profile = drawn[drawn.length - 1][0] > drawn[0][0] ? [...drawn].reverse() : drawn
    const n = path.length, S = new THREE.Vector3(...side).normalize()
    const pts = path.map(p => new THREE.Vector3(...p))
    const frames = pts.map((p, i) => {
      const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
      const t1 = p.clone().sub(a), t2 = b.clone().sub(p)
      if (t1.lengthSq() < 1e-12) t1.copy(t2); if (t2.lengthSq() < 1e-12) t2.copy(t1)
      t1.normalize(); t2.normalize()
      const T = t1.clone().add(t2).normalize(), O = new THREE.Vector3().crossVectors(T, S).normalize()
      const miter = 1 / Math.max(0.5, T.dot(t1))
      return { p, O, miter }
    })
    const at = (f: (typeof frames)[number], q: P2): Vec3 => {
      const v = f.p.clone().addScaledVector(S, q[0]).addScaledVector(f.O, q[1] * f.miter)
      return [v.x, v.y, v.z]
    }
    const along = [0]
    for (let i = 1; i < n; i++) along.push(along[i - 1] + pts[i].distanceTo(pts[i - 1]))
    let around = 0
    for (let k = 0; k < profile.length - 1; k++) {
      const p = profile[k], q = profile[k + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (len < 1e-6) continue
      const ns = (q[1] - p[1]) / len, no = -(q[0] - p[0]) / len
      const rows = frames.map((f, i) => {
        const nn = S.clone().multiplyScalar(ns).addScaledVector(f.O, no)
        const N: Vec3 = [nn.x, nn.y, nn.z]
        return [this.v(at(f, p), N, around, along[i]), this.v(at(f, q), N, around + len, along[i])]
      })
      const m = closed ? n : n - 1
      for (let i = 0; i < m; i++) {
        const a = rows[i], b = rows[(i + 1) % n]
        this.idx.push(a[0], a[1], b[1], a[0], b[1], b[0])
      }
      around += len
    }
  }

  /** A curved surface sampled on a grid, with smooth normals. flip turns it to face the other way. */
  surface(nu: number, nv: number, f: (u: number, v: number) => Vec3, uv: (u: number, v: number) => P2, flip = false) {
    const e = 1e-3, start = this.pos.length / 3
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v)
      const du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)))
      let n = cross(du, dv)
      const l = Math.hypot(...n) || 1
      n = [n[0] / l, n[1] / l, n[2] / l]
      if (flip) n = [-n[0], -n[1], -n[2]]
      this.v(p, n, ...uv(u, v))
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = start + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1
      if (flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d)
    }
  }

  /**
   * Cuts a slab from a drawn outline. The outline is drawn in (s, y); `map` places it: s runs along +z,
   * and the slab fills x from `x0` to `x1`.
   */
  slab(shape: THREE.Shape, x0: number, x1: number, bevel = 0, curveSegments = 14) {
    const depth = Math.abs(x1 - x0) - bevel * 2
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.01, depth), curveSegments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1,
    })
    const xr = Math.max(x0, x1) - bevel
    this.addGeometry(geo, (x, y, z) => [xr - z, y, x], (x, y, z) => [-z, y, x])
  }

  /** The same, for outlines drawn in (x, y) and cut through z. */
  slabZ(shape: THREE.Shape, z0: number, z1: number, curveSegments = 14) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, curveSegments, bevelEnabled: false })
    this.addGeometry(geo, (x, y, z) => [x, y, z + z0], (x, y, z) => [x, y, z])
  }

  addGeometry(geo: THREE.BufferGeometry, p: (x: number, y: number, z: number) => Vec3, nm: (x: number, y: number, z: number) => Vec3) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, off = this.pos.length / 3
    for (let i = 0; i < P.count; i++) this.v(p(P.getX(i), P.getY(i), P.getZ(i)), nm(N.getX(i), N.getY(i), N.getZ(i)), U.getX(i), U.getY(i))
    const I = geo.index
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(off + I.getX(i))
    else for (let i = 0; i < P.count; i++) this.idx.push(off + i)
    geo.dispose()
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    return g
  }
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
function normal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n) || 1
  return [n[0] / l, n[1] / l, n[2] / l]
}
/** Box projection in metres, with courses level on upright faces. */
function planar(p: Vec3[], n: Vec3) {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2])
  return p.map(v => (ay > ax && ay > az ? [v[0], v[2]] : ax > az ? [v[2] * Math.sign(-n[0] || 1), v[1]] : [v[0] * Math.sign(n[2] || 1), v[1]]) as P2) as [P2, P2, P2, P2]
}
