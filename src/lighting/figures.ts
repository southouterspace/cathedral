import { FIXTURE, isOutside, levelOf, sceneOf, wattsOf, type Group, type LightingDesign, type Scene } from './design'
import type { Lamp } from './place'
import type { Eye, Plane, PlaneId } from './survey'
import type { Lit } from './trace'

/** What the lights do, group by group at full. Any scene is a sum of these, so a dimmer needs no new work. */
export type Results = Record<string, Lit>
export interface Level { mean: number; least: number; most: number }
/** What the trade asks for while people read and the priest is at the altar, in lux. The Church of England's table, which follows CIBSE. See sources.md. */
export const TARGET: Partial<Record<PlaneId, { lux: number; most: number }>> = { nave: { lux: 100, most: 200 }, aisles: { lux: 50, most: 200 }, choir: { lux: 200, most: 400 }, sanctuary: { lux: 200, most: 500 }, altar: { lux: 300, most: 750 }, priest: { lux: 200, most: 500 } }
/** The highest glare rating that is asked for where people sit and read. */
export const UGR_MOST = 22

const levels = (x: LightingDesign, s: Scene) => x.groups.filter(q => q.on).map(q => [q, levelOf(x, q.id, s)] as const).filter(([, v]) => v > 0)
/** Lux at every point of a plane in a scene. */
export function luxAt(x: LightingDesign, r: Results, plane: string, s = sceneOf(x)) {
  let out: Float32Array | null = null
  for (const [q, v] of levels(x, s)) { const a = r[q.id]?.lux[plane]; if (!a) continue; out ??= new Float32Array(a.length); for (let i = 0; i < a.length; i++) out[i] += a[i] * v }
  return out
}
export function levelOn(x: LightingDesign, r: Results, plane: string, s = sceneOf(x)): Level {
  const a = luxAt(x, r, plane, s); if (!a?.length) return { mean: 0, least: 0, most: 0 }
  // The darkest and the brightest twentieth stand for the ends, so that one point behind a pier does not speak for a nave.
  const b = [...a].sort((p, q) => p - q), at = (f: number) => b[Math.min(b.length - 1, Math.floor(f * b.length))]; return { mean: b.reduce((p, q) => p + q, 0) / b.length, least: at(0.05), most: at(0.95) }
}
/** The unified glare rating of CIE 117 at every eye. Below 10 nothing is noticed. */
export function glareAt(x: LightingDesign, r: Results, eyes: Eye[], s = sceneOf(x)) {
  const on = levels(x, s)
  return eyes.map((e, i) => { let g = 0, b = 0; for (const [q, v] of on) { const l = r[q.id]; if (l && !isOutside(q.station)) { g += (l.glare[i] ?? 0) * v * v; b += (l.around[i] ?? 0) * v } } return { ...e, ugr: g > 0 ? Math.max(0, 8 * Math.log10((0.25 / Math.max(0.05, b / Math.PI)) * g)) : 0 } })
}
export interface Load { /** Fittings that are lit in this scene, and their watts. */ count: number; watts: number; inside: number; outside: number }
/** A dimmed diode takes a little more than its share of power, and its driver a little even when it is low. */
const drawn = (v: number) => 0.04 + 0.96 * v
export function loadOf(x: LightingDesign, lamps: Lamp[], s = sceneOf(x)): Load {
  const out: Load = { count: 0, watts: 0, inside: 0, outside: 0 }
  for (const q of x.groups) { const v = levelOf(x, q.id, s); if (!q.on || v <= 0) continue; const w = wattsOf(x, q); for (const l of lamps) if (l.group === q.id) { const W = w * drawn(v * l.level); out.count++; out.watts += W; if (isOutside(q.station)) out.outside += W; else out.inside += W } }
  return out
}
/** Kilowatt hours in a year, if every scene burns for its hours. */
export const yearly = (x: LightingDesign, lamps: Lamp[]) => x.scenes.reduce((a, s) => a + (loadOf(x, lamps, s).watts * s.hours) / 1000, 0)
/** Share of the light of the lamps outside that goes past the church into the sky, and the most that the trade's guidance allows. */
export const SKY_MOST = { E1: 0, E2: 0.025, E3: 0.05, E4: 0.15 } as const, WALL_MOST = { E1: 0, E2: 5, E3: 10, E4: 25 } as const
export function skyOf(x: LightingDesign, r: Results, s = sceneOf(x)) { let all = 0, up = 0; for (const [q, v] of levels(x, s)) if (isOutside(q.station) && q.station !== 'belfry' && r[q.id]) { all += r[q.id].lumens * v; up += r[q.id].sky * v } return all ? up / all : 0 }
/** How bright the west front looks, in candela for each square metre. Old limestone is taken to throw back three tenths. */
export const frontLooks = (x: LightingDesign, r: Results, s = sceneOf(x)) => (levelOn(x, r, 'front', s).mean * 0.3) / Math.PI

export interface Note { kind: 'risk' | 'ok'; text: string; cure?: { label: string; do: (x: LightingDesign) => LightingDesign } }
const tweak = (x: LightingDesign, ids: string[], f: (q: Group) => Partial<Group>): LightingDesign => ({ ...x, groups: x.groups.map(q => (ids.includes(q.id) ? { ...q, ...f(q) } : q)) })
/** What a lighting designer would say about the scene, worst first. */
export function notes(x: LightingDesign, r: Results, planes: Plane[], eyes: Eye[]): Note[] {
  const s = sceneOf(x), out: Note[] = []
  if (s.task === 'mass') {
    const short = planes.filter(p => TARGET[p.id] && levelOn(x, r, p.id).mean < TARGET[p.id]!.lux * 0.9), over = planes.filter(p => TARGET[p.id] && levelOn(x, r, p.id).mean > TARGET[p.id]!.most * 1.05)
    if (short.length) out.push({ kind: 'risk', text: `Too dark to read or to be seen: ${short.map(p => p.name.toLowerCase()).join(', ')}.`, cure: { label: 'Balance this scene', do: y => balance(y, r) } })
    if (over.length) out.push({ kind: 'risk', text: `Brighter than it need be: ${over.map(p => p.name.toLowerCase()).join(', ')}.`, cure: { label: 'Balance this scene', do: y => balance(y, r) } })
    const nave = levelOn(x, r, 'nave').mean, altar = levelOn(x, r, 'altar').mean; if (!short.length && altar < nave * 1.5) out.push({ kind: 'risk', text: 'The altar is hardly brighter than the nave, so the eye is not led to it.' })
  }
  const worst = glareAt(x, r, eyes).filter(e => e.look[2] < 0).sort((a, b) => b.ugr - a.ugr)[0]
  if (worst && worst.ugr > UGR_MOST) { const i = eyes.findIndex(e => e.at === worst.at || (e.name === worst.name && e.at.every((v, k) => v === worst.at[k]))), by = levels(x, s).filter(([q]) => !isOutside(q.station)).sort((a, b) => (r[b[0].id]?.glare[i] ?? 0) * b[1] ** 2 - (r[a[0].id]?.glare[i] ?? 0) * a[1] ** 2)[0]?.[0]
    out.push({ kind: 'risk', text: `${worst.name}: lights dazzle whoever looks ahead.`, ...(by && by.louvre < 1 && !['lantern', 'crown', 'candles'].includes(by.fixture) ? { cure: { label: 'Fit deeper louvres', do: y => tweak(y, [by.id], () => ({ louvre: 1 })) } } : by ? { cure: { label: 'Dim what dazzles', do: y => ({ ...y, scenes: y.scenes.map(q => (q.id === s.id ? { ...q, levels: { ...q.levels, [by.id]: (q.levels[by.id] ?? 0) * 0.7 } } : q)) }) } } : {}) }) }
  const sky = skyOf(x, r), top = SKY_MOST[x.zone]
  if (sky > Math.max(top, 0.02)) { const bad = x.groups.filter(q => q.on && isOutside(q.station) && levelOf(x, q.id) > 0 && r[q.id] && q.station !== 'belfry' && r[q.id].sky / Math.max(1, r[q.id].lumens) > Math.max(0.02, top)); out.push({ kind: 'risk', text: `${Math.round(sky * 100)}% of the light outside misses the church and goes into the sky. No more than ${top * 100}% is asked for here.`, ...(bad.some(q => q.beam > 8) ? { cure: { label: 'Narrow those beams', do: y => tweak(y, bad.map(q => q.id), q => ({ beam: Math.max(8, Math.round(q.beam * 0.75)) })) } } : {}) }) }
  const looks = frontLooks(x, r); if (looks > WALL_MOST[x.zone] * 1.05 && WALL_MOST[x.zone] > 0) out.push({ kind: 'risk', text: 'The west front is brighter than is asked for in such surroundings.' })
  return out
}

/** Sets the dimmers so that every place has the light its work asks for, moving them as little as it can. */
export function balance(x: LightingDesign, r: Results): LightingDesign {
  const s = sceneOf(x), use = x.groups.filter(q => q.on && !isOutside(q.station) && r[q.id] && !['statues', 'crucifix'].includes(q.station)), goal: Partial<Record<PlaneId, number>> = { nave: 130, aisles: 90, choir: 220, sanctuary: 240, altar: 380, priest: 280, vault: 45 }
  const planes = (Object.keys(goal) as PlaneId[]).filter(p => use.some(q => r[q.id].lux[p]?.length)), mean = (a?: Float32Array) => (a?.length ? a.reduce((p, q) => p + q, 0) / a.length : 0)
  const fixed = planes.map(p => x.groups.filter(q => q.on && !use.includes(q)).reduce((a, q) => a + mean(r[q.id]?.lux[p]) * levelOf(x, q.id), 0)), A = planes.map(p => use.map(q => mean(r[q.id].lux[p]) / goal[p]!)), b = planes.map((p, i) => 1 - fixed[i] / goal[p]!), v0 = use.map(q => levelOf(x, q.id)), v = v0.map(a => Math.max(0.05, a)), keep = 0.03
  const size = A.reduce((a, row) => a + row.reduce((c, e) => c + e * e, 0), 0) + keep
  for (let n = 0; n < 3000; n++) { const miss = A.map((row, i) => row.reduce((a, e, j) => a + e * v[j], 0) - b[i]); for (let j = 0; j < v.length; j++) v[j] = Math.min(1, Math.max(0, v[j] - (miss.reduce((a, e, i) => a + e * A[i][j], 0) + keep * (v[j] - v0[j])) / size)) }
  const now = Object.fromEntries(use.map((q, j) => [q.id, Math.round(v[j] * 100) / 100])); return { ...x, scenes: x.scenes.map(q => (q.id === s.id ? { ...q, levels: { ...q.levels, ...now } } : q)) }
}

/** The list of fittings, as a contractor is given it. */
export function schedule(x: LightingDesign, lamps: Lamp[]) {
  return x.groups.filter(q => q.on).map((q, i) => ({ q, mark: `L${i + 1}`, count: lamps.filter(l => l.group === q.id).length, watts: wattsOf(x, q), ra: FIXTURE[q.fixture].ra }))
}
