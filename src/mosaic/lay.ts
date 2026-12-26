/**
 * Lays tesserae the way a mosaicist does: rows that hug the outlines of the drawing first, then the insides of the shapes
 * following those rows, then the open ground in level courses. Nothing here touches the screen, so it runs in a worker.
 */

/** What to lay: colour in RGB, and in A how much the place is gold leaf (255) or not (0). Rows run from the top. */
export interface Cartoon { w: number; h: number; rgba: Uint8ClampedArray | Uint8Array; /** 1 where the surface exists. */ inside?: Uint8Array }

/**
 * The tesserae in a grid finer than they are, at most one to a cell, so that a shader finds the nearest by looking at the
 * cells around a point. That keeps every edge sharp from any distance, for a few bytes a stone.
 * `place`: x and y of the centre within the cell (-0.5..1.5), angle (0..pi), length over width (0.25..1.75, 0 for no stone).
 * `colour`: sRGB, and in A the matter: 0 stone, 128 glass, 255 gold.
 */
export interface Laid { cols: number; rows: number; cell: number; size: number; place: Uint8Array<ArrayBuffer>; colour: Uint8Array<ArrayBuffer>; count: number }

/** Cell width as a part of a tessera's width. */
export const CELL = 0.7
const PX = 4 // working pixels to a tessera

export const seeded = (seed: number) => { let s = (seed * 7919 + 17) % 2147483647; return () => (s = (s * 48271) % 2147483647) / 2147483647 }

function blur(src: Float32Array, w: number, h: number, r: number) {
  // Three box passes come close to a Gaussian.
  const tmp = new Float32Array(src.length), n = 2 * r + 1
  if (r < 1) return src
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      const o = y * w; let sum = src[o] * (r + 1); for (let i = 1; i <= r; i++) sum += src[o + Math.min(w - 1, i)]
      for (let x = 0; x < w; x++) { tmp[o + x] = sum / n; sum += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)] }
    }
    for (let x = 0; x < w; x++) {
      let sum = tmp[x] * (r + 1); for (let i = 1; i <= r; i++) sum += tmp[Math.min(h - 1, i) * w + x]
      for (let y = 0; y < h; y++) { src[y * w + x] = sum / n; sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x] }
    }
  }
  return src
}

/** Distance in pixels to the nearest marked pixel (Felzenszwalb and Huttenlocher). */
function distance(mark: Uint8Array, w: number, h: number) {
  const INF = 1e12, f = new Float64Array(Math.max(w, h)), d = new Float64Array(w * h), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1)
  for (let i = 0; i < d.length; i++) d[i] = mark[i] ? 0 : INF
  const line = (n: number, off: number, step: number) => {
    for (let q = 0; q < n; q++) f[q] = d[off + q * step]
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
      while (k > 0 && s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]) }
      v[++k] = q; z[k] = s; z[k + 1] = INF
    }
    k = 0
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[off + q * step] = (q - v[k]) ** 2 + f[v[k]] }
  }
  for (let x = 0; x < w; x++) line(h, x, w)
  for (let y = 0; y < h; y++) line(w, y * w, 1)
  return Float32Array.from(d, Math.sqrt)
}

export interface LayOptions {
  /** Width of the picture in metres. */
  width: number
  /** Width of a tessera in metres. */
  size: number
  /** Rows that follow an outline into the gold before the level courses begin. */
  halo?: number
  /** How unlike its neighbours each stone is, 0 to 1. */
  variety?: number
  /** Joins at the edges, for patterns that repeat. */
  repeat?: boolean
  seed?: number
}

export function lay(c: Cartoon, o: LayOptions): Laid {
  const rnd = seeded(o.seed ?? 1), halo = o.halo ?? 2, variety = o.variety ?? 0.5
  const W = Math.max(8, Math.round((o.width / o.size) * PX)), H = Math.max(8, Math.round((W * c.h) / c.w)), n = W * H, S = (W * o.size) / o.width
  // The cartoon at working size.
  const ch = [0, 1, 2, 3].map(() => new Float32Array(n)), open = new Uint8Array(n)
  const kx = c.w / W, ky = c.h / H, bx = Math.max(1, Math.floor(kx)), by = Math.max(1, Math.floor(ky))
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (kx > 1.2) {
      const x0 = Math.min(c.w - bx, Math.floor(x * kx)), y0 = Math.min(c.h - by, Math.floor(y * ky)); let q = 0
      for (let b = 0; b < by; b++) for (let a = 0; a < bx; a++, q++) { const j = ((y0 + b) * c.w + x0 + a) * 4; for (let k = 0; k < 4; k++) ch[k][i] += c.rgba[j + k] }
      for (let k = 0; k < 4; k++) ch[k][i] /= q
    } else {
      const fx = Math.max(0, Math.min(c.w - 1.001, (x + 0.5) * kx - 0.5)), fy = Math.max(0, Math.min(c.h - 1.001, (y + 0.5) * ky - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0
      const p = (y0 * c.w + x0) * 4, r = x0 + 1 < c.w ? 4 : 0, d = y0 + 1 < c.h ? c.w * 4 : 0
      for (let k = 0; k < 4; k++) ch[k][i] = (c.rgba[p + k] * (1 - a) + c.rgba[p + r + k] * a) * (1 - b) + (c.rgba[p + d + k] * (1 - a) + c.rgba[p + d + r + k] * a) * b
    }
    open[i] = c.inside ? c.inside[Math.min(c.h - 1, Math.floor((y + 0.5) * ky)) * c.w + Math.min(c.w - 1, Math.floor((x + 0.5) * kx))] : 1
  }
  // ---- Outlines: where colour changes sharply across a stone's width ------------------------------
  const soft = ch.map(a => blur(Float32Array.from(a), W, H, 1)), gx = new Float32Array(n), gy = new Float32Array(n), g = new Float32Array(n)
  const weigh = [0.5, 0.75, 0.4, 0.5]
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; let xx = 0, yy = 0, xy = 0
    for (let k = 0; k < 4; k++) {
      const a = soft[k], dx = (a[i + 1] - a[i - 1]) * weigh[k], dy = (a[i + W] - a[i - W]) * weigh[k]
      xx += dx * dx; yy += dy * dy; xy += dx * dy
    }
    const t = Math.hypot(xx - yy, 2 * xy), l = (xx + yy + t) / 2, th = 0.5 * Math.atan2(2 * xy, xx - yy)
    g[i] = Math.sqrt(l); gx[i] = Math.cos(th); gy[i] = Math.sin(th)
  }
  const edge = new Uint8Array(n), strong: number[] = [], LOW = 13, HIGH = 30
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x; if (g[i] < LOW) continue
    const a = Math.round(gx[i]), b = Math.round(gy[i]) * W
    if (g[i] >= g[i + a + b] && g[i] > g[i - a - b]) { edge[i] = 1; if (g[i] > HIGH) strong.push(i) }
  }
  // Faint lines are kept only where they carry on from strong ones, and specks are dropped.
  const kept = new Uint8Array(n), mark = new Uint8Array(n), near = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]
  for (const s of strong) {
    if (kept[s]) continue
    const run = [s]; kept[s] = 1
    for (let k = 0; k < run.length; k++) for (const d of near) { const j = run[k] + d; if (edge[j] && !kept[j]) { kept[j] = 1; run.push(j) } }
    if (run.length >= S * 4.5) for (const j of run) mark[j] = 1
  }
  if (!o.repeat || c.inside) for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (!open[i]) { mark[i] = 1; continue }
    if (!o.repeat && (x === 0 || y === 0 || x === W - 1 || y === H - 1)) mark[i] = 1
  }
  const D = distance(mark, W, H)
  const flow = blur(Float32Array.from(D), W, H, 1)

  // ---- Placing -----------------------------------------------------------------------------------
  const cell = CELL * S, cols = Math.ceil(W / cell), rows = Math.ceil(H / cell)
  const cap = Math.ceil((n / (S * S)) * 2.2), X = new Float32Array(cap), Y = new Float32Array(cap), A = new Float32Array(cap), L = new Float32Array(cap)
  let count = 0
  const bins = new Int32Array(cols * rows).fill(-1), next = new Int32Array(cap)
  const wrapX = (v: number) => (o.repeat ? ((v % W) + W) % W : v), wrapY = (v: number) => (o.repeat ? ((v % H) + H) % H : v)
  /** How near (1 is touching the edge) the closest stone is, in its own square measure. */
  const nearest = (x: number, y: number, reach = 2) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell); let best = 9
    for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) {
      let qx = cx + a, qy = cy + b, ox = 0, oy = 0
      if (o.repeat) { if (qx < 0) { qx += cols; ox = -W } else if (qx >= cols) { qx -= cols; ox = W } if (qy < 0) { qy += rows; oy = -H } else if (qy >= rows) { qy -= rows; oy = H } }
      if (qx < 0 || qy < 0 || qx >= cols || qy >= rows) continue
      for (let j = bins[qy * cols + qx]; j >= 0; j = next[j]) {
        const dx = x - X[j] - ox, dy = y - Y[j] - oy, co = Math.cos(A[j]), si = Math.sin(A[j])
        const d = Math.max(Math.abs(dx * co + dy * si) / (L[j] * S * 0.5), Math.abs(dy * co - dx * si) / (S * 0.5)); if (d < best) best = d
      }
    }
    return best
  }
  const put = (x: number, y: number, a: number, l: number) => {
    if (count >= cap) return
    const q = Math.min(rows - 1, Math.floor(y / cell)) * cols + Math.min(cols - 1, Math.floor(x / cell))
    X[count] = x; Y[count] = y; A[count] = a; L[count] = l; next[count] = bins[q]; bins[q] = count++
  }
  const at = (f: Float32Array, x: number, y: number) => f[Math.max(0, Math.min(H - 1, Math.floor(y))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)))]
  /** The field between its pixels, so that rows run smoothly. */
  const fine = (x: number, y: number) => {
    const fx = Math.max(0, Math.min(W - 1.001, x - 0.5)), fy = Math.max(0, Math.min(H - 1.001, y - 0.5)), i = Math.floor(fy) * W + Math.floor(fx), a = fx % 1, b = fy % 1
    return (flow[i] * (1 - a) + flow[i + 1] * a) * (1 - b) + (flow[i + W] * (1 - a) + flow[i + W + 1] * a) * b
  }
  const slope = (x: number, y: number): [number, number] => {
    const a = fine(x + 1.5, y) - fine(x - 1.5, y), b = fine(x, y + 1.5) - fine(x, y - 1.5), l = Math.hypot(a, b)
    return l < 0.5 ? [0, 0] : [a / l, b / l]
  }
  const gold = (x: number, y: number) => at(soft[3], x, y) > 128
  /** Gold and plain ground settle into level courses a little way from any outline. */
  const level = (x: number, y: number, d: number) => d > halo * S && (gold(x, y) || d > (halo + 3) * S)
  const long = () => 0.86 + rnd() * 0.42

  /** Follows one row from a starting point, both ways, until it meets stones already laid. */
  const row = (x0: number, y0: number, k: number) => {
    const target = (k + 0.5) * S
    for (const dir of [1, -1]) {
      let x = x0, y = y0, l = long()
      for (let step = 0; step < 4000; step++) {
        if (step || dir === 1) {
          if (x < 0 || y < 0 || x >= W || y >= H || !open[Math.floor(y) * W + Math.floor(x)]) break
          const d = fine(x, y); if (Math.abs(d - target) > S * 0.45 || level(x, y, d) || nearest(x, y) < 1.52) break
          const [a, b] = slope(x, y); if (!a && !b) break
          put(x, y, Math.atan2(a, -b), l)
        }
        const l2 = long(), go = (l + l2) * 0.5 * S; l = l2
        // Two half steps, each drawn back to the row, keep to a tight curve.
        for (let h = 0; h < 2; h++) {
          const [a, b] = slope(x, y); x += -b * dir * go * 0.5; y += a * dir * go * 0.5
          const [c2, d2] = slope(x, y), e = fine(x, y) - target; x -= c2 * e * 0.7; y -= d2 * e * 0.7
        }
      }
    }
  }
  let deepest = 0; for (let i = 0; i < n; i++) if (D[i] > deepest) deepest = D[i]
  const levels: number[][] = Array.from({ length: Math.ceil(deepest / S) + 1 }, () => [])
  for (let i = 0; i < n; i++) { const q = D[i] / S - 0.5, k = Math.round(q); if (k >= 0 && Math.abs(q - k) * S < 0.6) levels[k].push(i) }
  for (let k = 0; k < levels.length; k++) for (const i of levels[k]) {
    if (k > halo + 5 && gold(i % W, Math.floor(i / W))) continue
    const x = (i % W) + 0.5, y = Math.floor(i / W) + 0.5
    if (nearest(x, y) >= 1.8) row(x, y, k)
  }
  // Level courses, never quite straight.
  const courses = Math.round(H / S), hC = H / courses, phase = rnd() * 6
  for (let r = 0; r < courses; r++) {
    let x = o.repeat ? 0 : S * (0.5 + rnd() * 0.5)
    while (x < W) {
      const y = (r + 0.5) * hC + Math.sin((x / W) * Math.PI * 4 + phase + r * 0.13) * S * 0.5 + Math.sin((x / W) * 23 + r * 0.37 + phase) * S * 0.12, l = long()
      if (y >= 0 && y < H && at(open as never, x, y) && nearest(x, y) >= 1.6) { put(x, y, (rnd() - 0.5) * 0.09, l); x += l * S } else x += S * 0.3
    }
  }
  // Slivers cut to fill what is left.
  for (let y = 1; y < H; y += 1) for (let x = 1; x < W; x += 1) if (open[y * W + x] && nearest(x, y) > 1.3) { const [a, b] = slope(x, y); put(x, y, a || b ? Math.atan2(a, -b) : 0, 0.62 + rnd() * 0.2) }

  // ---- Into cells --------------------------------------------------------------------------------
  const place = new Uint8Array(cols * rows * 4), colour = new Uint8Array(cols * rows * 4), cw = W / cols, chh = H / rows
  let laid = 0
  for (let j = 0; j < count; j++) {
    const fx = X[j] / cw, fy = Y[j] / chh; let q = -1, qx = 0, qy = 0
    // A crowded cell passes its stone to the neighbour it lies nearest.
    for (const [a, b] of [[0, 0], [fx % 1 > 0.5 ? 1 : -1, 0], [0, fy % 1 > 0.5 ? 1 : -1]]) {
      const u = Math.floor(fx) + a, v = Math.floor(fy) + b; if (u < 0 || v < 0 || u >= cols || v >= rows || place[(v * cols + u) * 4 + 3]) continue
      q = (v * cols + u) * 4; qx = u; qy = v; break
    }
    if (q < 0) continue
    laid++
    place[q] = Math.round(((fx - qx + 0.5) / 2) * 255); place[q + 1] = Math.round(((fy - qy + 0.5) / 2) * 255)
    place[q + 2] = Math.round(((((A[j] % Math.PI) + Math.PI) % Math.PI) / Math.PI) * 255) % 255
    place[q + 3] = Math.max(1, Math.round(((L[j] - 0.25) / 1.5) * 255))
    const i = Math.min(H - 1, Math.floor(Y[j])) * W + Math.min(W - 1, Math.floor(X[j])), G = ch[3][i] > 128
    let r = soft[0][i] * 0.4 + ch[0][i] * 0.6, gg = soft[1][i] * 0.4 + ch[1][i] * 0.6, b = soft[2][i] * 0.4 + ch[2][i] * 0.6
    // No two melts of glass matched, and the dark ones least of all.
    const deep = 1 - Math.max(r, gg, b) / 255, v = 1 + (rnd() - 0.5) * (G ? 0.5 : 0.34 + deep * 0.9) * variety, t = (rnd() - 0.5) * (18 + deep * 26) * variety
    r = r * v + t; gg = gg * v + t * (G ? 0.6 : -0.2); b = b * v - t
    // Pale, unsaturated colours were cut from marble and limestone, the rest from glass.
    const hi = Math.max(r, gg, b), lo = Math.min(r, gg, b), stone = hi > 135 && (hi - lo) / hi < 0.42
    colour[q] = Math.max(0, Math.min(255, r)); colour[q + 1] = Math.max(0, Math.min(255, gg)); colour[q + 2] = Math.max(0, Math.min(255, b)); colour[q + 3] = G ? 255 : stone ? 1 : 128
  }
  // Empty cells take a neighbour's colour, so that the picture shrinks cleanly with distance.
  for (let pass = 0; pass < 3; pass++) {
    const before = colour.slice()
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const q = (y * cols + x) * 4; if (before[q + 3]) continue
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= cols || v >= rows) continue; const p = (v * cols + u) * 4; if (before[p + 3]) { for (let k = 0; k < 4; k++) colour[q + k] = before[p + k]; break } }
    }
  }
  return { cols, rows, cell: o.width / cols, size: o.size, place, colour, count: laid }
}
