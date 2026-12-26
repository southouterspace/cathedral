/**
 * Form found from hanging weights. Gaudí hung cords and small bags of shot, and turned the shape over: what hung in pure
 * tension then stood in pure thrust. Here the same balance is solved directly (the force density method, Schek 1974):
 * each branch carries its load along its own axis, so the knots can only rest in one place, and that place is found.
 */
export interface Tip { x: number; z: number; /** Load it takes from the vault, N. */ load: number }
export interface Knot { x: number; y: number; z: number; parent: number; level: number; /** Thrust in the stem beneath it, N. */ thrust: number; load: number; diameter: number }
export interface Tree { knots: Knot[]; /** Sideways push at the foot, N, along x. */ foot: number }

export interface Crown { x0: number; x1: number; z0: number; z1: number }
export interface TreeAsk {
  foot: number; top: number; fork: number; forks: number; crown: Crown; diameter: number; branching: number; density: number
  /** kPa on the vault, and the weight of the clerestory (N) on the outer row of tips. */
  pressure: number; wall: number
}

/** Divides a crown in four, again and again; the first cut is made over the foot. */
export function hangTree(a: TreeAsk): Tree {
  const heights = [0, a.fork * a.top]
  for (let i = 1; i < a.forks; i++) heights.push(heights[i] + (a.top - heights[i]) * 0.5)
  heights.push(a.top)
  const knots: Knot[] = [{ x: a.foot, y: 0, z: 0, parent: -1, level: 0, thrust: 0, load: 0, diameter: a.diameter }, { x: a.foot, y: heights[1], z: 0, parent: 0, level: 1, thrust: 0, load: 0, diameter: a.diameter }]
  const last = a.forks + 1, wallTips: number[] = []
  const split = (at: number, c: Crown, level: number) => {
    const xm = level === 1 && a.foot > c.x0 && a.foot < c.x1 ? a.foot : (c.x0 + c.x1) / 2, zm = (c.z0 + c.z1) / 2
    for (const [x0, x1] of [[c.x0, xm], [xm, c.x1]]) for (const [z0, z1] of [[c.z0, zm], [zm, c.z1]]) {
      const i = knots.length, tip = level + 1 === last
      knots.push({ x: (x0 + x1) / 2, y: heights[level + 1], z: (z0 + z1) / 2, parent: at, level: level + 1, thrust: 0, load: tip ? a.pressure * 1e3 * (x1 - x0) * (z1 - z0) : 0, diameter: knots[at].diameter * Math.sqrt(a.branching / 4) })
      if (tip && Math.abs(x1 - a.crown.x1) < 1e-6) wallTips.push(i)
      if (!tip) split(i, { x0, x1, z0, z1 }, level + 1)
    }
  }
  split(1, a.crown, 1)
  for (const i of wallTips) knots[i].load += a.wall / wallTips.length
  const length = (k: Knot) => { const p = knots[k.parent]; return Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z) }
  for (let turn = 0; turn < 5; turn++) {
    // Weight above each stem, with half its own.
    const down = knots.map(k => k.load), own = knots.map(k => (k.parent < 0 ? 0 : (Math.PI / 4) * k.diameter ** 2 * length(k) * a.density * 9.81))
    for (let i = knots.length - 1; i > 0; i--) down[knots[i].parent] += down[i] + own[i]
    const q = knots.map((k, i) => (k.parent < 0 ? 0 : (down[i] + own[i] / 2) / (k.y - knots[k.parent].y)))
    // Each knot rests at the balance point of the stems that meet there.
    for (let s = 0; s < 200; s++) {
      let move = 0
      const sum = knots.map(() => [0, 0, 0])
      knots.forEach((k, i) => { if (k.parent >= 0) { const p = sum[k.parent]; p[0] += q[i]; p[1] += q[i] * k.x; p[2] += q[i] * k.z } })
      knots.forEach((k, i) => {
        if (k.level === 0 || k.level === last) return
        const p = knots[k.parent], w = sum[i][0] + q[i], x = (sum[i][1] + q[i] * p.x) / w, z = (sum[i][2] + q[i] * p.z) / w
        move = Math.max(move, Math.abs(x - k.x), Math.abs(z - k.z)); k.x = x; k.z = z
      })
      if (move < 1e-7) break
    }
    knots.forEach((k, i) => { if (k.parent >= 0) k.thrust = q[i] * length(k) })
  }
  const stem = knots[1]
  return { knots, foot: (stem.thrust * (knots[0].x - stem.x)) / length(stem) }
}

/** Points of an arch from foot to foot, spaced evenly along it, with y the middle of its depth. `weight` takes the share of the height. */
export function archLine(shape: 'hung' | 'pointed' | 'round', span: number, rise: number, weight: (share: number) => { own: number; flat: number }, n = 40): [number, number][] {
  const half = span / 2, fine = 400
  let y = new Float64Array(fine + 1)
  if (shape === 'hung') {
    for (let i = 0; i <= fine; i++) y[i] = rise * (1 - (i / fine) ** 2)
    // Hang the arch's own weight, which depends on its slope and depth, until the shape stops changing.
    for (let turn = 0; turn < 60; turn++) {
      const next = new Float64Array(fine + 1), dx = half / fine
      let shear = 0, fall = 0
      for (let i = 1; i <= fine; i++) {
        const s = (y[i - 1] - y[i]) / dx, up = Math.sqrt(1 + s * s), w = weight((y[i] + y[i - 1]) / 2 / rise)
        shear += (w.own * up + w.flat) * dx; fall += shear * dx; next[i] = fall
      }
      let move = 0
      for (let i = 0; i <= fine; i++) { const v = rise * (1 - next[i] / fall); move = Math.max(move, Math.abs(v - y[i])); y[i] = (v + y[i]) / 2 }
      if (move < 1e-6 * rise) break
    }
  } else {
    // A round or pointed arch of circles, stretched to the height asked for.
    const R = shape === 'round' ? half : half * 2, c = shape === 'round' ? 0 : half, high = Math.sqrt(R * R - c * c)
    for (let i = 0; i <= fine; i++) y[i] = (Math.sqrt(Math.max(0, R * R - ((i / fine) * half + c) ** 2)) / high) * rise
  }
  const run = [0]
  for (let i = 1; i <= fine; i++) run.push(run[i - 1] + Math.hypot(half / fine, y[i] - y[i - 1]))
  const right: [number, number][] = []
  for (let k = 0, i = 0; k <= n / 2; k++) {
    const s = (run[fine] * k) / (n / 2)
    while (i < fine - 1 && run[i + 1] < s) i++
    const t = Math.min(1, (s - run[i]) / (run[i + 1] - run[i]))
    right.push([((i + t) * half) / fine, y[i] + (y[i + 1] - y[i]) * t])
  }
  return [...right.slice(1).reverse().map(([x, v]) => [-x, v] as [number, number]), ...right]
}
