import { border, Brush, cross, frame, garden, INK, poly, scrolls, stars, type P2 } from './draw'
import { cutFloor, type Slabs } from './floors'
import { sketch, steps, type Cartoon, type Laid } from './lay'
import { scene } from './scenes'
import type { Art, GroundId, Placement } from './library'

/** One piece of work: everything that decides how a surface is laid. Surfaces of the same shape and choice share it. */
export interface Job { w: number; h: number; outline: P2[]; holes: P2[][]; art: Art; choice: Placement }
export type Made = { kind: 'tesserae'; laid: Laid } | { kind: 'slabs'; slabs: Slabs }

/** No surface is given more stones than this. A larger one gets larger stones, as high vaults did. */
export const MOST = 260_000
export const stoneSize = (w: number, h: number, mm: number) => Math.max(mm / 1000, Math.sqrt((w * h) / MOST))

export const GROUNDS: Record<GroundId, string> = { gold: INK.gold, night: INK.night, white: INK.white, green: INK.green }

/** The largest round that fits a surface, with its like on the other side where an arch takes the middle away. */
export function rounds(outline: P2[], edge: number): { x: number; y: number; r: number }[] {
  const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
  const within = (x: number, y: number) => { let hit = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [ax, ay] = outline[i], [bx, by] = outline[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit } return hit }
  const room = (x: number, y: number) => (within(x, y) ? Math.min(...outline.map(([ax, ay], i) => { const [bx, by] = outline[(i + 1) % outline.length], l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t) })) : 0)
  // Only an arch is this much in the way. Everything else keeps its picture in the middle.
  if (within(mid.x, mid.y)) return [{ ...mid, r: Math.min(x1 - x0, y1 - y0) / 2 - edge * 1.25 }]
  let best = { x: x0, y: y0, r: 0 }, step = (x1 - x0) / 40
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 40; j++) { const x = x0 + i * step, y = y0 + ((y1 - y0) * j) / 40, r = room(x, y); if (r > best.r) best = { x, y, r } }
  for (let n = 0; n < 6; n++) { step /= 2; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = best.x + i * step, y = best.y + j * step, r = room(x, y); if (r > best.r && x < mid.x) best = { x, y, r } } }
  const r = best.r - edge * 1.1; return r > 0.15 ? [{ ...best, r }, { x: x0 + x1 - best.x, y: best.y, r }] : []
}
/** Scenes drawn small, kept for the quick state: the same one is often wanted again at once, for a slider or for the next vault. */
const small = new Map<string, Brush>()
function stamp(id: string) {
  let b = small.get(id); if (b) { small.delete(id); small.set(id, b); return b }
  b = new Brush(2, 2, 90); scene(b, id, 1, 1, 1); small.set(id, b); if (small.size > 16) small.delete(small.keys().next().value!)
  return b
}
/** The picture before any stone is laid. */
export async function cartoon(job: Job, picture: (file: string) => Promise<ImageBitmap>, quick = false): Promise<Cartoon> {
  const { w, h, choice: c, art: d } = job
  const size = stoneSize(w, h, c.tessera), b = new Brush(w, h, quick ? Math.min(1.5 / size, (d.file ? 480 : 320) / Math.max(w, h)) : Math.min(2.6 / size, 2600 / Math.max(w, h)))
  const edge = c.border === 'none' ? 0 : c.borderWidth, xs = job.outline.map(p => p[0]), ys = job.outline.map(p => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2 + c.x, cy = (y0 + y1) / 2 - c.y
  if (d.pattern === 'stars') stars(b, c.scale)
  else if (d.pattern === 'garden') garden(b, c.scale)
  else if (d.pattern === 'scrolls') scrolls(b, c.scale)
  else b.all(GROUNDS[c.ground])
  if (d.pattern === 'cross') cross(b, c.scale * Math.min(1, (Math.min(x1 - x0, y1 - y0) - edge * 2.2) / 3), cx, cy)
  // On a wall over an arch there are two rounds. One that is given no scene has the jewelled cross.
  if (d.scene) rounds(job.outline, edge).forEach(({ x, y, r }, i) => { const id = i ? c.beside?.replace(/^scene:/, '') : d.scene; if (id && quick) b.stamp(stamp(id), x + c.x, y - c.y, r * c.scale); else if (id) scene(b, id, x + c.x, y - c.y, r * c.scale); else cross(b, (r * c.scale) / 1.5, x + c.x, y - c.y) })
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
/** Lays the whole surface. `quick`, above 0, gives a first state to look at, in far less time, until the true one is done; it is the share of the stones it may have, 1 or less. The true one stops between its steps for as long as `pause` asks. */
export async function make(job: Job, picture: (file: string) => Promise<ImageBitmap>, quick = 0, pause?: () => Promise<void> | undefined): Promise<Made> {
  const { w, h, choice: c, art: d } = job
  if (d.floor) return { kind: 'slabs', slabs: cutFloor(d.floor, c.scale, quick ? 384 : undefined) }
  // For its moment the quick state has at most half as many stones as the true one, a little larger.
  const size = quick ? Math.max(stoneSize(w, h, c.tessera), Math.sqrt((w * h * 2) / (MOST * quick))) : stoneSize(w, h, c.tessera), how = { width: w, size, variety: c.variety, seed: c.design.length * 13 + Math.round(w * 100) }
  const drawn = await cartoon(job, picture, quick > 0); if (quick) return { kind: 'tesserae', laid: sketch(drawn, how) }
  for (const work = steps(drawn, how); ;) { const r = work.next(); if (r.done) return { kind: 'tesserae', laid: r.value }; await pause?.() }
}
