import type { Plan } from '../model/plan'

/**
 * Where the church is cut for its drawings. Places are counted in bays and storeys and not in metres, so that a cut
 * through the middle of a bay stays in the middle of that bay when the church grows.
 */
export interface Cut {
  id: string
  /** A point that the line passes through: 0 is the middle of the crossing, 1 the piers, 2 the outer wall, and 3, 4 and on the bays beyond it. West and south are positive. */
  x: number; z: number
  /** Which way the drawing looks, in degrees: 0 is east, 90 south, 180 west, 270 north. */
  turn: number
  /** How far beyond the cut is drawn, in metres. None is all of it. */
  deep?: number
  name?: string
}
/** A plan, cut level at a height counted in storeys: 0 is the floor, 1 the top of the arcade, 2 of the triforium, 3 of the vault, 4 the ridge, 5 the top of the spires. Below the floor it is counted in metres. */
export interface Level { id: string; y: number; name?: string }
export interface DrawingsDesign { cuts: Cut[]; levels: Level[]; /** Dark ink on white paper. */ white?: true }
export const MOST = 12
export const DRAWINGS_DEFAULT: DrawingsDesign = {
  cuts: [{ id: 'a', x: 0, z: 3.5, turn: 0 }, { id: 'b', x: 0, z: 0, turn: 90 }, { id: 'c', x: 0, z: 0, turn: 0 }],
  levels: [{ id: '1', y: 0.3 }, { id: '2', y: 1.5 }, { id: '3', y: 2.5 }, { id: '4', y: 6 }],
}

const within = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
export const angle = (v: number) => ((v % 360) + 360) % 360
const named = (x: { name?: unknown }) => (typeof x.name === 'string' && x.name.trim() ? { name: x.name.trim().slice(0, 40) } : {})
/** Reads what a file says, and leaves out whatever makes no sense. */
export function readDrawings(x: unknown): DrawingsDesign {
  const s = (x && typeof x === 'object' ? x : {}) as { cuts?: unknown; levels?: unknown; white?: unknown }
  const list = (v: unknown) => { const seen = new Set<string>(); return (Array.isArray(v) ? v : []).filter((q): q is Record<string, unknown> => { const id: unknown = q?.id; if (typeof id !== 'string' || !/^[\w-]{1,40}$/.test(id) || seen.has(id)) return false; seen.add(id); return true }) }
  const cuts = list(s.cuts).flatMap((c): Cut[] => (within(c.x, -60, 60) && within(c.z, -60, 60) && within(c.turn, -1e4, 1e4) ? [{ id: c.id as string, x: c.x, z: c.z, turn: angle(c.turn), ...(within(c.deep, 0.5, 500) ? { deep: c.deep } : {}), ...named(c) }] : [])).slice(0, MOST)
  const levels = list(s.levels).flatMap((l): Level[] => (within(l.y, -40, 6) ? [{ id: l.id as string, y: l.y, ...named(l) }] : [])).slice(0, MOST)
  return { cuts: cuts.length ? cuts : DRAWINGS_DEFAULT.cuts, levels: levels.length ? levels : DRAWINGS_DEFAULT.levels, ...(s.white === true ? { white: true as const } : {}) }
}

/** From bays to metres, and back. Both arms have the same steps. */
export const metresAt = (v: number, l: Plan) => { const a = Math.abs(v); return Math.sign(v) * (a <= 1 ? a * l.g.a : a <= 2 ? l.g.a + (a - 1) * l.g.A : l.corner + (a - 2) * l.g.L) }
export const baysAt = (v: number, l: Plan) => { const a = Math.abs(v); return Math.sign(v) * (a <= l.g.a ? a / l.g.a : a <= l.corner ? 1 + (a - l.g.a) / l.g.A : 2 + (a - l.corner) / l.g.L) }
/** The storeys, each above the last whatever the design says. */
export const storeys = (l: Plan) => { const g = l.g, out = [0]; for (const y of [g.arcadeTop, g.triTop, g.H, g.wallTop + g.roofRise, Math.max(l.towerTop + l.spire, l.dome?.top ?? 0)]) out.push(Math.max(y, out[out.length - 1] + 0.5)); return out }
export const heightAt = (v: number, l: Plan) => { const s = storeys(l), i = Math.min(s.length - 2, Math.floor(v)); return v <= 0 ? v : v >= 5 ? s[5] + (v - 5) * 3 : s[i] + (v - i) * (s[i + 1] - s[i]) }
export const storeyAt = (y: number, l: Plan) => { const s = storeys(l); if (y <= 0) return y; if (y >= s[5]) return Math.min(6, 5 + (y - s[5]) / 3); const i = s.findIndex((v, k) => k < 5 && y >= v && y < s[k + 1]); return i + (y - s[i]) / (s[i + 1] - s[i]) }

/** Looking along the floor: the way the drawing faces, and its right hand, as x and z. */
export const ways = (turn: number) => { const t = (turn * Math.PI) / 180, round = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v), c = round(Math.cos(t)), s = round(Math.sin(t)); return { look: [s, 0 - c] as const, right: [c, s] as const } }
export const square = (turn: number) => Math.abs(angle(turn + 45) % 90 - 45) < 0.05

/** One roof and the ground it covers, for framing a drawing and for the small key beside it. */
export interface Patch { x0: number; x1: number; z0: number; z1: number; top: number }
export function patches(l: Plan): Patch[] {
  const g = l.g, out = g.outer + g.bd, roof = g.wallTop + g.roofRise, p = (x0: number, x1: number, z0: number, z1: number, top: number): Patch => ({ x0, x1, z0, z1, top }), r = l.round - l.east
  return [...(l.dome ? [p(-l.dome.S, l.dome.S, -l.dome.S, l.dome.S, l.dome.top)] : []), p(-out, out, -l.east, l.west, roof), p(-l.south - l.front - l.portal, l.south + l.front + l.portal, -out, out, roof), p(-r, r, -l.round, -l.east, roof), ...(l.far > l.round + 0.1 ? [p(-l.open - 1, l.open + 1, -l.far, -l.east, g.arcadeTop + 2)] : []), ...[1, -1].map(s => p(Math.min(s * l.towerIn, s * l.towerOut), Math.max(s * l.towerIn, s * l.towerOut), l.west - g.L * 0.5, l.west + l.front, l.towerTop + l.spire)), p(-g.a, g.a, l.west, l.west + l.front + l.portal, roof)]
}
/** How much of the church a line meets, along its right hand from the origin, and how high that part rises. Null is a line that misses it. */
export function met(l: Plan, x: number, z: number, turn: number): { from: number; to: number; top: number } | null {
  const { right: [rx, rz] } = ways(turn), base = x * rx + z * rz; let from = Infinity, to = -Infinity, top = 0
  for (const p of patches(l)) {
    let a = -Infinity, b = Infinity
    for (const [o, d, lo, hi] of [[x, rx, p.x0, p.x1], [z, rz, p.z0, p.z1]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { a = Infinity; b = -Infinity } continue } const s = (lo - o) / d, t = (hi - o) / d; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t)) }
    if (a < b) { from = Math.min(from, base + a); to = Math.max(to, base + b); top = Math.max(top, p.top) }
  }
  return to > from ? { from, to, top } : null
}

/** Which arm a cut goes straight across, where the bay is like the one that the forces are worked out for. */
export function acrossBay(l: Plan, c: { x: number; z: number; turn: number }) { const z = metresAt(c.z, l); return square(c.turn) && angle(c.turn) % 180 < 1 && ((z > l.corner && z < l.west) || (z < -l.corner && z > -l.east)) }

const FACING = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']
export const facing = (turn: number) => FACING[Math.round(angle(turn) / 45) % 8]
/** What a cut shows, in words. */
export function placed(c: Cut, l: Plan): string {
  const x = metresAt(c.x, l), z = metresAt(c.z, l), t = angle(c.turn) % 180, side = x > 0 ? 'south' : 'north', dist = Math.abs(x)
  if (!square(c.turn)) return 'Aslant through the church'
  if (t < 1 || t > 179) return Math.abs(z) < 0.3 ? 'Through both transepts' : Math.abs(z) <= l.corner ? 'Along a transept aisle' : z > l.west ? 'Through the west front' : z > 0 ? 'Across the nave' : z > -l.east ? 'Across the choir' : z > -l.far ? 'Across the apse' : 'Beyond the east end'
  return dist < 0.3 ? 'Along the middle' : dist < l.g.a ? 'Along the nave' : dist <= l.corner ? `Along the ${side} aisle` : dist < l.south + l.front + l.portal ? `Across the ${side} transept` : 'Beyond the transept'
}
const STOREYS = ['Floor', 'Triforium', 'Windows', 'Roof space', 'Spires']
export const storeyName = (v: Level) => v.name ?? (v.y < 0 ? 'Crypt' : v.y >= 5 ? 'From above' : STOREYS[Math.floor(v.y)])
export const letter = (i: number) => String.fromCharCode(65 + i)

/** Another cut beside the one in hand: the next bay along, or the next one that is not yet taken. */
export function another(list: Cut[], now: Cut, l: Plan, id: string): Cut {
  const along = angle(now.turn) % 180 > 45 && angle(now.turn) % 180 < 135, key = along ? 'x' : 'z', far = along ? 2 + l.transept : 2 + l.nave, near = along ? -far : -2 - l.choir
  const taken = (v: number) => list.some(c => Math.abs(c.turn % 180 - now.turn % 180) < 1 && Math.abs(c[key] - v) < 0.25)
  for (let n = 1; n < 2 * (far - near); n++) for (const s of [1, -1]) { const v = now[key] + s * n; if (v <= far && v >= near && !taken(v)) return { id, x: now.x, z: now.z, turn: now.turn, [key]: v, ...(now.deep ? { deep: now.deep } : {}) } }
  return { ...now, id, name: undefined }
}
/** Another plan: the crypt if there is one that has no plan yet, or else the widest gap between two that are there. */
export function anotherLevel(list: Level[], l: Plan, id: string): Level {
  if (l.crypt && !list.some(v => v.y < 0)) return { id, y: Math.min(-0.3, l.crypt.floor + 1.5) }
  const ys = [0, ...list.map(v => v.y).filter(v => v > 0 && v < 5), 5].sort((a, b) => a - b); let best = 0.5, gap = 0
  for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > gap + 1e-9) { gap = ys[i] - ys[i - 1]; best = (ys[i] + ys[i - 1]) / 2 }
  return { id, y: Math.round(best * 100) / 100 }
}
