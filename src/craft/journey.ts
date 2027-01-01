import type { Shape } from '../build/pack'
import { asMet, climb, LEAF, lightId, readPictures, writePictures, type Light } from '../model/glazing'
import { STATUES } from '../model/statues'
import { CHAPTERS, LIFE_ORDER, pairOfScene, STORY, WHY_PAIRS, type ChapterId, type StoryPair } from '../model/story'
import { designById, place } from '../mosaic/library'
import { one, overAltar, sceneOf, scenesOn, sideOf, stages, storyOnly, type Stage } from '../view/route'
import { tale } from '../view/procession'
import { raise, shownIn, standingIn, titleOf, type Raised } from './furnish'
import { finding, gradeOf, round, worst, type Finding } from './judge'
import { createMeasures, type Measures } from './measures'
import type { Work } from './work'
import { defineTool } from './workshop'

/** What the story asks of a church, and who asked it first. Shown with the tool, so that an order is never only a taste. */
export const WARRANT = [
  { says: 'Promise and answer are set opposite each other, so that each is read by the other.', source: 'Bede, Lives of the Abbots, on the pictures at Jarrow about the year 685', quote: 'the serpent raised up by Moses in the desert was illustrated by the Son of Man exalted on the Cross' },
  { says: 'Pictures teach those who cannot read, so they must be clear to someone who knows nothing of the story.', source: 'Gregory the Great, Letters IX.105', quote: 'read by looking at the walls what they cannot read in books' },
  { says: 'Nilus tells a builder to fill the church on both sides with the Old and the New Testament, and to set one cross in the sanctuary, at the east.', source: 'Nilus of Ancyra, Letters IV.61, to Olympiodorus' },
  { says: 'The story begins with God making all things good, and comes down to the present days of the Church.', source: 'Augustine, On the Catechising of the Uninstructed 6.10', quote: 'start with the fact that God made all things very good' },
  { says: 'Pictures of the Gospel in order, high on the walls of the nave, stood in the great churches of Rome. At Old Saint Peter’s the two Testaments faced each other.', source: 'The New Cambridge History of the Bible II, The Bible in public art, 600–1050' },
]

const shapeOf = (r: Raised) => r.s as Shape
const sceneName = (id: string) => { const p = pairOfScene(one(id)); return p ? p[sideOf(p, one(id))].title : titleOf(id) }
const naveRows = (r: Raised) => stages(shapeOf(r)).filter(x => x.arm === 'nave')
const windowOf = (r: Raised, row: Stage, side: 'north' | 'south') => r.lights.find(l => l.id === `aisle ${row.id} ${side}`)!

/** Shares the pairs among the bays: as evenly as may be, and with as few bays as may be that hold the end of one chapter and the start of the next. */
export function share(pairs: readonly StoryPair[], bays: number, most: number): StoryPair[][] {
  const n = pairs.length, best = Array.from({ length: bays + 1 }, () => Array<number>(n + 1).fill(Infinity)), from = best.map(r => r.map(() => 0)), least = n >= bays ? 1 : 0; best[0][0] = 0
  for (let b = 1; b <= bays; b++) for (let i = 0; i <= n; i++) for (let k = least; k <= Math.min(most, i); k++) {
    const c = best[b - 1][i - k] + k * k + 4 * Math.max(0, new Set(pairs.slice(i - k, i).map(p => p.chapter)).size - 1); if (c < best[b][i]) { best[b][i] = c; from[b][i] = k }
  }
  const out: StoryPair[][] = []; for (let b = bays, i = n; b > 0; b--) { const k = from[b][i]; out.unshift(pairs.slice(i - k, i)); i -= k } return out
}
/** Hangs scenes at the foot of a window, where they are nearest the eye: side by side where there are lights enough, and otherwise light by light, each from the ground up, in the order they are met on the way east. */
export function hangIn(l: Light, scenes: readonly string[], south: boolean): string[] {
  const way = l.lights.map((room, i) => ({ room, i })).filter(x => x.room); if (south) way.reverse()
  const wide = Math.min(way.length, scenes.length), use = way.slice(Math.floor((way.length - wide) / 2)).slice(0, wide), spot: string[][] = l.lights.map(room => Array<string>(room).fill(LEAF))
  let k = 0; use.forEach((x, n) => { const many = Math.min(x.room, Math.ceil((scenes.length - k) / (use.length - n))); for (let y = 0; y < many; y++) spot[x.i][y] = scenes[k++] })
  const list = spot.flat(); while (list.at(-1) === LEAF) list.pop(); return list
}
const give = (w: Work, r: Raised, row: Stage, side: 'north' | 'south', scenes: readonly string[]): Work => { const own = readPictures(w.design.pictures), l = windowOf(r, row, side); own.set(l.id, scenes.length ? hangIn(l, scenes, side === 'south') : ['none']); return { ...w, design: { ...w.design, pictures: writePictures(own) } } }
const names = (l: readonly StoryPair[]) => l.map(p => p.type.title).join(', ')

const LAY = createMeasures<object>({
  promise: { kind: 'choice', label: 'Side of the promises', options: [{ value: 'north', label: 'North', about: 'The custom here. The answers then stand in the sun.' }, { value: 'south', label: 'South' }] },
  most: { kind: 'number', label: 'Most pairs in one bay', period: [1, 6], hard: [1, 8], whole: true, about: 'Left out, it is as few as will hold the whole story, and never under 4.' },
}, {})
const NONE = createMeasures<object>({}, {})

/** From Genesis to the prophets along the nave, with each answer straight across from its promise. */
function layNave(w: Work, how: { promise?: 'north' | 'south'; most?: number }): { w: Work; said: string[] } {
  const r = raise(w), bays = naveRows(r), room = Math.min(...bays.flatMap(b => [windowOf(r, b, 'north').room, windowOf(r, b, 'south').room]))
  if (!room) return { w, said: ['The aisle windows have no light wide enough for a picture, so nothing was laid. Give them fewer lights: church, section window.'] }
  const most = Math.min(room, how.most ?? Math.min(6, Math.max(4, Math.ceil(STORY.length / bays.length)))), holds = bays.length * most, kept = new Set([...STORY].sort((a, b) => a.rank - b.rank).slice(0, holds)), told = STORY.filter(p => kept.has(p)), out = STORY.filter(p => !kept.has(p)), promise = how.promise ?? 'north', said: string[] = []
  const sets = share(told, bays.length, most); let x = w
  sets.forEach((set, i) => { const a = set.map(p => p.type.scene), b = set.map(p => p.fulfilment.scene); x = give(x, r, bays[i], 'north', promise === 'north' ? a : b); x = give(x, r, bays[i], 'south', promise === 'north' ? b : a); said.push(`Bay ${bays[i].id.split(' ')[1]}: ${set.length ? names(set) : 'leafwork'}.`) })
  if (out.length) said.push(`There is no room in the nave for ${names(out)}. ${room > most ? `"most": ${Math.min(room, Math.ceil(STORY.length / bays.length))} would hold more.` : `${Math.ceil(STORY.length / most) - bays.length} more bays would hold them all.`}`)
  return { w: x, said }
}
/** From Palm Sunday to Pentecost, and the Mass, beside the choir. */
function layChoir(w: Work): { w: Work; said: string[] } {
  const r = raise(w), bays = stages(shapeOf(r)).filter(b => b.arm === 'choir'), most = Math.min(4, ...bays.flatMap(b => [windowOf(r, b, 'north').room, windowOf(r, b, 'south').room])), week = LIFE_ORDER.slice(LIFE_ORDER.indexOf('palm-entry'), LIFE_ORDER.indexOf('mass') + 1)
  if (!bays.length || !most) return { w, said: ['There is no window beside the choir with room for a picture.'] }
  const list = pick(week, bays.length * 2 * most, ['last-supper', 'scourging', 'crucifixion', 'resurrection', 'ascension', 'pentecost', 'mass']), n = bays.length * 2; let x = w; const said: string[] = []
  bays.forEach((b, i) => (['north', 'south'] as const).forEach((side, s) => { const k = i * 2 + s, mine = list.slice(Math.round((k * list.length) / n), Math.round(((k + 1) * list.length) / n)); x = give(x, r, b, side, mine); said.push(`Choir, bay ${b.id.split(' ')[1]}, ${side}: ${mine.map(sceneName).join(', ') || 'leafwork'}.`) }))
  return { w: x, said }
}
/** As many scenes as there is room for, still in order. Those named first are kept before the rest. */
function pick(list: readonly string[], room: number, first: readonly string[] = []) { const rank = (x: string) => (first.includes(x) ? 0 : pairOfScene(x)!.rank), kept = new Set([...list].sort((a, b) => rank(a) - rank(b)).slice(0, room)); return list.filter(x => kept.has(x)) }
/** The life of Christ in mosaic over the arches of the nave, from side to side as one goes east. */
function layWalls(w: Work): { w: Work; said: string[] } {
  const r = raise(w), walls = gospelWalls(r); if (!walls.length) return { w, said: ['The nave has no wall above its arches that could hold a picture.'] }
  const list = pick(LIFE_ORDER, walls.length * 2, ['annunciation', 'nativity', 'baptism-christ', 'last-supper', 'crucifixion', 'resurrection', 'ascension', 'pentecost']), ids = new Set(walls.map(s => s.id))
  return { w: { ...w, mosaic: [...w.mosaic.filter(m => !ids.has(m.surface) && m.surface !== 'spandrel nave'), ...walls.flatMap((s, i) => { const met = list.slice(Math.round((i * list.length) / walls.length), Math.round(((i + 1) * list.length) / walls.length)); if (s.pos[0] > 0) met.reverse(); return met.length ? [{ ...place(s.id, designById(`scene:${met[0]}`)!), border: 'lines' as const, borderWidth: 0.12, ...(met[1] ? { beside: `scene:${met[1]}` } : {}) }] : [] })] }, said: [`Above the arches, from the west: ${list.map(sceneName).join(', ')}.`, 'Mosaic on walls is out of period here. It was done so in the old churches of Rome and Ravenna.', ...(list.length < walls.length ? [`${walls.length - list.length} walls are left bare.`] : [])] }
}
const gospelWalls = (r: Raised) => r.surfaces.filter(s => s.group === 'spandrel nave').map(s => ({ s, z: s.pos[2], north: s.pos[0] < 0 })).sort((a, b) => (Math.abs(a.z - b.z) > 2 ? b.z - a.z : Number(b.north) - Number(a.north))).map(x => x.s)
/** One Cross at the east, over the altar. */
function layAltar(w: Work): { w: Work; said: string[] } {
  const r = raise(w), axis = r.lights.find(l => l.id === `apse ${(r.b.plan.sides + 1) / 2}`), said: string[] = []; let x = w
  if (axis?.room) { const own = readPictures(w.design.pictures); own.set(axis.id, ['brazen-serpent', 'crucifixion', 'majesty'].slice(-Math.min(3, axis.room))); x = { ...x, design: { ...x.design, pictures: writePictures(own) } }; said.push(`The window over the high altar: ${own.get(axis.id)!.map(sceneName).join(', ')}.`) }
  else if (r.surfaces.some(s => s.id === 'apse vault')) { x = { ...x, mosaic: [...x.mosaic.filter(m => m.surface !== 'apse vault'), place('apse vault', designById('real-vine')!)] }; said.push('The lights over the altar are too narrow for a picture, so the Cross stands in mosaic on the vault of the apse, as at San Clemente in Rome.') }
  const own = readPictures(x.design.pictures); own.delete('rose 1'); x = { ...x, design: { ...x.design, pictures: writePictures(own) } }; said.push('The west rose, seen on the way out: Christ in glory.')
  return { w: x, said }
}
const COURSES = {
  nave: { about: 'Genesis to the prophets along the nave from the west door, each answer straight across from its promise. Chapters are kept whole where the bays allow.', with: LAY, lay: layNave },
  choir: { about: 'Palm Sunday to Pentecost, and the Mass, in the windows beside the choir, in the order of the Gospel.', with: NONE, lay: layChoir },
  walls: { about: 'The life of Christ in its own order, in mosaic above the arches of the nave.', with: NONE, lay: layWalls },
  altar: { about: 'One Cross at the east, over the altar, and Christ in glory over the way out.', with: NONE, lay: layAltar },
  whole: { about: 'All four, one after another.', with: LAY, lay: (w: Work, how: object) => [(x: Work) => layNave(x, how), layChoir, layWalls, layAltar].reduce((a, f) => { const b = f(a.w); return { w: b.w, said: [...a.said, ...b.said] } }, { w, said: [] as string[] }) },
} satisfies Record<string, { about: string; with: Measures<object>; lay: (w: Work, how: never) => { w: Work; said: string[] } }>

export const story = defineTool<Work, object>({
  name: 'story', title: 'The story from Genesis to Jesus', about: 'Lays the whole story along the walk from the west door to the altar, in the glass and the mosaic. What it lays can then be changed place by place with those tools. Ask "walk" how it reads.',
  measures: NONE, get: () => ({}), put: w => w, courses: COURSES as never, sources: WARRANT,
})

/** How wide a picture looks, in degrees, from the middle of the nave. */
const looks = (r: Raised) => { const a = r.b.windows.aisle, c = Math.max(0, ...a.lancets.map(l => climb(a, l).r)); return (2 * Math.atan2(c, r.b.plan.g.outer) * 180) / Math.PI }
/** The places in a list that make its longest run in rising order. What is left over stands out of its place. */
function inOrder(list: readonly number[]): Set<number> {
  const size: number[] = [], back: number[] = []; let end = -1
  list.forEach((v, i) => { size[i] = 1; back[i] = -1; for (let j = 0; j < i; j++) if (list[j] < v && size[j] >= size[i]) { size[i] = size[j] + 1; back[i] = j } if (end < 0 || size[i] > size[end]) end = i })
  const out = new Set<number>(); for (let i = end; i >= 0; i = back[i]) out.add(i); return out
}
const longest = (list: readonly number[]) => inOrder(list).size

interface Met { scene: string; at: string; n: number }
/** The church as it is met on foot: every stop from the west door to the altar, what is on either hand and overhead, and whether someone who knows nothing would learn the story. */
export function walk(w: Work, at?: string) {
  const r = raise(w), s = shapeOf(r), fit = (row: Stage, side: 'north' | 'south') => storyOnly(asMet(r.b.windows.aisle, shownIn(r, w, windowOf(r, row, side)), side === 'south')), list = stages(s, w.design.pictures).map(x => ({ ...x, north: fit(x, 'north'), south: fit(x, 'south') })), walls = gospelWalls(r)
  const light = (pane: string, turn = 0) => { const l = r.lights.find(l => l.id === lightId(s, pane, turn)); return l ? storyOnly(shownIn(r, w, l)) : [] }, axis = (r.b.plan.sides - 1) / 2, own = w.mosaic.find(m => m.surface === 'apse vault')
  const over = [...new Set([...light('apse', axis), ...(own ? overAltar(s, 'apse 1=none', [own]).filter(x => x === sceneOf(own.design)) : [])])], arms = light('rose2'), west = light('rose'), group = w.mosaic.find(m => m.surface === 'spandrel nave')
  const high = walls.flatMap(x => { const m = w.mosaic.find(m => m.surface === x.id) ?? group; return m ? scenesOn(m, x.pos[0] > 0).map(scene => ({ at: x.id.match(/bay (\d+)/)?.[1], scene })) : [] }).filter(x => pairOfScene(x.scene))
  const met: Met[] = []; const meet = (scenes: readonly string[], at: string) => { for (const scene of scenes) met.push({ scene, at, n: met.length }) }
  for (const x of list.filter(x => x.arm === 'nave')) { meet(x.north, x.id); meet(x.south, x.id) } meet(arms, 'crossing'); for (const x of list.filter(x => x.arm === 'choir')) { meet(x.north, x.id); meet(x.south, x.id) } meet(over, 'altar'); meet(west, 'way out')
  const first = (scene: string) => met.find(m => m.scene === scene), where = (scene: string) => met.filter(m => m.scene === scene).map(m => m.at), nave = new Set(list.filter(x => x.arm === 'nave').map(x => x.id))
  const pairs = STORY.map(p => ({ p, a: first(p.type.scene), b: first(p.fulfilment.scene), faces: list.some(x => (x.north.includes(p.type.scene) && x.south.includes(p.fulfilment.scene)) || (x.south.includes(p.type.scene) && x.north.includes(p.fulfilment.scene))) || where(p.type.scene).some(x => !x.includes(' ') && where(p.fulfilment.scene).includes(x)) }))
  const told = pairs.filter(x => x.a && x.b), lost = pairs.filter(x => !x.a || !x.b), great = lost.filter(x => x.p.rank === 1), promises = pairs.filter(x => x.a).sort((x, y) => x.a!.n - y.a!.n), order = promises.map(x => STORY.indexOf(x.p)), right = inOrder(order), run = right.size, late = promises.filter((_, i) => !right.has(i))
  const gone = (Object.keys(CHAPTERS) as ChapterId[]).filter(c => STORY.some(p => p.chapter === c) && !told.some(x => x.p.chapter === c)), alone = told.filter(x => !x.faces), inNave = promises.filter(x => nave.has(x.a!.at)), life = (l: readonly string[]) => { const k = l.map(x => LIFE_ORDER.indexOf(x)).filter(i => i >= 0); return k.length ? { run: longest(k), of: k.length } : { run: 0, of: 0 } }
  const choir = life(list.filter(x => x.arm === 'choir').flatMap(x => [...x.north, ...x.south])), gospel = life(high.map(x => x.scene)), best = gospel.run >= choir.run ? gospel : choir, wide = looks(r), few = (l: string[]) => (l.length > 5 ? `${l.slice(0, 5).join(', ')} and ${l.length - 5} more` : l.join(', ')), T = (x: { p: StoryPair }) => x.p.type.title
  const lit = list.filter(x => x.arm === 'nave').flatMap(x => (['north', 'south'] as const).map(side => ({ room: windowOf(r, x, side).room, has: x[side].length }))), shown = lit.reduce((n, x) => n + x.has, 0), rooms = lit.reduce((n, x) => n + x.room, 0), crossed = over.includes('crucifixion') || w.design.choirScreen === 'rood'
  // Each margin is a share of what would be full, set so that 1 is the least a teacher could work with and 1.5 is enough. These are our own measures.
  const findings: Finding[] = [
    finding('whole', 'The whole story is told', great.length ? 0.9 * (1 - great.length / 13) : (1.5 * told.length) / (STORY.length * 0.9), lost.length ? `${told.length} of ${STORY.length} pairs are told. Missing or half told: ${few(lost.map(T))}.${great.length ? ` No church should be without ${few(great.map(T))}.` : ''}` : `All ${STORY.length} pairs are told, each with its answer.`, 'Lay the story again with "most" set higher, or give the nave more bays.'),
    finding('chapters', 'No chapter is missing', gone.length ? 0.9 : 2, gone.length ? `Nothing is told of ${gone.map(c => CHAPTERS[c].title).join(', ')}.` : 'Every age from the making of the world to the prophets has its place.', 'Give the missing chapter a bay of its own.'),
    finding('order', 'The promises come in order', promises.length ? (1.5 * run) / (promises.length * 0.97) : 0, late.length ? `Met out of their place: ${few(late.map(x => `${T(x)} (${x.a!.at})`))}.` : 'Going east, each promise follows the one before it in Scripture.', 'Lay the nave, or move these to the bay where their chapter stands.'),
    finding('nave', 'The promises are heard in the nave', promises.length ? (1.5 * inNave.length) / (promises.length * 0.95) : 0, `${inNave.length} of ${promises.length} promises are met before the crossing.${inNave.length < promises.length ? ` Later: ${few(promises.filter(x => !nave.has(x.a!.at)).map(T))}.` : ''}`, 'Lay the nave, so that the people’s part of the church holds the whole promise.'),
    finding('answer', 'Every promise faces its answer', told.length ? (1.5 * (told.length - alone.length)) / (told.length * 0.95) : 0, alone.length ? `Parted from their answers: ${few(alone.map(x => `${T(x)} (${x.a!.at}, answered at ${x.b!.at})`))}.` : 'Whoever turns from one side to the other reads the answer.', 'Put promise and answer straight across from each other, or in one window.'),
    finding('gospel', 'The life of Christ is told in order', (1.5 * best.run) / 12 * (best.of ? best.run / best.of : 0), best.run ? `${best.run} scenes of his life follow one another ${best === gospel ? 'above the arches' : 'beside the choir'}${best.run < best.of ? `, among ${best.of - best.run} out of their place` : ''}. Beside the promises they cannot be in order.` : 'The answers stand beside their promises, so nobody meets the Gospel in its own order.', 'Lay "walls" or "choir".'),
    finding('altar', 'The way ends at the Cross', crossed ? 2 : 0.9, crossed ? (over.includes('crucifixion') ? 'The Crucifixion stands over the altar.' : 'The great Cross stands at the entry of the choir. The glass and the vault over the altar do not show it.') : 'Nothing at the east shows the Cross.', 'Lay "altar", or set the choir screen of the church to "rood".'),
    finding('glory', 'The story ends in hope', west.includes('majesty') || over.includes('majesty') ? 2 : first('resurrection') ? 1.2 : 0.9, west.includes('majesty') ? 'Christ in glory is over the way out.' : over.includes('majesty') ? 'Christ in glory is over the altar.' : 'Christ in glory is at neither end of the church.', 'Lay "altar".'),
    finding('clear', 'The pictures can be read from the nave', (1.5 * wide) / 7, `From the middle of the nave a picture is ${wide.toFixed(1)}° wide. A fist held out at arm’s length is about 10°.`, 'Give the aisle windows fewer lights, which makes each picture wider: church, lights.'),
    finding('filled', 'The story fills its windows', Math.max(1, (1.5 * shown) / (0.4 * rooms || 1)), `${shown} of the ${rooms} rounds in the windows of the nave hold a scene, and the rest hold leafwork.`, 'One broad light in each window leaves room for three or four great pictures and little else.'),
  ]
  const way = tale(s, { pictures: w.design.pictures, mosaic: w.mosaic }), minutes = way.reduce((n, x) => n + x.hold, 0) / 60
  const scene = (id: string) => { const p = pairOfScene(id)!, side = sideOf(p, id), x = p[side]; return { scene: id, title: x.title, is: side === 'type' ? 'promise' : 'answer', text: x.text, source: x.source, ...(x.quote ? { quote: x.quote } : {}), ...(side === 'fulfilment' ? { joinedBy: { who: p.parallel.who, text: p.parallel.text, source: p.parallel.source, ...(p.parallel.quote ? { quote: p.parallel.quote } : {}) } } : { answer: p.fulfilment.title }) } }
  const said = new Set<string>(), tell = (ids: readonly string[], full: boolean) => (full ? ids.map(scene) : ids.map(sceneName)), who = (front: string) => { const at = standingIn(w).filter(x => x.id.startsWith(front) && x.who !== 'none'), name = (id: string) => STATUES.find(x => x.id === id)?.name ?? id; return { middle: at.filter(x => /trumeau/.test(x.id)).map(x => name(x.who)), doors: [...new Set(at.filter(x => /jamb/.test(x.id)).map(x => name(x.who)))] } }
  const stops = [
    { stop: 'west door', metresFromAltar: round(r.b.plan.west + r.b.plan.east), stands: who('west front') },
    ...list.flatMap((x, i) => {
      const full = at === x.id, here = new Set([...x.north, ...x.south].map(id => pairOfScene(id)!.chapter)), begins = x.arm === 'nave' ? [...here].filter(c => !said.has(c) && said.add(c)) : [], up = high.filter(h => x.id === `nave ${h.at}`).map(h => h.scene)
      const stop = { stop: x.id, metresFromAltar: round(x.z + r.b.plan.east), ...(begins.length ? { begins: begins.map(c => (full ? CHAPTERS[c] : CHAPTERS[c].title)) } : {}), north: tell(x.north, full), south: tell(x.south, full), ...(up.length ? { above: tell(up, full) } : {}) }
      return list[i + 1]?.arm === 'choir' && x.arm === 'nave' ? [stop, { stop: 'crossing', metresFromAltar: round(r.b.plan.east), roses: tell(arms, at === 'crossing'), rood: w.design.choirScreen === 'rood' }] : [stop]
    }),
    { stop: 'altar', metresFromAltar: 0, over: tell(over, at === 'altar') },
    { stop: 'way out', over: tell(west, at === 'way out') },
  ]
  if (at) { const one = stops.find(x => x.stop === at); return one ?? { error: `There is no stop called "${at}". There are ${stops.map(x => x.stop).join(', ')}.` } }
  const low = worst(findings)
  return { grade: gradeOf(findings), margin: round(low?.margin), worst: low?.label, findings: findings.map(f => ({ ...f, margin: round(f.margin) })), stops, guide: { stops: way.length, minutesOfReading: Math.round(minutes) }, why: WHY_PAIRS[0] }
}
