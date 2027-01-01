import { describe, expect, test } from 'vitest'
import type { Shape } from '../build/pack'
import { PRESETS } from '../model/params'
import { fromFile } from '../model/store'
import { LIFE_ORDER, STORY } from '../model/story'
import { rounds } from '../mosaic/compose'
import { designById, place } from '../mosaic/library'
import { tale } from '../view/procession'
import { begin, openChurch } from './church'
import { raise } from './furnish'
import { hangIn, share } from './journey'

const chartres = begin(PRESETS.find(p => p.id === 'chartres')!.design), broad = { ...chartres, design: { ...chartres.design, lights: 2, naveBays: 11 } }
const walked = (s: ReturnType<typeof openChurch>) => s.walk() as Extract<ReturnType<typeof s.walk>, { findings: unknown }>
const grade = (s: ReturnType<typeof openChurch>, id: string) => walked(s).findings.find(f => f.id === id)!

describe('laying the story', () => {
  const s = openChurch(broad), done = s.act([{ tool: 'story', action: 'lay', course: 'whole' }]), now = s.now(), shape = raise(now).s as Shape
  test('every promise stands in the nave in order, and faces its answer', () => {
    expect(done.error).toBeUndefined(); const stops = walked(s).stops.filter(x => x.stop.startsWith('nave')) as { north: string[]; south: string[] }[], told = stops.flatMap(x => x.north), order = STORY.map(p => p.type.title).filter(t => told.includes(t))
    expect(told).toEqual(order); expect(stops.flatMap(x => x.south)).toEqual(STORY.filter(p => told.includes(p.type.title)).map(p => p.fulfilment.title)); expect(told.length).toBeGreaterThan(35)
    for (const id of ['chapters', 'order', 'nave', 'answer', 'gospel', 'altar', 'glory']) expect(grade(s, id).grade, id).toBe('stands')
  })
  test('the guide in the app tells what was laid, each scene once, and ends at the Cross and in glory', () => {
    const heard = tale(shape, { pictures: now.design.pictures, mosaic: now.mosaic }).flatMap(x => (x.read?.scene ? [x.read.scene] : [])), twice = heard.filter((x, i) => heard.indexOf(x) !== i)
    expect(new Set(heard)).toEqual(new Set(STORY.flatMap(p => [p.type.scene, p.fulfilment.scene]))); expect(twice.every(x => ['crucifixion', 'majesty'].includes(x))).toBe(true); expect(heard.at(-1)).toBe('majesty')
  })
  test('the Gospel goes round the walls in its own order, and two scenes share a wall after saving', () => {
    const file = fromFile(JSON.stringify({ app: 'cathedral', kind: 'bay', version: 1, ...now }))!; expect(file.mosaic).toEqual(now.mosaic); expect(now.mosaic.some(m => m.beside)).toBe(true); expect(grade(s, 'gospel').why).toContain(`${LIFE_ORDER.length} scenes`)
  })
  test('one broad light makes the pictures larger', () => { const one = openChurch({ ...broad, design: { ...broad.design, lights: 1 } }); expect(grade(one, 'clear').margin!).toBeGreaterThan(grade(s, 'clear').margin!) })
  test('one window changed by hand is found out', () => {
    s.act([{ tool: 'glass', action: 'place', at: 'aisle nave 12 north', what: ['jonas'] }]); expect(grade(s, 'order').why).toContain('Jonas'); expect(grade(s, 'whole').grade).toBe('fails')
    s.act([{ action: 'undo' }]); expect(s.now()).toEqual(now)
  })
})
test('a church that leaves the story to chance is told what is missing', () => { const s = openChurch(chartres); expect(grade(s, 'gospel').grade).toBe('fails'); expect(s.act([{ tool: 'story', action: 'lay', course: 'sky' }]).error).toContain('nave, choir'); expect(s.act([{ tool: 'glass', action: 'lay', course: 'nave' }]).error).toContain('story') })
test('pairs are shared out in order, and none is lost', () => {
  for (const [n, most] of [[7, 6], [11, 4], [13, 3], [40, 4]]) { const sets = share(STORY, n, most); expect(sets).toHaveLength(n); expect(sets.flat()).toEqual(STORY); expect(Math.max(...sets.map(x => x.length))).toBeLessThanOrEqual(most) }
})
test('scenes hang at the foot of a window, and face each other across the nave', () => {
  const l = { id: '', where: '', pane: 'aisle', turn: 0, room: 8, lights: [2, 2, 2, 2] }
  expect(hangIn(l, ['a', 'b', 'c', 'd'], false).filter((_, i) => i % 2 === 0)).toEqual(['a', 'b', 'c', 'd']); expect(hangIn(l, ['a', 'b', 'c', 'd'], true).filter((_, i) => i % 2 === 0)).toEqual(['d', 'c', 'b', 'a']); expect(hangIn({ ...l, lights: [3], room: 3 }, ['a', 'b', 'c'], true)).toEqual(['a', 'b', 'c'])
})
test('a picture over an arch keeps clear of the arch', () => {
  expect(rounds([[0, 0], [4, 0], [4, 2], [0, 2]], 0)).toEqual([{ x: 2, y: 1, r: 1 }])
  const two = rounds([[0, 0], [8, 0], [8, 6], [7, 3], [4, 0.2], [1, 3], [0, 6]], 0.1); expect(two).toHaveLength(2); expect(two[0].x + two[1].x).toBeCloseTo(8); expect(two[0].x + two[0].r).toBeLessThan(4); expect(two[0].r).toBeGreaterThan(0.5)
  expect(place('a', designById('scene:jonas')!)).not.toHaveProperty('beside')
})
