import * as THREE from 'three'

export type Vec3 = [number, number, number]
export type P2 = [number, number]

/** The picture's place for a point of a cut slab: where it lies in the drawing, how deep, and whether it is on the cut edge. */
export type Place = (x: number, y: number, z: number, edge: boolean) => P2

/** Collects triangles with UVs in metres, so every stone course is the same size wherever it is laid. */
export class MeshBuilder {
  pos = new Float32Array(3 * 512); nor = new Float32Array(3 * 512); uv = new Float32Array(2 * 512)
  idx: number[] = []
  count = 0
  /** While set, everything is laid as if from here. Turns and moves only. */
  at: THREE.Matrix4 | null = null
  private v(p: Vec3, n: Vec3, u: number, w: number) { return this.put(p[0], p[1], p[2], n[0], n[1], n[2], u, w) }
  private put(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number) {
    const i = this.count++, k = i * 3
    if (k >= this.pos.length) {
      const grow = (a: Float32Array<ArrayBuffer>) => { const b = new Float32Array(a.length * 2); b.set(a); return b }
      this.pos = grow(this.pos); this.nor = grow(this.nor); this.uv = grow(this.uv)
    }
    if (this.at) {
      const e = this.at.elements, px = x, py = y, pz = z, a = nx, b = ny, c = nz
      x = e[0] * px + e[4] * py + e[8] * pz + e[12]; y = e[1] * px + e[5] * py + e[9] * pz + e[13]; z = e[2] * px + e[6] * py + e[10] * pz + e[14]
      nx = e[0] * a + e[4] * b + e[8] * c; ny = e[1] * a + e[5] * b + e[9] * c; nz = e[2] * a + e[6] * b + e[10] * c
    }
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.nor[k] = nx; this.nor[k + 1] = ny; this.nor[k + 2] = nz
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = w
    return i
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, uv?: [P2, P2, P2, P2]) {
    const n = normal(a, b, c), t = uv ?? planar([a, b, c, d], n)
    const i = [a, b, c, d].map((p, k) => this.v(p, n, t[k][0], t[k][1]))
    this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3])
  }

  /** A flat piece of any number of corners, each with its own facing and place on the picture. */
  fan(p: Vec3[], n: Vec3[], uv: P2[]) { const i = p.map((v, k) => this.v(v, n[k], uv[k][0], uv[k][1])); for (let k = 1; k < i.length - 1; k++) this.idx.push(i[0], i[k], i[k + 1]) }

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
  lathe(profile: P2[], cx: number, cz: number, seg = 24, lobes?: (a: number) => number, /** Where the top of a plain length stands, if it leans. */ to: P2 = [cx, cz]) {
    let run = 0
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1]
      const len = Math.hypot(r1 - r0, y1 - y0)
      if (len < 1e-5) continue
      const nr = (y1 - y0) / len, ny = -(r1 - r0) / len
      const first = this.count, wide = Math.max(r0, r1, 0.05)
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = lobes ? lobes(a) : 1, u = -a * wide
        this.put(cx + c * r0 * l, y0, cz + s * r0 * l, c * nr, ny, s * nr, u, y0 === y1 ? run : y0)
        this.put(to[0] + c * r1 * l, y1, to[1] + s * r1 * l, c * nr, ny, s * nr, u, y0 === y1 ? run + len : y1)
      }
      for (let i = 0; i < seg; i++) { const q = first + i * 2; this.idx.push(q, q + 1, q + 3, q, q + 3, q + 2) }
      run += len
    }
  }

  /** An upright carved round its axis: for each level its height, and the radius at an angle. Each strip of angles keeps its own edges sharp. */
  carve(levels: { y: number; r: (a: number) => number }[], strips: number[][], cx: number, cz: number) {
    const e = 1e-4, wide = Math.max(...levels.map(l => l.r(0)))
    for (const strip of strips) {
      const first = this.count, n = strip.length, a0 = strip[0] + e, a1 = strip[n - 1] - e
      levels.forEach((l, j) => {
        const under = levels[Math.max(0, j - 1)], over = levels[Math.min(levels.length - 1, j + 1)]
        for (const a of strip) {
          // At an edge the stone faces as it does just inside the strip.
          const q = Math.min(a1, Math.max(a0, a)), r = l.r(a), c = Math.cos(a), s = Math.sin(a), round = (l.r(q + e) - l.r(q - e)) / (2 * e) / r, up = (over.r(q) - under.r(q)) / (over.y - under.y), k = Math.hypot(1, round, up)
          this.put(cx + c * r, l.y, cz + s * r, (c + s * round) / k, -up / k, (s - c * round) / k, -a * wide, l.y)
        }
      })
      for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = first + j * n + i; this.idx.push(a, a + n, a + n + 1, a, a + n + 1, a + 1) }
    }
  }

  /**
   * Sweeps a moulding along a path. The profile runs in the (side, out) plane, where `out` points away from the
   * stone behind it. `out(i)` may be given; otherwise it is the path's own inner normal in its plane.
   */
  sweep(path: Vec3[], side: Vec3, drawn: P2[], closed = false, /** Where each point falls on the picture of the joints, from its place in the path and its height. */ lay?: (i: number, y: number) => number) {
    // A moulding must face away from its stone, whichever way its profile was drawn.
    const profile = drawn[drawn.length - 1][0] > drawn[0][0] ? [...drawn].reverse() : drawn
    const n = path.length, sl = Math.hypot(...side) || 1, sx = side[0] / sl, sy = side[1] / sl, sz = side[2] / sl
    const out = new Float64Array(n * 4), along = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      const p = path[i], a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
      let ax = p[0] - a[0], ay = p[1] - a[1], az = p[2] - a[2], bx = b[0] - p[0], by = b[1] - p[1], bz = b[2] - p[2]
      if (ax * ax + ay * ay + az * az < 1e-12) { ax = bx; ay = by; az = bz }
      if (bx * bx + by * by + bz * bz < 1e-12) { bx = ax; by = ay; bz = az }
      const al = Math.hypot(ax, ay, az) || 1, bl = Math.hypot(bx, by, bz) || 1
      ax /= al; ay /= al; az /= al
      let tx = ax + bx / bl, ty = ay + by / bl, tz = az + bz / bl
      const tl = Math.hypot(tx, ty, tz) || 1
      tx /= tl; ty /= tl; tz /= tl
      const ox = ty * sz - tz * sy, oy = tz * sx - tx * sz, oz = tx * sy - ty * sx, ol = Math.hypot(ox, oy, oz) || 1
      out[i * 4] = ox / ol; out[i * 4 + 1] = oy / ol; out[i * 4 + 2] = oz / ol
      out[i * 4 + 3] = 1 / Math.max(0.5, tx * ax + ty * ay + tz * az)
      if (i) along[i] = along[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2])
    }
    let around = 0
    for (let k = 0; k < profile.length - 1; k++) {
      const p = profile[k], q = profile[k + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (len < 1e-6) continue
      const ns = (q[1] - p[1]) / len, no = -(q[0] - p[0]) / len, first = this.count
      for (let i = 0; i < n; i++) {
        const c = path[i], ox = out[i * 4], oy = out[i * 4 + 1], oz = out[i * 4 + 2], m = out[i * 4 + 3]
        const nx = sx * ns + ox * no, ny = sy * ns + oy * no, nz = sz * ns + oz * no
        const py = c[1] + sy * p[0] + oy * p[1] * m, qy = c[1] + sy * q[0] + oy * q[1] * m
        this.put(c[0] + sx * p[0] + ox * p[1] * m, py, c[2] + sz * p[0] + oz * p[1] * m, nx, ny, nz, around, lay ? lay(i, py) : along[i])
        this.put(c[0] + sx * q[0] + ox * q[1] * m, qy, c[2] + sz * q[0] + oz * q[1] * m, nx, ny, nz, around + len, lay ? lay(i, qy) : along[i])
      }
      const m = closed ? n : n - 1
      for (let i = 0; i < m; i++) { const a = first + i * 2, b = first + ((i + 1) % n) * 2; this.idx.push(a, a + 1, b + 1, a, b + 1, b) }
      around += len
    }
  }

  /** A curved surface sampled on a grid, with smooth normals. flip turns it to face the other way. */
  surface(nu: number, nv: number, f: (u: number, v: number) => Vec3, uv: (u: number, v: number) => P2, flip = false) {
    const e = 1e-3, start = this.count
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v)
      const facing = (u: number, v: number) => cross(sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))))
      let n = facing(u, v), l = Math.hypot(...n)
      // Where an edge closes to a point, as in the middle of a fan, it faces the way of the surface just beside it.
      if (l < 1e-12) { n = facing(u + (0.5 - u) * 0.04, v + (0.5 - v) * 0.04); l = Math.hypot(...n) || 1 }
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
  slab(shape: THREE.Shape, x0: number, x1: number, bevel = 0, curveSegments = 14, uv?: Place) {
    const depth = Math.abs(x1 - x0) - bevel * 2
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.01, depth), curveSegments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1,
    })
    const xr = Math.max(x0, x1) - bevel
    this.addGeometry(geo, (x, y, z) => [xr - z, y, x], (x, y, z) => [-z, y, x], uv)
  }

  /** The same, for outlines drawn in (x, y) and cut through z. */
  slabZ(shape: THREE.Shape, z0: number, z1: number, curveSegments = 14, uv?: Place) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, curveSegments, bevelEnabled: false })
    this.addGeometry(geo, (x, y, z) => [x, y, z + z0], (x, y, z) => [x, y, z], uv)
  }

  addGeometry(geo: THREE.BufferGeometry, p: (x: number, y: number, z: number) => Vec3, nm: (x: number, y: number, z: number) => Vec3, uv?: Place) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, off = this.count
    for (let i = 0; i < P.count; i++) { const [u, w] = uv ? uv(P.getX(i), P.getY(i), P.getZ(i), Math.abs(N.getZ(i)) < 0.5) : [U.getX(i), U.getY(i)]; this.v(p(P.getX(i), P.getY(i), P.getZ(i)), nm(N.getX(i), N.getY(i), N.getZ(i)), u, w) }
    const I = geo.index
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(off + I.getX(i))
    else for (let i = 0; i < P.count; i++) this.idx.push(off + i)
    geo.dispose()
  }

  /** Cuts every triangle until none of its edges is too long. An edge is cut in the same place from either side, so no gap opens. */
  refine(long: (a: Vec3, b: Vec3) => boolean) {
    const at = (i: number): Vec3 => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], cut = new Map<number, number>(), half = (i: number, j: number): number => {
      const k = Math.min(i, j) * 0x2000000 + Math.max(i, j), was = cut.get(k); if (was !== undefined) return was
      const { pos: P, nor: N, uv: U } = this, mean = (a: ArrayLike<number>, n: number, q: number) => (a[i * n + q] + a[j * n + q]) / 2
      const v = long(at(i), at(j)) ? this.put(mean(P, 3, 0), mean(P, 3, 1), mean(P, 3, 2), mean(N, 3, 0), mean(N, 3, 1), mean(N, 3, 2), mean(U, 2, 0), mean(U, 2, 1)) : -1
      cut.set(k, v); return v
    }
    const was = this.at, todo = this.idx, out: number[] = []; this.at = null
    while (todo.length) {
      const c = todo.pop()!, b = todo.pop()!, a = todo.pop()!, p = half(a, b), q = half(b, c), r = half(c, a), n = Number(p >= 0) + Number(q >= 0) + Number(r >= 0)
      if (!n) out.push(a, b, c)
      else if (n === 3) todo.push(a, p, r, p, b, q, r, q, c, p, q, r)
      else if (n === 1) { if (p >= 0) todo.push(a, p, c, p, b, c); else if (q >= 0) todo.push(b, q, a, q, c, a); else todo.push(c, r, b, r, a, b) }
      else if (p < 0) todo.push(c, r, q, r, a, b, r, b, q)
      else if (q < 0) todo.push(a, p, r, p, b, c, p, c, r)
      else todo.push(b, q, p, q, c, a, q, a, p)
    }
    this.idx = out; this.at = was
  }
  /** Moves every corner along x, and turns the way it faces to match. */
  shift(to: (x: number, y: number, z: number, n: Vec3) => number) {
    const { pos, nor } = this, n: Vec3 = [0, 0, 0]
    for (let k = 0; k < this.count * 3; k += 3) { n[0] = nor[k]; n[1] = nor[k + 1]; n[2] = nor[k + 2]; pos[k] = to(pos[k], pos[k + 1], pos[k + 2], n); nor[k] = n[0]; nor[k + 1] = n[1]; nor[k + 2] = n[2] }
  }

  /** Every corner must face some way, or the light on all that touches it is lost. One that does not is given the way of its largest face. */
  private mend() {
    const { pos, nor } = this, at = (i: number): Vec3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], lost = new Map<number, number>()
    for (let i = 0; i < this.count; i++) if (!(Math.abs(nor[i * 3]) + Math.abs(nor[i * 3 + 1]) + Math.abs(nor[i * 3 + 2]) > 0.5)) { lost.set(i, 0); nor[i * 3] = nor[i * 3 + 2] = 0; nor[i * 3 + 1] = 1 }
    if (lost.size) for (let t = 0; t < this.idx.length; t += 3) for (let k = 0; k < 3; k++) {
      const i = this.idx[t + k], best = lost.get(i); if (best === undefined) continue
      const a = at(this.idx[t]), n = cross(sub(at(this.idx[t + 1]), a), sub(at(this.idx[t + 2]), a)), l = Math.hypot(...n)
      if (l > best && l > 1e-12) { lost.set(i, l); for (let q = 0; q < 3; q++) nor[i * 3 + q] = n[q] / l }
    }
  }
  build() {
    this.mend()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.count * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.count * 3), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, this.count * 2), 2))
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
