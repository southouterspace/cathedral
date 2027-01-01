import type { Shape } from '../build/pack'
import type { Placement } from '../mosaic/library'
import { CHAPTERS, LIFE_ORDER, pairOfScene, STORY, type ChapterId, type Scene, type StoryPair } from '../model/story'
import { symbolsOf, type SymbolPart } from '../model/symbols'
import type { StoryWindow } from '../model/windows'
import { picturesFor } from './programme'
import { overAltar, scenesOn, sideOf, stages, storyOnly } from './route'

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

/** What was chosen for the glass and the mosaic, so that the guide tells what is there. */
export interface Chosen { pictures?: string; mosaic?: readonly Placement[] }
/** Genesis to Christ: from the west door to the altar, turning at every window from the promise to its answer. Nothing is told twice at length. */
export function tale(s: Shape, { pictures = '', mosaic = [] }: Chosen = {}): Station[] {
  const l = s.plan, g = l.g, aisle = s.windows.aisle, mid = aisle.sill + (aisle.spring + aisle.rise - aisle.sill) * 0.5, reach = Math.abs(s.story[0]?.x ?? g.outer), up = Math.atan2(mid - 1.7, reach), out: Station[] = []
  const fov = Math.min(46, Math.max(16, (2 * Math.atan2((aisle.spring + aisle.rise - aisle.sill) * 0.52, reach) * 180) / Math.PI)), stop = (x: Omit<Station, 'hold'>) => out.push({ ...x, hold: spoken(x.read) })
  const heard = new Set<string>(), begun = new Set<ChapterId>(), known = (p: StoryPair) => heard.has(p.type.scene) && heard.has(p.fulfilment.scene)
  const tell = (x: Omit<Station, 'hold' | 'read'>, p: StoryPair, side: 'type' | 'fulfilment') => { const id = p[side].scene; if (!heard.has(id)) { heard.add(id); stop({ ...x, read: telling(p.id, side) }) } }
  /** The pairs among these pictures of which something has not been told. */
  const fresh = (list: readonly string[]) => [...new Set(storyOnly(list).filter(x => !heard.has(x)).map(x => pairOfScene(x)!))]
  const walls = mosaic.filter(m => m.surface.startsWith('spandrel, nave')).flatMap(m => scenesOn(m, m.surface.endsWith('south side'))).filter(x => LIFE_ORDER.includes(x))
  stages(s, pictures).forEach((row, i) => {
    const pairs = fresh([...row.north, ...row.south])
    for (const p of pairs) {
      if (!begun.has(p.chapter)) { begun.add(p.chapter); stop({ x: 0, z: row.z + 2.5, yaw: 0, pitch: 0.2, read: chapter(p.chapter) }) }
      // The promise first, wherever in the row it stands.
      for (const side of ['type', 'fulfilment'] as const) { const id = p[side].scene, north = row.north.includes(id); if (north || row.south.includes(id)) tell({ x: 0, z: row.z, yaw: north ? H : -H, pitch: up, fov }, p, side) }
    }
    if (!pairs.length) for (const [list, yaw] of [[row.north, H], [row.south, -H]] as const) if (list.length > 1) stop({ x: 0, z: row.z, yaw, pitch: up, fov, read: again(list) })
    if (!i && walls.length > 7) stop({ x: 0, z: row.z, yaw: 0, pitch: 0.42, fov: 60, read: { over: 'Above the arches', title: 'The Gospel, in its own order', text: `Beside you each promise stands with its answer, so the Gospel is not met in order. Above the arches it is: ${walls.length} pictures, from side to side and bay by bay, from ${name(walls[0])} to ${name(walls.at(-1)!)}.`, quote: 'read by looking at the walls what they cannot read in books', source: 'Gregory the Great, Letters IX.105' } })
  })
  // The greatest scenes are kept for the last: the arms, the altar, and the wheel over the way out.
  const rose = Math.atan2(g.H * 0.78 - 1.7, l.south), altar = -l.east + Math.min(6, l.choir * g.L * 0.45), apse = Math.atan2((g.triTop + g.H) / 2 - 1.7, altar + l.east + g.a), wheel = Math.atan2(g.H * 0.78 - 1.7, l.west), both = ['type', 'fulfilment'] as const
  const west = storyOnly(picturesFor(s, 'rose', 0, pictures)), over = overAltar(s, pictures, mosaic)
  const look = (list: readonly string[], x: (i: number) => Omit<Station, 'hold' | 'read'>) => fresh(list).forEach((p, i) => both.forEach(side => { if (list.includes(p[side].scene)) tell(x(i), p, side) }))
  look(storyOnly(picturesFor(s, 'rose2', 0, pictures)), i => ({ x: 0, z: 0.5, yaw: i % 2 ? H : -H, pitch: rose, fov: 34 }))
  const east = { x: 0, z: altar, yaw: 0, pitch: apse, fov: 42 }, news = fresh(over.filter(x => !west.includes(x))).length
  look(over.filter(x => !west.includes(x)), () => east)
  // Whoever has heard it all on the way is still brought to the Cross.
  if (!news) { const cross = pairOfScene('crucifixion')!; if (over.includes('crucifixion')) stop({ ...east, read: { ...telling(cross.id, 'fulfilment'), over: 'Over the altar' } }); stop({ x: 0, z: altar, yaw: 0, pitch: 0.1, read: symbol('altar', 'Christ') }) }
  const back = { x: 0, z: 2.5, yaw: Math.PI, pitch: wheel, fov: 26 }, last = pairOfScene('majesty')!
  if (west.includes('majesty') && known(last)) stop({ ...back, read: { ...telling(last.id, 'fulfilment'), over: 'Over the way out' } })
  look(west, () => back)
  stop({ ...back, fov: 40, read: { ...chapter('fulness'), over: 'And now' } })
  return out
}
const name = (scene: string) => { const p = pairOfScene(scene)!; return p[sideOf(p, scene)].title }
/** Scenes that were all told before, seen once more in a row. */
const again = (list: readonly string[]): Reading => ({ over: 'Now in order', title: `${name(list[0])} to ${name(list.at(-1)!)}`, text: `You have met these beside their promises. Here they follow one another: ${list.map(name).join(', ')}.`, source: list.map(x => { const p = pairOfScene(x)!; return p[sideOf(p, x)].source }).join('; ') })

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
