import type { Shape } from '../build/pack'
import { LEAF, lightId, readPictures } from '../model/glazing'
import { STORY } from '../model/story'
import { CLIMAX } from '../model/windows'
import { iconById, type IconId } from './icons'

/**
 * What the windows tell, from the ground up. Low windows teach the pilgrims beside them, the choir looks on the Passion,
 * and the light above the altar belongs to the Lord in glory. Each list is one window; a kind of window has several.
 */
const PROGRAMME: Record<string, IconId[][]> = {
  // High nave: the signs of Christ and the witnesses to him.
  window: [['matthew', 'chi-rho', 'andrew', 'majesty'], ['mark', 'alpha-omega', 'james-great', 'lamb'], ['luke', 'pelican', 'philip', 'chalice'], ['john', 'lion-judah', 'bartholomew', 'vine'], ['keys', 'thomas', 'dove', 'star-of-jacob']],
  // Aisles: stories read close to.
  aisle: [['ark', 'annunciation', 'virgin-child', 'dove'], ['andrew', 'james-great', 'john-apostle', 'paul'], ['philip', 'bartholomew', 'thomas', 'keys'], ['matthew-apostle', 'james-less', 'simon', 'matthias'], ['seven-lamps', 'hand-of-god', 'chalice', 'jude']],
  corner: [['matthew', 'mark', 'luke', 'john']],
  // The Passion stands over the altar, and leads to glory on either side.
  apse: [['scourges', 'thorns', 'lance-sponge'], ['nails', 'chalice', 'lamb'], ['pelican', 'vine', 'dove'], ['hand-of-god', 'seven-lamps', 'alpha-omega']],
  chapel: [['star-of-jacob', 'annunciation', 'virgin-child'], ['lily', 'garden', 'maria'], ['twelve-stars', 'virgin-child', 'crucifixion'], ['thorns', 'lance-sponge', 'pelican'], ['chalice', 'vine', 'lamb']],
  rose: [['andrew', 'james-great', 'john-apostle', 'philip', 'bartholomew', 'thomas', 'matthew-apostle', 'james-less', 'simon', 'jude', 'matthias', 'keys']],
  rose2: [['matthew', 'mark', 'luke', 'john', 'star-of-jacob', 'lily', 'maria', 'twelve-stars']],
  lancet: [['ark', 'star-of-jacob', 'hand-of-god'], ['keys', 'paul', 'lamb'], ['garden', 'annunciation', 'virgin-child']],
  side: [['vine', 'pelican', 'chalice', 'dove']],
  wall: [['matthew', 'mark', 'luke', 'john', 'lamb', 'majesty']],
}

const pair = (id: string) => STORY.find(p => p.id === id)!
/** The scenes a window shows, from the ground up. Scenes not yet drawn are left to the glazier's pattern. */
export function picturesFor(s: Shape, pane: string, i: number, chosen = ''): string[] {
  // A window that stands alone keeps the picture it had among the others.
  const own = s.alone[pane]; if (own) return picturesFor(s, own.pane, (typeof own.turn === 'number' ? own.turn : own.turn[i % own.turn.length]) % s.sheets[own.pane].count, chosen)
  const list = PROGRAMME[pane] ?? [], usual: string[] = list[i % Math.max(1, list.length)] ?? [], drawn = (l: string[]) => l.filter(x => x === LEAF || iconById(x))
  if (s.scope !== 'church') return usual
  // What someone chose for this window comes before what it usually tells.
  const mine = chosen ? readPictures(chosen).get(lightId(s, pane, i)) : undefined; if (mine) return drawn(mine)
  const w = pane === 'aisle' ? s.story.find(w => w.layer === i) : undefined
  if (w) { const scenes = drawn(w.pairs.map(id => pair(id)[w.side].scene)); return scenes.length ? scenes : usual }
  if (pane === 'aisle') return PROGRAMME.aisle[1 + ((i - s.story.length) % 3)]
  const over = pair(CLIMAX.altar), glory = pair(CLIMAX.rose)
  if (pane === 'apse' && i === (s.plan.sides - 1) / 2) return drawn([over.type.scene, over.fulfilment.scene, 'majesty'])
  if (pane === 'rose') return drawn([glory.fulfilment.scene, glory.type.scene, ...usual])
  if (pane === 'rose2') { const scenes = [CLIMAX.south, CLIMAX.north].flatMap(id => [pair(id).fulfilment.scene, pair(id).type.scene]); return drawn([...scenes, ...usual]) }
  return usual
}
