/**
 * A space frame of straight members, six freedoms to a node. It finds how load flows by stiffness, how far the frame
 * bends, the load at which it buckles as a whole, and how slowly it sways. Units: m, N, kg.
 */
export type V3 = [number, number, number]
export interface Bar { a: number; b: number; E: number; A: number; I: number }
export interface Frame { nodes: V3[]; bars: Bar[]; /** Held freedoms: node × 6 + (x y z rx ry rz). */ held: Set<number> }
export interface Force { N: number; Ma: number; Mb: number; V: number }

/** Sorts nodes so that neighbours stay close in the matrix (reverse Cuthill–McKee). */
function order(f: Frame) {
  const n = f.nodes.length, near: number[][] = Array.from({ length: n }, () => [])
  for (const b of f.bars) { near[b.a].push(b.b); near[b.b].push(b.a) }
  const seen = new Uint8Array(n), out: number[] = []
  const flood = (s: number) => {
    const from = out.length; seen[s] = 1; out.push(s)
    for (let i = from; i < out.length; i++) for (const k of near[out[i]].sort((p, q) => near[p].length - near[q].length)) if (!seen[k]) { seen[k] = 1; out.push(k) }
    return out[out.length - 1]
  }
  for (;;) {
    let s = -1
    for (let i = 0; i < n; i++) if (!seen[i] && (s < 0 || near[i].length < near[s].length)) s = i
    if (s < 0) break
    // Start again from the far end: it gives a narrower band.
    const from = out.length, far = flood(s)
    for (const k of out.splice(from)) seen[k] = 0
    flood(far)
  }
  const at = new Int32Array(n)
  out.reverse().forEach((k, i) => { at[k] = i })
  return at
}

function axes(p: V3, q: V3) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(d[0], d[1], d[2]) || 1e-9
  const x = d.map(v => v / L), up = Math.abs(x[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0]
  let z = [x[1] * up[2] - x[2] * up[1], x[2] * up[0] - x[0] * up[2], x[0] * up[1] - x[1] * up[0]]
  const l = Math.hypot(z[0], z[1], z[2]); z = z.map(v => v / l)
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
  return { L, R: [x, y, z] }
}

/** Stiffness of one member in its own axes; N adds the softening that thrust brings (the geometric stiffness). */
function local(b: Bar, L: number, elastic: number, N: number) {
  const k = new Float64Array(144), put = (i: number, j: number, v: number) => { k[i * 12 + j] += v; if (i !== j) k[j * 12 + i] += v }
  const ea = elastic * b.E * b.A / L, gj = elastic * 0.8 * b.E * b.I / L, e = elastic * b.E * b.I / L ** 3, g = -N / (30 * L)
  put(0, 0, ea); put(6, 6, ea); put(0, 6, -ea); put(3, 3, gj); put(9, 9, gj); put(3, 9, -gj)
  for (const [t, r, s] of [[1, 5, 1], [2, 4, -1]]) {
    const T = t + 6, Q = r + 6, a = 12 * e + 36 * g, c = s * L * (6 * e + 3 * g), d = L * L * (4 * e + 4 * g), h = L * L * (2 * e - g)
    put(t, t, a); put(T, T, a); put(t, T, -a); put(t, r, c); put(t, Q, c); put(r, T, -c); put(T, Q, -c); put(r, r, d); put(Q, Q, d); put(r, Q, h)
  }
  return k
}

/** One frame, ready to be loaded in many ways. */
export function solver(f: Frame) {
  const at = order(f), n = f.nodes.length * 6, geo = f.bars.map(b => axes(f.nodes[b.a], f.nodes[b.b]))
  const place = f.bars.map(b => { const o = new Int32Array(12); for (let i = 0; i < 6; i++) { o[i] = at[b.a] * 6 + i; o[i + 6] = at[b.b] * 6 + i } return o })
  const held = new Uint8Array(n)
  for (const h of f.held) held[at[Math.floor(h / 6)] * 6 + (h % 6)] = 1
  // Skyline: each column is kept from its first filled row down to the diagonal.
  const top = Int32Array.from({ length: n }, (_, i) => i)
  for (const o of place) { const m = Math.min(...o); for (const i of o) top[i] = Math.min(top[i], m) }
  const start = new Int32Array(n + 1)
  for (let i = 0; i < n; i++) start[i + 1] = start[i] + i - top[i] + 1

  const build = (elastic: number, thrust: Float64Array | null, scale: number, mass: Float64Array | null) => {
    const K = new Float64Array(start[n])
    f.bars.forEach((b, m) => {
      const { L, R } = geo[m], k = local(b, L, elastic, thrust ? thrust[m] * scale : 0), o = place[m]
      // Turn to the building's axes, 3 × 3 at a time.
      for (let I = 0; I < 4; I++) for (let J = 0; J < 4; J++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const r = o[I * 3 + i], c = o[J * 3 + j]
        if (r > c) continue
        let v = 0
        for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) v += R[p][i] * k[(I * 3 + p) * 12 + J * 3 + q] * R[q][j]
        K[start[c] + r - top[c]] += v
      }
    })
    if (mass) for (let i = 0; i < n; i++) if (i % 6 < 3) K[start[i + 1] - 1] -= mass[i]
    for (let i = 0; i < n; i++) if (held[i]) {
      for (let r = top[i]; r < i; r++) K[start[i] + r - top[i]] = 0
      for (let c = i + 1; c < n; c++) if (top[c] <= i) K[start[c] + i - top[c]] = 0
      K[start[i + 1] - 1] = 1e9
    }
    return K
  }
  /** Factors in place and counts the pivots that turned negative: the number of ways the frame has already given way. */
  const factor = (K: Float64Array, stop = false) => {
    let below = 0
    for (let j = 0; j < n; j++) {
      const sj = start[j] - top[j]
      for (let i = top[j] + 1; i < j; i++) {
        const si = start[i] - top[i]
        let s = K[sj + i]
        for (let k = Math.max(top[i], top[j]); k < i; k++) s -= K[si + k] * K[sj + k]
        K[sj + i] = s
      }
      let d = K[sj + j]
      for (let i = top[j]; i < j; i++) { const v = K[sj + i], p = v / K[start[i + 1] - 1]; d -= v * p; K[sj + i] = p }
      K[sj + j] = Math.abs(d) < 1e-6 ? 1e-6 : d
      if (d < 0) { below++; if (stop) return below }
    }
    return below
  }
  const solve = (K: Float64Array, load: Float64Array) => {
    const u = new Float64Array(n)
    for (let i = 0; i < n; i++) u[at[Math.floor(i / 6)] * 6 + (i % 6)] = load[i]
    for (let i = 0; i < n; i++) { if (held[i]) u[i] = 0; const s = start[i] - top[i]; let v = u[i]; for (let k = top[i]; k < i; k++) v -= K[s + k] * u[k]; u[i] = v }
    for (let i = 0; i < n; i++) u[i] /= K[start[i + 1] - 1]
    for (let i = n - 1; i >= 0; i--) { const s = start[i] - top[i], v = u[i]; for (let k = top[i]; k < i; k++) u[k] -= K[s + k] * v }
    const out = new Float64Array(n)
    for (let i = 0; i < n; i++) out[i] = u[at[Math.floor(i / 6)] * 6 + (i % 6)]
    return out
  }
  const inside = (u: Float64Array): Force[] => f.bars.map((b, m) => {
    const { L, R } = geo[m], k = local(b, L, 1, 0), d = new Float64Array(12), q = new Float64Array(12)
    for (let I = 0; I < 4; I++) { const o = (I < 2 ? b.a : b.b) * 6 + (I % 2) * 3; for (let p = 0; p < 3; p++) d[I * 3 + p] = R[p][0] * u[o] + R[p][1] * u[o + 1] + R[p][2] * u[o + 2] }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) q[i] += k[i * 12 + j] * d[j]
    return { N: q[0], Ma: Math.hypot(q[4], q[5]), Mb: Math.hypot(q[10], q[11]), V: Math.hypot(q[1], q[2]) }
  })

  let plain: Float64Array | null = null
  const K0 = () => { if (!plain) { plain = build(1, null, 0, null); factor(plain) } return plain }
  return {
    /** Moves each node by u and gives each member's thrust (+) or pull (−) and bending. */
    load(p: Float64Array) { const u = solve(K0(), p); return { u, bars: inside(u) } },
    /** How many times these thrusts could grow before the frame buckles as a whole. */
    buckling(bars: Force[], most = 12) {
      const N = Float64Array.from(bars, b => b.N), gone = (s: number) => factor(build(1, N, s, null), true) > 0
      if (!gone(most)) return most
      let lo = 0, hi = most
      for (let i = 0; i < 16; i++) { const mid = i ? Math.sqrt(Math.max(lo, 1e-3) * hi) : 1; if (gone(mid)) hi = mid; else lo = mid; if (hi / Math.max(lo, 1e-3) < 1.04) break }
      return Math.max(lo, 1e-3)
    },
    /** First natural frequency, Hz, from the weight each node carries (kg). */
    frequency(kg: Float64Array) {
      const M = new Float64Array(n)
      kg.forEach((m, i) => { for (let k = 0; k < 3; k++) M[at[i] * 6 + k] = m })
      const under = (hz: number) => { const w2 = (2 * Math.PI * hz) ** 2; return factor(build(1, null, 0, M.map(m => m * w2)), true) > 0 }
      // Rayleigh: lean the frame with its own weight laid on its side. The answer is never below the true one, and close to it.
      const guess = Math.min(...[0, 2].map(axis => {
        const p = new Float64Array(n); kg.forEach((m, i) => { p[i * 6 + axis] = m })
        const u = solve(K0(), p); let work = 0, move = 0
        kg.forEach((m, i) => { work += m * u[i * 6 + axis]; for (let k = 0; k < 3; k++) move += m * u[i * 6 + k] ** 2 })
        // A frame held against leaning this way does not sway this way.
        return move > 0 ? Math.sqrt(work / move) / (2 * Math.PI) : Infinity
      }))
      let hi = guess * 1.02, lo = guess * 0.9
      while (under(lo) && lo > guess * 1e-3) { hi = lo; lo *= 0.7 }
      while (hi / lo > 1.01) { const mid = Math.sqrt(lo * hi); if (under(mid)) hi = mid; else lo = mid }
      return lo
    },
  }
}
