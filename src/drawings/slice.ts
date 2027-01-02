/** Stone as it lies in the meshes: corners, triangles, and every place it stands in, as 16 numbers each. */
export interface Solid { pos: Float32Array; idx: Uint32Array; at: Float32Array }
/** The cut faces of the stone: a fan of triangles for each outline. Laid over one another and counted with their turn, they fill what is solid and leave what is hollow. */
export interface Faces { pos: Float32Array; idx: Uint32Array }

/**
 * Cuts the stone with the plane n · p = w and closes every outline it finds. A mesh may lack a face that nobody sees,
 * such as the foot of a buttress, so an outline that stays open is closed with straight lines.
 */
export function slice(solids: Solid[], n: readonly [number, number, number], w: number): Faces {
  const pos: number[] = [], idx: number[] = []
  for (const s of solids) {
    const count = s.pos.length / 3, side = new Float32Array(count); const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < s.pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = s.pos[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v }
    for (let q = 0; q < s.at.length; q += 16) {
      const e = s.at.subarray(q, q + 16), a = n[0] * e[0] + n[1] * e[1] + n[2] * e[2], b = n[0] * e[4] + n[1] * e[5] + n[2] * e[6], c = n[0] * e[8] + n[1] * e[9] + n[2] * e[10], d = w - (n[0] * e[12] + n[1] * e[13] + n[2] * e[14])
      const least = Math.min(a * lo[0], a * hi[0]) + Math.min(b * lo[1], b * hi[1]) + Math.min(c * lo[2], c * hi[2]), most = Math.max(a * lo[0], a * hi[0]) + Math.max(b * lo[1], b * hi[1]) + Math.max(c * lo[2], c * hi[2])
      if (!(least < d && most > d)) continue
      // A corner that lies on the plane counts as just beyond it, so that no outline is found twice.
      for (let i = 0; i < count; i++) { const v = a * s.pos[i * 3] + b * s.pos[i * 3 + 1] + c * s.pos[i * 3 + 2] - d; side[i] = Math.abs(v) < 1e-6 ? 1e-6 : v }
      const flat = Math.abs(a) > Math.abs(b) && Math.abs(a) > Math.abs(c) ? 0 : Math.abs(b) > Math.abs(c) ? 1 : 2
      outline(s, side, [a, b, c], flat, (x, y, z) => { pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]) }, () => pos.length / 3, idx)
    }
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) }
}

/** Steps to the metre within which two points are one. */
const GRID = 2000
/** How thick a single skin of lead or boards is drawn, in metres. */
const SKIN = 0.14
function outline(s: Solid, side: Float32Array, n: number[], flat: 0 | 1 | 2, put: (x: number, y: number, z: number) => void, next: () => number, idx: number[]) {
  // Each triangle that is cut gives one step of an outline, from one of its edges to another.
  const at: number[] = [], from: number[] = [], to: number[] = [], ids = new Map<number, number>()
  const point = (i: number, j: number) => {
    // An edge shared by two triangles is measured from the same end for both, so that they agree on the point.
    const p = side[i] > 0 ? i : j, q = p === i ? j : i, f = side[p] / (side[p] - side[q]), P = s.pos
    const x = P[p * 3] + (P[q * 3] - P[p * 3]) * f, y = P[p * 3 + 1] + (P[q * 3 + 1] - P[p * 3 + 1]) * f, z = P[p * 3 + 2] + (P[q * 3 + 2] - P[p * 3 + 2]) * f
    // The point lies on the plane, so two of its measures tell it from every other.
    const u = flat === 0 ? y : x, v = flat === 2 ? y : z, key = (Math.round(u * GRID) + 2 ** 25) * 2 ** 26 + Math.round(v * GRID) + 2 ** 25, hit = ids.get(key)
    if (hit !== undefined) return hit
    const id = at.length / 3; at.push(x, y, z); ids.set(key, id); return id
  }
  for (let t = 0; t < s.idx.length; t += 3) {
    const a = s.idx[t], b = s.idx[t + 1], c = s.idx[t + 2], A = side[a] > 0, B = side[b] > 0, C = side[c] > 0; if (A === B && B === C) continue
    let down = 0, up = 0
    if (A && !B) down = point(a, b); else if (B && !C) down = point(b, c); else down = point(c, a)
    if (!A && B) up = point(a, b); else if (!B && C) up = point(b, c); else up = point(c, a)
    if (down !== up) { from.push(down); to.push(up) }
  }
  if (!from.length) return
  const many = at.length / 3, out: number[][] = Array.from({ length: many }, () => []), into = new Int32Array(many)
  from.forEach((f, i) => { out[f].push(to[i]); into[to[i]]++ })
  const chains: number[][] = [], walk = (start: number) => { const c = [start]; for (let p = start; out[p].length; ) { p = out[p].pop()!; c.push(p); if (p === start) break } if (c.length > 1) chains.push(c) }
  // Open ends first, and then the rings that are left.
  for (let p = 0; p < many; p++) for (let k = out[p].length - into[p]; k > 0; k--) walk(p)
  for (let p = 0; p < many; p++) while (out[p].length) walk(p)
  const loops = chains.filter(c => c[0] === c[c.length - 1]), open = chains.filter(c => c[0] !== c[c.length - 1]), gap = (i: number, j: number) => Math.hypot(at[i * 3] - at[j * 3], at[i * 3 + 1] - at[j * 3 + 1], at[i * 3 + 2] - at[j * 3 + 2])
  // A wall may be two faces with nothing between, and a pier a tube without ends. Each open end goes on at the nearest beginning, its own or another's.
  const ends = open.length, pairs: [gap: number, end: number, start: number][] = []
  if (ends <= 1200) for (let i = 0; i < ends; i++) for (let j = 0; j < ends; j++) pairs.push([gap(open[i][open[i].length - 1], open[j][0]), i, j])
  const onto = new Int32Array(ends).map((_, i) => (ends <= 1200 ? -1 : i)), met = new Uint8Array(ends)
  for (const [, i, j] of pairs.sort((a, b) => a[0] - b[0])) if (onto[i] < 0 && !met[j]) { onto[i] = j; met[j] = 1 }
  const done = new Uint8Array(ends), length = (c: number[]) => c.reduce((sum, p, i) => sum + (i ? gap(c[i - 1], p) : 0), 0)
  for (let i = 0; i < ends; i++) {
    const c: number[] = [], parts: number[][] = []; let bridged = 0
    for (let k = i; !done[k]; k = onto[k]) { done[k] = 1; c.push(...open[k]); parts.push(open[k]); bridged += gap(open[k][open[k].length - 1], open[onto[k]][0]) }
    if (!c.length) continue
    // A roof may be a single skin, and to close that would fill the whole loft. It is drawn as a skin instead.
    if (bridged > 0.35 * length(c)) for (const q of parts) skin(q); else loops.push(c)
  }
  for (const c of loops) { if (c.length < 3) continue; const first = next(); for (const p of c) put(at[p * 3], at[p * 3 + 1], at[p * 3 + 2]); for (let i = 1; i + 1 < c.length; i++) idx.push(first, first + i, first + i + 1) }
  // The solid side of a step lies towards the plane's own direction crossed with the step, so a skin is laid on that side and turned as solids are.
  function skin(c: number[]) {
    for (let i = 1; i < c.length; i++) {
      const p = c[i - 1] * 3, q = c[i] * 3, d = [at[q] - at[p], at[q + 1] - at[p + 1], at[q + 2] - at[p + 2]], l = Math.hypot(...d); if (l < 1e-6) continue
      const k = SKIN / l, v = [(n[1] * d[2] - n[2] * d[1]) * k, (n[2] * d[0] - n[0] * d[2]) * k, (n[0] * d[1] - n[1] * d[0]) * k], first = next()
      for (const [o, f] of [[p, 0], [q, 0], [q, 1], [p, 1]]) put(at[o] + v[0] * f, at[o + 1] + v[1] * f, at[o + 2] + v[2] * f)
      idx.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }
}

/** How often the cut faces wrap round a point of the plane, given along two of its directions. Where u × v points the way the plane does, stone counts up, and a room lined with stone, such as a crypt, counts down. */
export function wraps(f: Faces, u: readonly [number, number, number], v: readonly [number, number, number], p: readonly [number, number]) {
  const on = (i: number, d: readonly number[]) => f.pos[i * 3] * d[0] + f.pos[i * 3 + 1] * d[1] + f.pos[i * 3 + 2] * d[2]; let n = 0
  // Sides met on the way to the right, counted up or down. Those within a fan are met both ways and fall out.
  for (let t = 0; t < f.idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = f.idx[t + k], b = f.idx[t + ((k + 1) % 3)], ay = on(a, v), by = on(b, v); if (ay > p[1] === by > p[1]) continue
    const ax = on(a, u), x = ax + ((on(b, u) - ax) * (p[1] - ay)) / (by - ay); if (x > p[0]) n += by > ay ? 1 : -1
  }
  return n
}
