import { sample, sound, type Raster, type Survey } from './survey'

/** Heights from someone's own GIS file. Spots are metres east and north of its middle. */
export interface Chart { name: string; raster: Raster; /** Half its width and height, m. */ half: [number, number]; grain: number; /** Turns a spot into latitude and longitude, where the file says enough. */ where?: (e: number, n: number) => [number, number] }

const MOST = 4096
const chart = (name: string, w: number, h: number, data: ArrayLike<number>, dx: number, dy: number, where?: Chart['where']): Chart => ({ name, half: [(w * dx) / 2, (h * dy) / 2], grain: Math.max(dx, dy), where, raster: { w, h, data, x: u => u / dx + w / 2 - 0.5, y: v => h / 2 - v / dy - 0.5 } })

/** The plain grid of numbers that ArcGIS and QGIS write as .asc. */
export function readGrid(name: string, text: string): Chart {
  const head: Record<string, number> = {}, lines = /^\s*(?:[a-z_]+\s+\S+\s+)+/i.exec(text); if (!lines) throw new Error('This grid has no heading')
  for (const m of lines[0].matchAll(/([a-z_]+)\s+(\S+)/gi)) head[m[1].toLowerCase()] = Number(m[2])
  const { ncols: w, nrows: h } = head, size = head.cellsize ?? head.dx, tall = head.cellsize ?? head.dy; if (!(w > 3 && h > 3 && size > 0 && tall > 0) || w * h > 4e7) throw new Error('The heading of this grid makes no sense')
  const v = text.slice(lines[0].length).trim().split(/\s+/); if (v.length < w * h) throw new Error('This grid is cut short')
  const x = head.xllcorner ?? head.xllcenter, y = head.yllcorner ?? head.yllcenter, data = sound(v.slice(0, w * h).map(Number), head.nodata_value ?? -9999)
  return place(name, w, h, data, size, tall, x, y + h * tall, size < 0.05 && Math.abs(x) <= 180 && Math.abs(y) <= 90 ? 'degrees' : 'metres')
}
/** `x` and `y` are the north-west corner. Degrees are measured out in metres at the middle of the sheet. */
function place(name: string, w: number, h: number, data: ArrayLike<number>, dx: number, dy: number, x: number, y: number, unit: 'degrees' | 'mercator' | 'metres', by = 1): Chart {
  if (unit === 'metres') return chart(name, w, h, data, dx * by, dy * by)
  const lon = x + (w * dx) / 2, mid = y - (h * dy) / 2
  if (unit === 'degrees') { const p = (mid * Math.PI) / 180, n = 111132.92 - 559.82 * Math.cos(2 * p), e = 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p); return chart(name, w, h, data, dx * e, dy * n, (a, b) => [mid + b / n, lon + a / e]) }
  const R = 6378137, lat = (v: number) => (Math.atan(Math.sinh(v / R)) * 180) / Math.PI, k = Math.cos((lat(mid) * Math.PI) / 180); return chart(name, w, h, data, dx * k, dy * k, (a, b) => [lat(mid + b / k), ((lon + a / k) / R) * (180 / Math.PI)])
}

/** Opens a GeoTIFF or a plain grid. */
export async function openChart(f: File): Promise<Chart> {
  const name = f.name.replace(/\.[^.]+$/, '')
  if (/\.(asc|grd|txt)$/i.test(f.name)) return readGrid(name, await f.text())
  if (!/\.tiff?$/i.test(f.name)) throw new Error('Open a GeoTIFF (.tif) or an ASCII grid (.asc)')
  // A very large file is read piece by piece instead of all at once.
  const { fromBlob, fromArrayBuffer } = await import('geotiff'), img = await (await (f.size > 4e8 ? fromBlob(f) : fromArrayBuffer(await f.arrayBuffer()))).getImage(), W = img.getWidth(), H = img.getHeight(), [dx, dy] = img.getResolution(), [x, y] = img.getOrigin(), keys = (img.getGeoKeys() ?? {}) as Record<string, number>, far = Math.max(1, Math.max(W, H) / MOST), w = Math.round(W / far), h = Math.round(H / far)
  if (img.getSamplesPerPixel() > 2) throw new Error('This is a picture, not heights. Look for a DEM or DTM')
  const gap = img.getGDALNoData(), up = keys.VerticalUnitsGeoKey === 9003 ? 1200 / 3937 : keys.VerticalUnitsGeoKey === 9002 ? 0.3048 : 1, raw = sound((await img.readRasters({ interleave: true, samples: [0], width: w, height: h })) as ArrayLike<number>, gap ?? undefined), data = up === 1 ? raw : raw.map(v => v * up)
  const foot = keys.ProjLinearUnitsGeoKey === 9003 ? 1200 / 3937 : keys.ProjLinearUnitsGeoKey === 9002 ? 0.3048 : 1, unit = keys.GTModelTypeGeoKey === 2 ? 'degrees' : keys.ProjectedCSTypeGeoKey === 3857 ? 'mercator' : 'metres'
  return place(name, w, h, data, (Math.abs(dx) * W) / w, (Math.abs(dy) * H) / h, x, y, unit, foot)
}
/** Measured ground about one spot of a file. Beyond its edge the land runs on level with what lies beside it. */
export const surveyFile = (c: Chart, e: number, n: number): Survey => ({ height: (a, b) => sample(c.raster, e + a, n + b), credit: `Ground: your own file, ${c.name}`, grain: c.grain })
