import { sameWay } from '../labyrinth/design'
import { mazeOf } from '../labyrinth/library'
import { unbroken } from '../labyrinth/way'
import { describe, expect, test } from 'vitest'
import { lightId, lights, readPictures, writePictures } from '../model/glazing'
import { PRESETS } from '../model/params'
import { fromFile, readDesign } from '../model/store'
import { picturesFor } from '../view/programme'
import type { Shape } from '../build/pack'
import { begin, openChurch } from './church'
import { raise } from './furnish'
import { paintFor } from './paint'

const chartres = begin(PRESETS.find(p => p.id === 'chartres')!.design), r = raise(chartres)
type Told = ReturnType<ReturnType<typeof openChurch>['teaches']>

describe('what the windows tell', () => {
  test('every picture has a name of its own, and keeps it when the nave grows', () => {
    expect(new Set(r.lights.map(l => l.id)).size).toBe(Object.values(r.s.sheets).reduce((n, s) => n + s.count, 0)); expect(r.lights.every(l => l.room > 0)).toBe(true)
    const long = raise({ ...chartres, design: { ...chartres.design, naveBays: chartres.design.naveBays + 2 } }); expect(long.lights.map(l => l.id)).toEqual(expect.arrayContaining(r.lights.map(l => l.id)))
  })
  test('a choice changes one window, in the app as in the workshop, and survives saving', () => {
    const s = openChurch(chartres), id = 'aisle nave 3 south', done = s.act([{ tool: 'glass', action: 'place', at: id, what: ['Pentecost', 'mass'] }]); expect(done.error).toBeUndefined()
    const d = readDesign(s.now().design)!; expect(d.pictures).toBe(`${id}=pentecost,mass`)
    for (const l of lights(r.s)) expect(picturesFor(r.s as Shape, l.pane, l.turn, d.pictures)).toEqual(lightId(r.s, l.pane, l.turn) === id ? ['pentecost', 'mass'] : picturesFor(r.s as Shape, l.pane, l.turn))
    s.act([{ tool: 'glass', action: 'clear', at: id }]); expect(s.now().design).toEqual(chartres.design)
  })
  test('refuses what is not there, and what there is no room for', () => {
    const s = openChurch(chartres), put = (at: string, what: string[]) => s.act([{ tool: 'glass', action: 'place', at, what }])
    expect(put('aisle nave 3 south', ['dragon']).error).toContain('nothing called'); expect(put('aisle nave 99 south', ['mass']).error).toContain('Nearest'); expect(put('aisle nave 3 south', Array(200).fill('mass')).error).toContain('room for'); expect(s.now()).toEqual(chartres)
  })
  test('a damaged file harms nothing', () => expect(writePictures(readPictures('a=x;<b>=mass;rose 1=majesty,<i>,mass;window 1=none,mass;window 2='))).toBe('a=x;rose 1=majesty,mass;window 1=none'))
  test('the usual glass faces promise and answer, and a broken pair is told', () => {
    const s = openChurch(chartres), was = s.teaches() as Told, sea = was.glass.told.find(p => p.promise === 'Through the Red Sea'); expect(was.glass.untold).toEqual([]); expect(sea?.stand).toBe('face to face')
    s.act([{ tool: 'glass', action: 'place', at: sea!.at[1], what: 'none' }]); expect(s.teaches().glass.halfTold.map(h => h.missing)).toContain('font')
  })
})
test('a saint is placed in a finish of its own', () => {
  const s = openChurch(chartres); s.act([{ tool: 'saints', action: 'place', at: 'west front/trumeau/0', what: 'our-lady', with: { finish: 'marble' } }])
  expect(s.now().design.saints).toBe('west front/trumeau/0=our-lady.marble'); expect(s.try([{ tool: 'saints', action: 'place', at: 'west front/trumeau/0', what: 'peter', with: { finish: 'gold' } }]).error).toContain('marble')
})
describe('mosaic', () => {
  test('a group is laid together, one of it may be bare, and the file opens in the app', () => {
    const s = openChurch(chartres), g = r.surfaces.filter(x => x.group === 'vault choir'), laid = () => (s.look({ tool: 'mosaic', apart: true }) as { places: { id: string; holds: string[] }[] }).places.filter(p => p.holds.length).map(p => p.id)
    s.act([{ tool: 'mosaic', action: 'place', at: 'vault choir', what: 'stars', with: { tessera: 15 } }]); expect(laid().length).toBe(g.length)
    s.act([{ tool: 'mosaic', action: 'place', at: g[0].id, what: 'none' }]); expect(laid()).toEqual(g.slice(1).map(x => x.id))
    expect(fromFile(JSON.stringify({ name: 'x', ...s.now() }))?.mosaic).toEqual(s.now().mosaic)
    expect(s.try([{ tool: 'mosaic', action: 'place', at: 'dado', what: 'quincunx' }]).said.join()).toContain('was made for a floor')
  })
})
test('a space may be left among the pictures, and a full window keeps every one', async () => {
  const s = openChurch(chartres), rose = r.lights.find(l => l.id === 'rose 1')!, many = Array.from({ length: rose.room }, (_, i) => (i % 2 ? 'leaf' : 'mass')); s.act([{ tool: 'glass', action: 'place', at: 'rose 1', what: many }])
  expect(picturesFor(r.s as Shape, 'rose', 0, readDesign(s.now().design)!.pictures)).toEqual(many); expect(s.teaches().glass.signs).not.toContain('leaf')
  const two = (what: string[]) => { s.act([{ tool: 'glass', action: 'place', at: 'aisle nave 5 north', what }]); return paintFor(s.now()).then(p => p.glass('aisle', r.lights.find(l => l.id === 'aisle nave 5 north')!.turn).rgba) }
  const a = await two(['mass']), b = await two(['leaf', 'mass']); let low = 0, high = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i]) { if (i > a.length * 0.75) low++; else high++ }
  expect(low).toBeGreaterThan(500); expect(high).toBeGreaterThan(500)
}, 60_000)
test('asks in other words find the same meaning', () => { const s = openChurch(chartres); for (const ask of ['the twelve apostles', 'corner stone', 'Galatians', 'vine']) expect(s.meaning(ask)).not.toHaveProperty('error'); expect(s.meaning('gargoyle')).toHaveProperty('error') })
test('each place at a door says which door and which side', () => {
  const at = (openChurch(chartres).look({ tool: 'saints' }) as { places: { where: string }[] }).places.map(p => p.where).filter(w => /front|porch/.test(w)); expect(new Set(at).size).toBe(at.length); expect(at).toContainEqual(expect.stringMatching(/^West front, the great door, north side, 1 of \d from the door$/))
})

test('the stone of a rose can be chosen, varied and given back, and its glass has room for pictures', () => {
  const s = openChurch(chartres), put = (what: string, w?: Record<string, unknown>) => s.act([{ tool: 'tracery', action: 'place', at: 'west rose', what, ...(w ? { with: w } : {}) }])
  expect(put('sixteen').ok).toBe(true); const plain = s.now().design.roseWest; expect(plain).toContain('"n":16'); expect(raise(s.now()).lights.find(l => l.id === 'rose 1')!.room).toBeGreaterThan(8)
  put('six', { repeats: 8, variation: 3 }); expect(s.now().design.roseWest).toContain('"n":8'); expect(s.now().design.roseArms).toBe(''); expect(put('nothing').ok).toBeFalsy()
  s.act([{ tool: 'tracery', action: 'clear', at: 'west rose' }]); expect(s.now().design.roseWest).toBe('')
})
test('an agent lays a labyrinth of its own, always one way, and can take up a real one again', () => {
  const s = openChurch(begin()), set = (values: Record<string, unknown>) => s.act([{ tool: 'labyrinth', action: 'set', values }]), read = () => mazeOf(s.now().design.maze)
  for (const values of [{ like: 'amiens' }, { rings: 9, arms: 3 }, { rings: 5, arms: 6 }, { outline: 'octagon', hand: 'right' }]) { expect(set(values).ok).toBe(true); expect(unbroken(read())).toBe(true); for (const [key, value] of Object.entries(values)) expect(JSON.stringify(s.look({ tool: 'labyrinth' }))).toMatch(new RegExp(`"key":"${key}"[^}]*"value":"?${value}\\b`)) }
  expect(read()).toMatchObject({ rings: 5, arms: 6, outline: 'octagon', hand: 'right' }); set({ like: 'chartres' }); expect(sameWay(read(), mazeOf(''))).toBe(true)
})
test('an agent draws a rose by name, all steps or none, and can take it back', () => {
  const s = openChurch(begin()), on = 'west rose', go = (move: string, w: object) => ({ tool: 'tracery', action: 'trace' as const, on, move, with: w }) as never
  const look = () => s.look({ tool: 'tracery', on }) as { drawing: { lines: unknown[]; openings: unknown[] }; findings: { grade: string }[] }
  expect(s.act([go('blank', { repeats: 8 }), go('circle', { middle: 'middle', touching: 'ring', forward: 0.8 }), go('curve', { from: 'middle', to: 'ring foot', forward: -0.5 }), go('wheel', { relief: 0.9, edge: 'roll' })]).ok).toBe(true)
  expect(look().drawing.lines).toHaveLength(4); expect(look().findings.every(f => f.grade === 'stands')).toBe(true); const kept = s.now().design.roseWest
  expect(s.act([go('remove', { line: 1 }), go('circle', { middle: 'nowhere', radius: 0.2 })]).ok).toBeFalsy(); expect(s.now().design.roseWest).toBe(kept)
  expect(JSON.stringify(s.try([go('bend', {})]))).toContain('circle, curve'); expect(JSON.stringify(s.try([go('circle', { center: 'middle' })]))).toContain('takes no')
  s.act([go('curve', { from: 'ring', to: '0@0.8' })]); expect(look().findings.some(f => f.grade === 'risk')).toBe(true); s.act([{ action: 'undo' }]); expect(s.now().design.roseWest).toBe(kept)
  s.act([{ tool: 'tracery', action: 'trace', on: 'transept roses', move: 'copy', with: { from: on } }]); expect(s.now().design.roseArms).toBe(kept)
})
