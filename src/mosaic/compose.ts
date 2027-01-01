import { border, Brush, cross, frame, garden, INK, poly, scrolls, stars, type P2 } from './draw'
import { cutFloor, type Slabs } from './floors'
import { lay, type Cartoon, type Laid } from './lay'
import { scene } from './scenes'
import type { Art, GroundId, Placement } from './library'

/** One piece of work: everything that decides how a surface is laid. Surfaces of the same shape and choice share it. */
export interface Job { w: number; h: number; outline: P2[]; holes: P2[][]; art: Art; choice: Placement }
export type Made = { kind: 'tesserae'; laid: Laid } | { kind: 'slabs'; slabs: Slabs }

/** No surface is given more stones than this. A larger one gets larger stones, as high vaults did. */
export const MOST = 260_000
export const stoneSize = (w: number, h: number, mm: number) => Math.max(mm / 1000, Math.sqrt((w * h) / MOST))

export const GROUNDS: Record<GroundId, string> = { gold: INK.gold, night: INK.night, white: INK.white, green: INK.green }

/** The picture before any stone is laid. */
export async function cartoon(job: Job, picture: (file: string) => Promise<ImageBitmap>): Promise<Cartoon> {
  const { w, h, choice: c, art: d } = job
  const size = stoneSize(w, h, c.tessera), b = new Brush(w, h, Math.min(2.6 / size, 2600 / Math.max(w, h)))
  const edge = c.border === 'none' ? 0 : c.borderWidth, xs = job.outline.map(p => p[0]), ys = job.outline.map(p => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2 + c.x, cy = (y0 + y1) / 2 - c.y
  if (d.pattern === 'stars') stars(b, c.scale)
  else if (d.pattern === 'garden') garden(b, c.scale)
  else if (d.pattern === 'scrolls') scrolls(b, c.scale)
  else b.all(GROUNDS[c.ground])
  if (d.pattern === 'cross') cross(b, c.scale * Math.min(1, (Math.min(x1 - x0, y1 - y0) - edge * 2.2) / 3), cx, cy)
  if (d.scene) scene(b, d.scene, cx, cy, (Math.min(x1 - x0, y1 - y0) / 2 - edge * 1.25) * c.scale)
  if (d.file) {
    const im = await picture(d.file), ratio = im.width / (im.height / 2)
    // It fills the room inside the border at a scale of 1, however large the wall.
    const room = [x1 - x0 - edge * 2.4, y1 - y0 - edge * 2.4], pw = Math.min(room[0], room[1] * ratio) * c.scale, ph = pw / ratio, f = d.frame ? Math.min(0.045, pw * 0.02) : 0
    b.picture(im, cx - pw / 2, cy - ph / 2, pw, ph)
    if (f) frame(b, cx - pw / 2, cy - ph / 2, pw, ph, f)
  }
  border(b, job.outline, c.border, edge)
  for (const hole of job.holes) border(b, [...hole].reverse(), c.border === 'none' ? 'none' : 'lines', edge * 0.6)
  const inside = poly(job.outline); for (const hole of job.holes) poly(hole, inside)
  return b.done(inside)
}
export async function make(job: Job, picture: (file: string) => Promise<ImageBitmap>): Promise<Made> {
  const { w, h, choice: c, art: d } = job
  if (d.floor) return { kind: 'slabs', slabs: cutFloor(d.floor, c.scale) }
  return { kind: 'tesserae', laid: lay(await cartoon(job, picture), { width: w, size: stoneSize(w, h, c.tessera), variety: c.variety, seed: c.design.length * 13 + Math.round(w * 100) }) }
}
