import type { Shape } from '../build/pack'
import { CHAPTERS, STORY, type ChapterId, type Scene } from '../model/story'
import { symbolsOf, type SymbolPart } from '../model/symbols'
import { CLIMAX, rows, type StoryWindow } from '../model/windows'

/** Something to read or hear at a stop. `scene` names the picture that belongs to it, and `over` says what kind of thing it is. */
export interface Reading { over?: string; title: string; text: string; quote?: string; source: string; scene?: string; silent?: boolean; then?: { title: string; text: string; quote?: string; source: string }; scholar?: { who: string; text: string; source: string; link: string } }
/** A place to pause: where to stand and look, how closely, for how long, and what is read there. */
export interface Station { x: number; z: number; yaw: number; pitch: number; hold: number; pace?: number; fov?: number; read?: Reading }

const symbol = (part: SymbolPart, title?: string): Reading => { const s = symbolsOf(part).find(x => !title || x.title === title)!; return { title: s.title, text: s.text, quote: s.quote, source: s.source, silent: s.silent } }
const spoken = (r?: Reading) => (r ? 3 + `${r.text} ${r.quote ?? ''} ${r.then ? `${r.then.text} ${r.then.quote ?? ''}` : ''} ${r.scholar?.text ?? ''}`.split(' ').length / 2.9 : 1)
const chapter = (id: ChapterId): Reading => { const c = CHAPTERS[id] as { title: string; text: string; source: string; quote?: string }; return { over: 'The story so far', title: c.title, text: c.text, quote: c.quote, source: c.source } }

/** What one side of a pair says to someone standing before it. */
export function telling(id: string, side: StoryWindow['side']): Reading {
  const p = STORY.find(p => p.id === id)!, s: Scene = p[side]
  return { over: side === 'type' ? 'The promise' : 'The fulfilment', title: s.title, text: s.text, quote: s.quote, source: s.source, scene: s.scene, scholar: side === 'type' ? undefined : p.scholar, then: side === 'type' ? undefined : { title: p.parallel.who, text: p.parallel.text, quote: p.parallel.quote, source: p.parallel.source } }
}

const H = Math.PI / 2
/** The way a bishop would go on a feast: from the open air, through the great door, to the foot of the altar. */
export function way(s: Shape): Station[] {
  const l = s.plan, g = l.g, west = l.west, door = west + l.front + l.portal, maze = l.corner + Math.min(l.nave - 2, Math.max(1, Math.round(l.nave * 0.55))) * g.L, aside = Math.min(1.35, g.a * 0.2)
  return [
    { x: 0, z: door + 44, yaw: 0, pitch: 0.48, hold: 7, read: symbol('towers') },
    { x: 0, z: door + 13, yaw: 0, pitch: 0.34, hold: 7, pace: 3, read: symbol('portals', 'Christ the door') },
    { x: aside, z: door + 1.5, yaw: 0.12, pitch: 0.42, hold: 3, read: symbol('portals', 'Three doors') },
    { x: aside, z: west - 2, yaw: 0, pitch: 0.1, hold: 1, read: symbol('nave') },
    { x: 0, z: west - g.L * 1.1, yaw: 0, pitch: 0.3, hold: 8, pace: 1.1, read: symbol('nave', 'The body and the people') },
    { x: 0, z: maze + 7.5, yaw: 0, pitch: 0.72, hold: 6, read: symbol('vault') },
    { x: 0, z: maze, yaw: Math.PI, pitch: 0.4, hold: 8, read: symbol('window', 'Holy Scripture') },
    { x: 0, z: l.corner + 2, yaw: Math.PI * 2, pitch: 0.22, hold: 2, read: symbol('pier') },
    { x: 0, z: 1.2, yaw: Math.PI * 2, pitch: 1.35, hold: 6, read: symbol('crossing') },
    { x: 0, z: 0.6, yaw: Math.PI * 2 + H, pitch: 0.4, hold: 5, read: symbol('plan', 'A body with outstretched arms') },
    { x: 0, z: -l.corner + 0.8, yaw: Math.PI * 2, pitch: 0.12, hold: 5, read: symbol('choir', 'Angels and the just') },
    { x: aside * 0.9, z: -l.corner - Math.max(1, l.choir - 1) * g.L + 3, yaw: Math.PI * 2, pitch: 0.5, hold: 8, read: symbol('light', 'The city without a sun') },
    { x: 0, z: -l.east + Math.min(5.4, l.choir * g.L * 0.4), yaw: Math.PI * 2, pitch: 0.1, hold: 14, pace: 1, read: symbol('altar', 'Christ') },
  ]
}

/** Genesis to Christ: from the west door to the altar, turning at every window from the promise to its answer. */
export function tale(s: Shape): Station[] {
  const l = s.plan, g = l.g, at = rows(l), aisle = s.windows.aisle, mid = aisle.sill + (aisle.spring + aisle.rise - aisle.sill) * 0.5, reach = (i: number) => Math.abs(s.story[i]?.x ?? g.outer), up = (i: number) => Math.atan2(mid - 1.7, reach(i)), out: Station[] = []
  const fov = (i: number) => Math.min(46, Math.max(16, (2 * Math.atan2((aisle.spring + aisle.rise - aisle.sill) * 0.52, reach(i)) * 180) / Math.PI)), stop = (x: Omit<Station, 'hold'>) => out.push({ ...x, hold: spoken(x.read) })
  let told: ChapterId | null = null
  at.forEach((z, i) => {
    for (const id of s.story[i]?.pairs ?? []) {
      const p = STORY.find(p => p.id === id)!
      if (p.chapter !== told) { told = p.chapter; stop({ x: 0, z: z + 2.5, yaw: 0, pitch: 0.2, read: chapter(told) }) }
      stop({ x: 0, z, yaw: H, pitch: up(i), fov: fov(i), read: telling(id, 'type') }); stop({ x: 0, z, yaw: -H, pitch: up(i), fov: fov(i), read: telling(id, 'fulfilment') })
    }
  })
  // The greatest scenes are kept for the last: the arms, the altar, and the wheel over the way out.
  const rose = Math.atan2(g.H * 0.78 - 1.7, l.south), altar = -l.east + Math.min(6, l.choir * g.L * 0.45), apse = Math.atan2((g.triTop + g.H) / 2 - 1.7, altar + l.east + g.a), wheel = Math.atan2(g.H * 0.78 - 1.7, l.west)
  for (const [id, yaw] of [[CLIMAX.south, -H], [CLIMAX.north, H]] as const) for (const side of ['type', 'fulfilment'] as const) stop({ x: 0, z: 0.5, yaw, pitch: rose, fov: 34, read: telling(id, side) })
  for (const side of ['type', 'fulfilment'] as const) stop({ x: 0, z: altar, yaw: 0, pitch: apse, fov: 42, read: telling(CLIMAX.altar, side) })
  for (const side of ['type', 'fulfilment'] as const) stop({ x: 0, z: 2.5, yaw: Math.PI, pitch: wheel, fov: 26, read: telling(CLIMAX.rose, side) })
  stop({ x: 0, z: 2.5, yaw: Math.PI, pitch: wheel, fov: 40, read: { ...chapter('fulness'), over: 'And now' } })
  return out
}

const ease = (t: number) => t * t * (3 - 2 * t)
export interface Pose { x: number; z: number; yaw: number; pitch: number; fov: number; station: number; done: boolean }

/** Where the walker is t seconds after setting out. */
export function follow(list: Station[], t: number): Pose {
  for (let i = 0; i < list.length; i++) {
    const s = list[i], last = i === list.length - 1
    if (t < s.hold || last) return { x: s.x, z: s.z, yaw: s.yaw, pitch: s.pitch, fov: s.fov ?? 50, station: i, done: last && t >= s.hold }
    t -= s.hold
    const n = list[i + 1], far = Math.hypot(n.x - s.x, n.z - s.z), long = Math.max(far / (n.pace ?? 1.7), Math.abs(n.yaw - s.yaw) / 0.75, Math.abs(n.pitch - s.pitch) / 0.28, 1.5)
    if (t < long) {
      const u = t / long, e = ease(u)
      // Eyes come down to the path while the feet are moving.
      const calm = far > 6 ? Math.sin(u * Math.PI) ** 0.8 * 0.55 : 0, pitch = s.pitch + (n.pitch - s.pitch) * e
      return { x: s.x + (n.x - s.x) * e, z: s.z + (n.z - s.z) * e, yaw: s.yaw + (n.yaw - s.yaw) * e, pitch: pitch + (0.1 - pitch) * calm, fov: (s.fov ?? 50) + ((n.fov ?? 50) - (s.fov ?? 50)) * e, station: u < 0.6 ? i : i + 1, done: false }
    }
    t -= long
  }
  return { x: 0, z: 0, yaw: 0, pitch: 0, fov: 50, station: 0, done: true }
}
