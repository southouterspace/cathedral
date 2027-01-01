import type { Chart } from './file'
import { mercator, sample, tile, unmercator } from './survey'

/** Colours of a relief map, by how high a spot stands between the lowest and highest in sight. */
const TINT = [[88, 104, 84], [128, 134, 96], [172, 158, 116], [186, 160, 128], [222, 212, 198]]
/** Lights a small field of heights from the north-west. `metre` is the distance between its points. */
function light(h: Float32Array, w: number, tall: number, metre: number, lo: number, hi: number): ImageData {
  const out = new ImageData(w, tall), p = out.data, span = Math.max(20, hi - lo), steep = Math.max(1, Math.min(6, (metre * 90) / span))
  for (let j = 0; j < tall; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, v = h[k]; if (v !== v) continue
    const a = h[i ? k - 1 : k], b = h[i < w - 1 ? k + 1 : k], c = h[j ? k - w : k], d = h[j < tall - 1 ? k + w : k], sx = (((b === b ? b : v) - (a === a ? a : v)) / (2 * metre)) * steep, sy = (((d === d ? d : v) - (c === c ? c : v)) / (2 * metre)) * steep
    const lit = (1 + 0.72 * sx + 0.72 * sy) / Math.hypot(1, sx, sy), t = Math.min(0.999, Math.max(0, (v - lo) / span)) * (TINT.length - 1), n = Math.floor(t), f = t - n, s = 0.25 + 0.75 * Math.max(0, lit)
    for (let q = 0; q < 3; q++) p[k * 4 + q] = (TINT[n][q] + (TINT[n + 1][q] - TINT[n][q]) * f) * s; p[k * 4 + 3] = 255
  }
  return out
}

const pictures = new Map<string, OffscreenCanvas | 'asked' | 'none'>(), streets = new Map<string, HTMLImageElement | 'asked' | 'none'>()
/** Draws the worldwide relief, with streets and names over it where they can be had. `again` is called as more of it comes in. */
export function shadeWorld(g: CanvasRenderingContext2D, W: number, H: number, eye: { lat: number; lon: number; z: number }, again: () => void) {
  g.fillStyle = '#0d1420'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true
  const each = (z: number, f: (x: number, y: number, px: number, py: number, size: number) => void) => {
    const k = 2 ** (eye.z - z), [cx, cy] = mercator(eye.lat, eye.lon, z), side = 2 ** z, size = 256 * k, a = Math.floor((cx - W / 2 / k) / 256), b = Math.floor((cy - H / 2 / k) / 256), c = Math.floor((cx + W / 2 / k) / 256), d = Math.floor((cy + H / 2 / k) / 256)
    for (let y = Math.max(0, b); y <= Math.min(side - 1, d); y++) for (let x = a; x <= c; x++) f(((x % side) + side) % side, y, (x * 256 - cx) * k + W / 2, (y * 256 - cy) * k + H / 2, size)
  }
  const z = Math.max(2, Math.min(15, Math.round(eye.z)))
  each(z, (x, y, px, py, size) => {
    const key = `${z}/${x}/${y}`, had = pictures.get(key)
    if (!had) {
      if (pictures.size > 300) pictures.clear()
      pictures.set(key, 'asked'); tile(z, x, y).then(t => {
        const metre = (40075017 * Math.cos((unmercator(0, (y + 0.5) * 256, z)[0] * Math.PI) / 180)) / (256 * 2 ** z), c = new OffscreenCanvas(256, 256)
        c.getContext('2d')!.putImageData(light(t.data, 256, 256, metre, 0, z > 10 ? 500 : 2500), 0, 0); pictures.set(key, c); again()
      }, () => { pictures.set(key, 'none'); setTimeout(() => pictures.delete(key), 8000) })
    } else if (typeof had !== 'string') g.drawImage(had, px, py, size + 0.5, size + 0.5)
  })
  const s = Math.max(2, Math.min(18, Math.round(eye.z)))
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.75
  each(s, (x, y, px, py, size) => {
    const key = `${s}/${x}/${y}`, had = streets.get(key)
    if (!had) { if (streets.size > 300) streets.clear(); streets.set(key, 'asked'); const i = new Image(); i.onload = () => { streets.set(key, i); again() }; i.onerror = () => streets.set(key, 'none'); i.src = `https://tile.openstreetmap.org/${key}.png` }
    else if (typeof had !== 'string') g.drawImage(had, px, py, size + 0.5, size + 0.5)
  })
  g.restore()
}

/** Draws the relief of someone's own file. `k` is how many points of the screen go to a metre. */
export function shadeChart(g: CanvasRenderingContext2D, W: number, H: number, c: Chart, eye: { e: number; n: number; k: number }) {
  const w = W / 2, h = H / 2, v = new Float32Array(w * h); let lo = Infinity, hi = -Infinity
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = sample(c.raster, eye.e + (i * 2 - W / 2) / eye.k, eye.n - (j * 2 - H / 2) / eye.k); v[j * w + i] = q; if (q < lo) lo = q; if (q > hi) hi = q }
  const o = new OffscreenCanvas(w, h); o.getContext('2d')!.putImageData(light(v, w, h, 2 / eye.k, lo, hi), 0, 0); g.fillStyle = '#0d1420'; g.fillRect(0, 0, W, H); g.drawImage(o, 0, 0, W, H)
}
