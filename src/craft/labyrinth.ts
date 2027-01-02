import { lay } from '../model/plan'
import { LEAST, MOST, sameWay, writeMaze, type Maze } from '../labyrinth/design'
import { mazeOf, MODELS } from '../labyrinth/library'
import { labyrinthAt } from '../labyrinth/place'
import { draw, lengthOf } from '../labyrinth/shape'
import { fresh } from '../labyrinth/vary'
import { bends, selfSame, trace } from '../labyrinth/way'
import type { Finding } from './judge'
import { createMeasures, type Measure } from './measures'
import { built, type Work } from './work'
import { defineTool } from './workshop'

/** What an agent sets by name. The turns themselves are made by hand on the screen; here they follow the library, or the count of rings and axes. */
type Named = Pick<Maze, 'rings' | 'arms' | 'hand' | 'outline' | 'lay' | 'heart' | 'petals' | 'stone' | 'ground' | 'place'> & { floor: 'yes' | 'no'; like: string; size: number; teeth: 'yes' | 'no' }
const among = (label: string, ...options: [value: string, label: string][]): Measure<Named> => ({ kind: 'choice', label, options: options.map(([value, label]) => ({ value, label })) }), yes: [string, string][] = [['yes', 'Yes'], ['no', 'No']]
const lies = (w: Work) => { const d = built(w); return labyrinthAt({ ...d, labyrinth: 'yes' }, lay(d)) }
const nameOf = (w: Work): Named => { const q = lies(w), z = q.maze; return { floor: w.design.labyrinth, like: (MODELS.find(m => sameWay(m.maze, z) && m.maze.outline === z.outline && m.maze.lay === z.lay) ?? MODELS.find(m => sameWay(m.maze, z)))?.id ?? 'own', rings: z.rings, arms: z.arms, hand: z.hand, outline: z.outline, lay: z.lay, heart: z.heart, petals: z.petals, stone: z.stone, ground: z.ground, place: z.place, size: z.size ?? Math.round(q.r * 20) / 10, teeth: z.teeth ? 'yes' : 'no' } }
const C = mazeOf(''), START: Named = { floor: 'yes', like: 'chartres', rings: C.rings, arms: C.arms, hand: C.hand, outline: C.outline, lay: C.lay, heart: C.heart, petals: C.petals, stone: C.stone, ground: C.ground, place: C.place, size: 12.9, teeth: 'yes' }
export const labyrinth = defineTool<Work, Named>({
  name: 'labyrinth', title: 'The labyrinth in the floor', about: 'One way that turns back again and again and never forks, until it comes to the middle. "like" takes up a real one, with its shape and stones. Changing the rings or the axes finds a new way that fills them all. Lengths are metres.',
  measures: createMeasures<Named>({
    floor: among('Laid in the floor', ...yes), like: among('It follows', ...MODELS.map((m): [string, string] => [m.id, `${m.name}: ${m.where}`]), ['own', 'A way of its own']),
    rings: { kind: 'number', label: 'Rings', period: [7, 11], hard: [LEAST.rings, MOST.rings], whole: true }, arms: { kind: 'number', label: 'Axes, with that of the way in', period: [1, 4], hard: [LEAST.arms, MOST.arms], whole: true }, size: { kind: 'number', label: 'Width', period: [8, 13], hard: [2, MOST.size], unit: 'm' },
    outline: among('Outline', ['round', 'Round'], ['octagon', 'Octagon'], ['square', 'Square']), lay: among('The inlay is', ['line', 'The line between the ways, as at Chartres'], ['way', 'The way itself, as at Amiens']), stone: among('Inlay', ['dark', 'Dark stone'], ['marble', 'White marble'], ['bronze', 'Bronze']), ground: among('Ground', ['limestone', 'Limestone'], ['marble', 'White marble'], ['dark', 'Dark stone']),
    heart: among('In the middle', ['petals', 'Petals'], ['cross', 'A cross with its head to the east'], ['bare', 'Nothing']), petals: { kind: 'number', label: 'Petals', period: [6, 8], hard: [3, 12], whole: true }, teeth: among('Cusps round the edge', ...yes), hand: among('The first turn is to the', ['left', 'Left, as at Chartres'], ['right', 'Right']), place: among('Where it lies', ['nave', 'In the nave'], ['crossing', 'Under the crossing']),
  }, START), get: nameOf,
  put: (w, n) => {
    const was = nameOf(w), real = n.like !== was.like ? MODELS.find(m => m.id === n.like)?.maze : undefined, old = real ?? mazeOf(w.design.maze), z = { ...old }, as = was as Record<keyof Named, unknown>
    // A real one brings its own shape and stones, and whatever is asked beside it still counts.
    for (const k of ['hand', 'outline', 'lay', 'heart', 'petals', 'stone', 'ground', 'place', 'size'] as const) if (n[k] !== as[k]) Object.assign(z, { [k]: n[k] })
    if (n.teeth !== was.teeth) z.teeth = n.teeth === 'yes'
    const rings = n.rings !== was.rings ? n.rings : old.rings, arms = n.arms !== was.arms ? n.arms : old.arms
    if (rings !== old.rings || arms !== old.arms) { const way = fresh(old, rings, arms); if (way) Object.assign(z, { rings: way.rings, arms: way.arms, turns: way.turns, first: way.first, last: way.last }) }
    return { ...w, design: { ...w.design, labyrinth: n.floor, maze: writeMaze(z) === writeMaze(C) ? '' : writeMaze(z) } }
  },
  judge: w => {
    if (w.design.labyrinth !== 'yes') return []
    const q = lies(w), out: Finding[] = [], path = q.r ? draw(q.maze, q.r).m.path : 0
    out.push(q.r ? { id: 'labyrinth room', label: 'Room to walk', grade: path < 0.28 ? 'risk' : 'stands', why: `The way is ${Math.round(path * 100)} cm wide. Chartres leaves 34.`, ...(path < 0.28 ? { fix: 'Take fewer rings or a wider labyrinth.' } : {}) } : { id: 'labyrinth room', label: 'Room to walk', grade: 'fails', why: 'The crossing has no room for it.', fix: 'Lay it in the nave.' })
    const shut = trace(q.maze).loops.length; if (shut) out.push({ id: 'labyrinth whole', label: 'One way', grade: 'fails', why: `${shut} parts of the way are closed off and cannot be reached.`, fix: 'Take up the way of a real one with "like".' })
    return out
  },
  facts: w => { const q = lies(w), t = draw(q.maze, Math.max(1, q.r)); return { widthMetres: Number((q.r * 2).toFixed(1)), lengthOfTheWayMetres: Math.round(lengthOf(t.walked)), turns: bends(trace(q.maze)), sameWalkedOutwards: selfSame(q.maze) ? 'yes' : 'no', ringsInOrder: trace(q.maze).way.map(l => l.ring).join(' ') } },
})
