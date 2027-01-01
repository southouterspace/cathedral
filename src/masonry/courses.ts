import type { MasonryDesign } from './design'

/** One course: its foot and head in metres, and where its upright joints stand. */
export interface Course { y0: number; y1: number; joints: number[] }
/** A piece of wall that repeats, as wide as it is high. */
export interface Coursing { tile: number; rows: Course[]; /** The least distance between an upright joint and one in the next course. */ lap: number }
const mix = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

const lapOf = (a: number[], b: number[], tile: number) => { let low = Infinity; for (const x of a) for (const y of b) { const d = Math.abs(x - y); low = Math.min(low, d, tile - d) } return low }

/**
 * Sets out courses as a setter-out would: the stones of each course are shifted until their joints stand as far as they
 * can from those beneath. The same wall is painted on the church and drawn on the sheet.
 */
export function courses({ course, vary, long, bond }: Pick<MasonryDesign, 'course' | 'vary' | 'long' | 'bond'>, seed = 11): Coursing {
  const n = Math.max(4, Math.round(3.2 / course / 2) * 2), tile = n * course, cols = Math.max(2, Math.round(tile / (course * long)))
  const tall = Array.from({ length: n }, (_, r) => 1 + (mix(r, 2, seed) - 0.5) * 2 * vary), sum = tall.reduce((a, b) => a + b, 0), rows: Course[] = []
  let y = 0
  for (let r = 0; r < n; r++) {
    const near = [rows[r - 1], r === n - 1 ? rows[0] : undefined].filter(q => q !== undefined), want = Math.min(course * 0.4, tile / cols / 3)
    let best: number[] = [], lap = -1
    // A few sets of stones are tried from the heap, and each is slid along until its joints fall well.
    for (let heap = 0; heap < 12 && lap < want; heap++) {
      const any = (c: number) => mix(r + heap * 31, c, seed + 3)
      // A header shows its end, so it is about half as long as a stretcher.
      const sizes = Array.from({ length: bond === 'headers' ? Math.max(1, Math.round(cols * 0.66)) * 2 : cols }, (_, c) => (bond === 'headers' ? (c % 2 ? 0.5 : 1) : bond === 'random' ? 0.6 + any(c) * 0.9 : 1 + (any(c) - 0.5) * 0.16)), all = sizes.reduce((a, b) => a + b, 0)
      let run = 0; const first = sizes.map(s => { const x = (run / all) * tile; run += s; return x })
      for (let k = 0; k < 48; k++) { const by = ((k + mix(r, k, seed + 5) * 0.5) / 48) * tile, at = first.map(x => (x + by) % tile), l = near.length ? Math.min(...near.map(q => lapOf(at, q.joints, tile))) : want; if (l > lap) { lap = l; best = at } }
    }
    const h = (tall[r] / sum) * tile; rows.push({ y0: y, y1: y + h, joints: [...best].sort((a, b) => a - b) }); y += h
  }
  return { tile, rows, lap: Math.min(...rows.map((q, i) => lapOf(q.joints, rows[(i + 1) % n].joints, tile))) }
}

/** Finds, for a point of the tile, the stone it lies on and how far it is from its edges. */
export function finder({ tile, rows }: Coursing) {
  let r = 0
  return (x: number, y: number) => {
    while (r > 0 && y < rows[r].y0) r--
    while (r < rows.length - 1 && y >= rows[r].y1) r++
    const { y0, y1, joints } = rows[r], k = joints.length
    let c = 0; while (c < k && joints[c] <= x) c++
    const left = c ? joints[c - 1] : joints[k - 1] - tile, right = c < k ? joints[c] : joints[0] + tile
    return { d: Math.min(x - left, right - x, y - y0, y1 - y), id: r * 97 + ((c + k - 1) % k) }
  }
}
