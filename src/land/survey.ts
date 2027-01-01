import { abroad, cubic, LEVELS, packHeights, REACH, type Real } from './real'

/** A picture whose points are heights. `x` and `y` turn a place into columns and rows. */
export interface Raster { w: number; h: number; data: ArrayLike<number>; /** Column and row of a place, in the raster's own directions. */ x: (u: number) => number; y: (v: number) => number }
/** Measured ground about a spot. Answers with metres above the sea, or NaN where nothing was measured. */
export interface Survey { height: (east: number, north: number, level: number) => number; credit: string; grain: number; /** The finer survey that should cover the place did not answer. */ missed?: boolean }

const rad = Math.PI / 180
/** Metres in a degree of latitude and of longitude on the WGS 84 ellipsoid. */
export const degree = (lat: number): [number, number] => { const p = lat * rad; return [111132.92 - 559.82 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p), 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p)] }

/** Height between the points of a raster, drawn smoothly. */
export function sample(r: Raster, u: number, v: number): number {
  const a = r.x(u), b = r.y(v); if (!(a > -0.5 && b > -0.5 && a < r.w - 0.5 && b < r.h - 0.5)) return NaN
  const i = Math.floor(a), j = Math.floor(b), at = (p: number, q: number) => r.data[Math.min(r.h - 1, Math.max(0, q)) * r.w + Math.min(r.w - 1, Math.max(0, p))], row = (k: number) => cubic(at(i - 1, j + k), at(i, j + k), at(i + 1, j + k), at(i + 2, j + k), a - i)
  const h = cubic(row(-1), row(0), row(1), row(2), b - j); if (h === h) return h
  // Beside a gap the nearest measured height will do.
  return at(Math.round(a), Math.round(b))
}
/** Marks heights that no ground on earth has, which is how gaps are written. */
export const sound = (d: ArrayLike<number>, gap?: number) => Float32Array.from(d as ArrayLike<number>, v => (v === gap || !(v > -500 && v < 9000) ? NaN : v))

/** Cuts the three grids out of a survey, turned to the church. Gaps take the height of what lies beside them. */
export function cutOut(s: Survey, turn: number): { base: number; heights: string } | null {
  const base = s.height(0, 0, 0); if (!(base === base)) return null
  const g = LEVELS.map(({ n, cell }, k) => { const h = new Float32Array(n * n), m = (n - 1) / 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [e, o] = abroad((i - m) * cell, (j - m) * cell, turn); const q = cell / 4; h[j * n + i] = (s.height(e - q, o - q, k) + s.height(e + q, o - q, k) + s.height(e - q, o + q, k) + s.height(e + q, o + q, k)) / 4 - base } mend(h, n); return h })
  return { base: Math.round(base * 10) / 10, heights: packHeights(g) }
}
function mend(h: Float32Array, n: number) {
  let open = [...h.keys()].filter(k => h[k] !== h[k])
  while (open.length) {
    const made: [number, number][] = [], left: number[] = []
    for (const k of open) { const i = k % n, near = [i ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n].filter(q => q >= 0 && q < n * n && h[q] === h[q]); if (near.length) made.push([k, near.reduce((a, q) => a + h[q], 0) / near.length]); else left.push(k) }
    if (!made.length) { for (const k of left) h[k] = 0; return }
    for (const [k, v] of made) h[k] = v; open = left
  }
}

// ---- Where the heights come from -----------------------------------------------------------------
const got = new Map<string, Promise<unknown>>()
/** Remembers what was fetched, so that turning the church asks for nothing again. */
function once<T>(key: string, f: () => Promise<T>): Promise<T> { let p = got.get(key) as Promise<T> | undefined; if (!p) { p = f(); got.set(key, p); p.catch(() => got.delete(key)); if (got.size > 90) got.delete(got.keys().next().value!) } return p }
async function ask(url: string, seconds = 20, tries = 2): Promise<Response> { try { const r = await fetch(url, { signal: AbortSignal.timeout(seconds * 1000) }); if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`); return r } catch (e) { if (tries < 2) throw e; return ask(url, seconds, tries - 1) } }

/** Half the width of each piece that is asked for, and the distance between its heights, m. Wide enough to turn about in. */
const PIECES = REACH.map((r, k) => ({ half: r * Math.SQRT2 + LEVELS[k].cell * 3 }))
/** The pieces of a survey that answers for any rectangle of latitude and longitude. */
async function pieces(lat: number, lon: number, get: (box: [number, number, number, number], w: number) => Promise<ArrayLike<number>>, grains = [1, 5, 30]): Promise<Raster[]> {
  const [n, e] = degree(lat)
  return Promise.all(grains.map(async (grain, k) => {
    const { half } = PIECES[k], w = Math.ceil((2 * half) / grain), x0 = lon - half / e, y0 = lat - half / n, x1 = lon + half / e, y1 = lat + half / n, data = await get([x0, y0, x1, y1], w); if (data.length < w * w) throw new Error('The survey sent too little')
    return { w, h: w, data, x: u => ((u - x0) / (x1 - x0)) * w - 0.5, y: v => ((y1 - v) / (y1 - y0)) * w - 0.5 } satisfies Raster
  }))
}
const over = (lat: number, lon: number, r: Raster[]) => { const [n, e] = degree(lat); return (east: number, north: number, k: number) => sample(r[k], lon + east / e, lat + north / n) }

/** Averages over the spots about each one, which turns the steps of a coarse grid back into the slopes between its heights. */
export function soften(d: ArrayLike<number>, w: number, by: number): Float32Array {
  const pass = (s: ArrayLike<number>, one: number, other: number) => { const o = new Float32Array(w * w); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { let sum = 0, n = 0; for (let q = Math.max(0, i - by); q <= Math.min(w - 1, i + by); q++) { const v = s[j * other + q * one]; if (v === v) { sum += v; n++ } } o[j * other + i * one] = n ? sum / n : NaN } return o }
  return pass(pass(d, 1, w), w, 1)
}
/** Heights from IGN, which now and then leaves a question unanswered, so it is asked again. */
const ign = (layer: string) => async ([x0, y0, x1, y1]: readonly number[], w: number) => {
  const u = new URL('https://data.geopf.fr/wms-r/wms'); u.search = new URLSearchParams({ SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: layer, STYLES: '', CRS: 'CRS:84', BBOX: [x0, y0, x1, y1].join(), WIDTH: `${w}`, HEIGHT: `${w}`, FORMAT: 'image/x-bil;bits=32' }).toString()
  const b = await (await ask(u.href, 9, 3)).arrayBuffer(); if (b.byteLength !== w * w * 4) throw new Error('IGN did not send heights'); return sound(new Float32Array(b))
}
/** France without its buildings. LiDAR HD measures every metre but does not reach everywhere yet. The older model fills in; it is served in steps of 5 m. */
async function france(lat: number, lon: number): Promise<Survey> {
  const [close, wide] = await Promise.all([pieces(lat, lon, ign('IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93'), [1, 5]).catch(() => null), pieces(lat, lon, ign('ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES'), [1, 2.5, 30]).then(r => r.map((q, k) => (k < 2 ? { ...q, data: soften(q.data, q.w, [2, 1][k]) } : q)))])
  const a = close && over(lat, lon, close), b = over(lat, lon, wide), near = !!a && a(0, 0, 0) === a(0, 0, 0)
  return { height: (e, n, k) => { const h = a && k < 2 ? a(e, n, k) : NaN; return h === h ? h : b(e, n, k) }, credit: `Ground: © IGN, ${near ? 'LiDAR HD and ' : ''}RGE ALTI, Licence Ouverte 2.0`, grain: near ? 1 : 5 }
}
/** The United States Geological Survey's bare earth, 1 m where it has been flown and 10 m elsewhere. Left to itself the server widens the box to make its points square. */
async function states(lat: number, lon: number): Promise<Survey> {
  const r = await pieces(lat, lon, async (box, w) => {
    const u = new URL('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'); u.search = new URLSearchParams({ f: 'image', format: 'tiff', pixelType: 'F32', bbox: box.join(), bboxSR: '4326', imageSR: '4326', size: `${w},${w}`, interpolation: 'RSP_BilinearInterpolation', adjustAspectRatio: 'false' }).toString()
    const { fromArrayBuffer } = await import('geotiff'), img = await (await fromArrayBuffer(await (await ask(u.href)).arrayBuffer())).getImage(); if (img.getWidth() !== w || img.getHeight() !== w) throw new Error('The USGS did not send heights')
    return sound(await img.readRasters({ interleave: true }) as ArrayLike<number>, img.getGDALNoData() ?? undefined)
  })
  return { height: over(lat, lon, r), credit: 'Ground: 3DEP data courtesy of the U.S. Geological Survey', grain: 3 }
}

/** Who is behind a tile of the worldwide set, by the name of the file it was cut from, and how far apart its heights were measured. */
const MAKERS: [RegExp, string, number][] = [
  [/eudem/, 'produced using Copernicus data and information funded by the European Union, EU-DEM layers', 25], [/uk_lidar/, '© Environment Agency copyright and/or database right 2015', 2], [/austria|data_gv|dgm/i, '© offene Daten Österreichs, Digitales Geländemodell (DGM) Österreich', 10],
  [/kartverket|norway/, '© Kartverket', 10], [/^ned|3dep/, '3DEP data courtesy of the U.S. Geological Survey', 10], [/srtm/, 'SRTM data courtesy of the U.S. Geological Survey', 30], [/gmted/, 'GMTED2010 data courtesy of the U.S. Geological Survey', 230], [/etopo/, 'ETOPO1, U.S. National Oceanic and Atmospheric Administration', 1800],
  [/cdem|canada/, 'contains information licensed under the Open Government Licence, Canada', 20], [/linz|nz/, '© Land Information New Zealand', 8], [/mexico|inegi/, 'INEGI, Continental relief, 2016', 30], [/australia|ga_/, '© Commonwealth of Australia (Geoscience Australia) 2017', 5], [/arctic/, 'ArcticDEM, from DigitalGlobe imagery', 5],
]
const makers = (names: string) => { const l = names.split(/,\s*/).filter(Boolean).flatMap(n => { const m = MAKERS.find(q => q[0].test(n)); return m ? [m] : [] }); return [...new Set(l)] }
export interface Tile { data: Float32Array; names: string }
/** A square of the worldwide set, whose heights are written as colours. */
export const tile = (z: number, x: number, y: number) => once(`${z}/${x}/${y}`, async (): Promise<Tile> => {
  const r = await ask(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`), img = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true })!
  c.drawImage(img, 0, 0); img.close(); return { data: colours(c.getImageData(0, 0, 256, 256).data), names: r.headers.get('x-amz-meta-x-imagery-sources') ?? '' }
})
export const colours = (p: ArrayLike<number>) => { const d = new Float32Array(p.length / 4); for (let i = 0; i < d.length; i++) d[i] = p[i * 4] * 256 + p[i * 4 + 1] + p[i * 4 + 2] / 256 - 32768; return d }
/** Columns and rows of the worldwide set, in points of 1/256 of a square. */
export const mercator = (lat: number, lon: number, z: number): [number, number] => { const s = 256 * 2 ** z; return [((lon + 180) / 360) * s, ((1 - Math.asinh(Math.tan(lat * rad)) / Math.PI) / 2) * s] }
export const unmercator = (x: number, y: number, z: number): [number, number] => { const s = 256 * 2 ** z; return [Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / s))) / rad, (x / s) * 360 - 180] }

async function world(lat: number, lon: number): Promise<Survey> {
  const [n, e] = degree(lat), names = new Set<string>(), zooms = [15, 14, 12], sheets = await Promise.all(PIECES.map(async ({ half }, k) => {
    const z = zooms[k], [x0, y0] = mercator(lat + half / n, lon - half / e, z), [x1, y1] = mercator(lat - half / n, lon + half / e, z), a = Math.floor(x0 / 256), b = Math.floor(y0 / 256), c = Math.floor(x1 / 256), d = Math.floor(y1 / 256), w = (c - a + 1) * 256, h = (d - b + 1) * 256, data = new Float32Array(w * h), side = 2 ** z
    await Promise.all(Array.from({ length: (c - a + 1) * (d - b + 1) }, async (_, i) => { const tx = a + (i % (c - a + 1)), ty = b + Math.floor(i / (c - a + 1)), t = await tile(z, ((tx % side) + side) % side, ty); if (!k) names.add(t.names); for (let r = 0; r < 256; r++) data.set(t.data.subarray(r * 256, r * 256 + 256), ((ty - b) * 256 + r) * w + (tx - a) * 256) }))
    return { w, h, z, data, a, b }
  }))
  const by = makers([...names].join(',')), height = (east: number, north: number, k: number) => { const s = sheets[k], [x, y] = mercator(lat + north / n, lon + east / e, s.z); return Math.max(-8, sample({ w: s.w, h: s.h, data: s.data, x: u => u - s.a * 256 - 0.5, y: v => v - s.b * 256 - 0.5 }, x, y)) }
  return { height, credit: `Ground: Terrain Tiles on AWS${by.length ? `, ${by.map(m => m[1]).join('; ')}` : ''}`, grain: by.length ? Math.max(...by.map(m => m[2])) : 30 }
}

const inFrance = (a: number, o: number) => a > 41.3 && a < 51.2 && o > -5.3 && o < 9.7, inStates = (a: number, o: number) => (a > 24.4 && a < 49.5 && o > -125 && o < -66.8) || (a > 51 && a < 71.5 && o > -170 && o < -129.9) || (a > 18.8 && a < 22.4 && o > -160.5 && o < -154.7)
/** The finest open survey that covers a place. Where the national one is silent the worldwide set fills in. */
const named = (lat: number, lon: number) => `survey ${lat.toFixed(6)} ${lon.toFixed(6)}`
export const surveyOf = (lat: number, lon: number) => once(named(lat, lon), async (): Promise<Survey> => {
  const fine = inFrance(lat, lon) ? france : inStates(lat, lon) ? states : null
  if (!fine) return world(lat, lon)
  const [a, b] = await Promise.allSettled([fine(lat, lon), world(lat, lon)])
  if (a.status === 'rejected' || !(a.value.height(0, 0, 0) === a.value.height(0, 0, 0))) { if (a.status === 'rejected') console.warn(a.reason); if (b.status === 'rejected') throw b.reason; return { ...b.value, missed: a.status === 'rejected' } }
  if (b.status === 'rejected') return a.value
  // The two sets count from slightly different seas, so the coarse one is brought to the fine one at the crossing.
  const lift = a.value.height(0, 0, 2) - b.value.height(0, 0, 2); let used = false
  const gap = [0, 1, 2].some(k => [-1, 0, 1].some(i => [-1, 0, 1].some(j => { const h = a.value.height(i * REACH[k] * 0.95, j * REACH[k] * 0.95, k); return h !== h }))); used = gap
  return { ...a.value, credit: used ? `${a.value.credit}. Beyond it, ${b.value.credit.replace('Ground: ', '')}` : a.value.credit, height: (e, n, k) => { const h = a.value.height(e, n, k); return h === h ? h : Math.max(-8, b.value.height(e, n, k) + (Number.isFinite(lift) ? lift : 0)) } }
})

/** Takes the land at a place, turned so that the altar points as asked. */
export async function take(at: { name: string; lat: number; lon: number; turn: number }): Promise<Real> {
  const s = await surveyOf(at.lat, at.lon); if (s.missed) got.delete(named(at.lat, at.lon)); const cut = cutOut(s, at.turn); if (!cut) throw new Error('No heights have been measured there')
  return { ...at, ...cut, credit: s.credit, grain: s.grain, ...(s.missed ? { missed: true } : {}) }
}

/** Places by name, from OpenStreetMap. Asked only when someone presses the button, as its keepers require. */
export interface Found { name: string; lat: number; lon: number }
export function look(words: string): Promise<Found[]> {
  const pair = /^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(words)
  if (pair) { const lat = Number(pair[1]), lon = Number(pair[2]); return Promise.resolve(Math.abs(lat) <= 84 && Math.abs(lon) <= 180 ? [{ name: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon }] : []) }
  return once(`look ${words.trim().toLowerCase()}`, async () => { const u = new URL('https://nominatim.openstreetmap.org/search'); u.search = new URLSearchParams({ q: words.trim(), format: 'jsonv2', limit: '6' }).toString(); const l = (await (await ask(u.href)).json()) as { display_name: string; lat: string; lon: string }[]; return l.map(p => ({ name: p.display_name, lat: Number(p.lat), lon: Number(p.lon) })) })
}
