import type { MeshBuilder, Vec3 } from '../build/mesh'

interface Corner { p: Vec3; n: Vec3; t: [number, number] }
const between = (a: Corner, b: Corner, f: number): Corner => ({ p: a.p.map((v, k) => v + (b.p[k] - v) * f) as Vec3, n: a.n.map((v, k) => v + (b.n[k] - v) * f) as Vec3, t: [a.t[0] + (b.t[0] - a.t[0]) * f, a.t[1] + (b.t[1] - a.t[1]) * f] })
/** Parts a flat piece by a plane: what lies beyond it, and what is left on the near side. */
function part(list: Corner[], k: 0 | 1 | 2, at: number, way: 1 | -1): [Corner[], Corner[]] {
  const far: Corner[] = [], near: Corner[] = []
  list.forEach((a, i) => {
    const b = list[(i + 1) % list.length], u = (a.p[k] - at) * way, v = (b.p[k] - at) * way
    ;(u >= 0 ? far : near).push(a); if (u >= 0 !== v >= 0) { const c = between(a, b, u / (u - v)); far.push(c); near.push(c) }
  })
  return [far, near]
}
/** Cuts away whatever lies within a square about the crossing, above a level: what is under a dome must stay open. */
export function hollow(b: MeshBuilder, half: number, y0: number) {
  const { pos: P, nor: N, uv: U } = b, out: number[] = [], was = b.at, at = (i: number): Corner => ({ p: [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n: [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], t: [U[i * 2], U[i * 2 + 1]] })
  const cuts: number[][] = [], keep: Corner[][] = []
  for (let t = 0; t < b.idx.length; t += 3) {
    const i = [b.idx[t], b.idx[t + 1], b.idx[t + 2]], all = (f: (c: number) => boolean) => i.every(f)
    if (all(c => P[c * 3 + 1] <= y0) || all(c => P[c * 3] >= half) || all(c => P[c * 3] <= -half) || all(c => P[c * 3 + 2] >= half) || all(c => P[c * 3 + 2] <= -half)) out.push(...i); else cuts.push(i)
  }
  for (const i of cuts) {
    let left = i.map(at)
    for (const [k, v, way] of [[1, y0, -1], [0, half, 1], [0, -half, -1], [2, half, 1], [2, -half, -1]] as const) { if (left.length < 3) break; const [far, near] = part(left, k, v, way); if (far.length > 2) keep.push(far); left = near }
  }
  b.idx = out; b.at = null
  for (const c of keep) b.fan(c.map(q => q.p), c.map(q => q.n), c.map(q => q.t))
  b.at = was
}
