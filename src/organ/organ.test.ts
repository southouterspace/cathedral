import { describe, expect, test } from 'vitest'
import { DEFAULT, PRESETS } from '../model/params'
import { lay } from '../model/plan'
import { fromFile, toFile } from '../model/store'
import { buildOrgan, packOrgan } from './build'
import { palletFor } from './action'
import { even, heard, powers } from './balance'
import { checkOrgan } from './check'
import { mendOrgan, pipesOf, STYLES, temperOf, type OrganDesign, type StyleId } from './design'
import { Engine, stock, type Kept } from './engine'
import { furnish } from './inside'
import { commission, ranksFor, wishFor, type Wish } from './guide/commission'
import { LESSONS, TEACH } from './guide/lessons'
import { hidden, layoutOrgan, settle } from './layout'
import { midiActs, readMidi } from './midi'
import { pipeList, scaleList } from './papers'
import { normal, pipe, reckon, settings } from './pipes'
import { acts, PIECES } from './pieces'
import PIPES from './recorded/pipes.json'
import { blend, BLENDS, whole } from './registrations'
import { KINDS, TONES, type Stop, type Tone } from './stops'
import { beats, fifthOff, keyHz, readScala, TEMPERS, toScala, thirdOff, type TemperId } from './tuning'

const IDS = Object.keys(STYLES) as StyleId[], RATE = 24000
/** A bank of plain sines, one second each, at the pitch of every row. */
function sines(): [ReturnType<typeof stock>, Kept] {
  const kept = [40, 80, 160, 320, 640, 1280, 2560].map((hz, i) => [hz, i * 1.5, i * 1.5 + 0.2, i * 1.5 + 0.2 + Math.round(hz * 0.5) / hz, i * 1.5 + 0.9, i * 1.5 + 1.4, 0]) as Kept
  const x = new Float32Array(RATE * 12); for (const [hz, start] of kept) for (let i = 0; i < RATE * 1.45; i++) x[Math.floor(start * RATE) + i] = 0.2 * Math.sin((2 * Math.PI * hz * i) / RATE)
  return [stock(x, kept, 0, RATE), kept]
}
const small = (stops: Stop[], more: Partial<OrganDesign> = {}): OrganDesign => ({ ...STYLES.italian.build(), a: 440, temper: 'equal', give: 0, couplers: [], divisions: [{ id: 'great', name: 'Great', from: 36, to: 84, stops }], ...more })
function engine(o: OrganDesign) { const e = new Engine(RATE), [b] = sines(); for (const t of TONES) e.setBank(t as Tone, b); e.setOrgan(o); return e }
function run(e: Engine, secs: number) { const n = Math.ceil((secs * RATE) / 128), L = new Float32Array(n * 128), R = new Float32Array(n * 128); for (let i = 0; i < n; i++) e.render(L.subarray(i * 128, i * 128 + 128), R.subarray(i * 128, i * 128 + 128)); return L }
const rms = (x: Float32Array, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] ** 2; return Math.sqrt(s / (to - from)) }
/** Pitch by counting the times the wave rises through nothing. */
function pitch(x: Float32Array) { const up: number[] = []; for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) up.push(i - x[i] / (x[i] - x[i - 1])); return ((up.length - 1) * RATE) / (up.at(-1)! - up[0]) }
const P8: Stop = { id: 'p', kind: 'principal', name: 'P', feet: 8 }

describe('tuning', () => {
  test('every temperament closes, and keeps its A', () => { for (const t of Object.keys(TEMPERS) as TemperId[]) { expect(keyHz(69, 466, t)).toBeCloseTo(466, 6); let sum = 0; for (let k = 0; k < 12; k++) sum += fifthOff(t, k); expect(Math.abs(sum + 23.46)).toBeLessThan(0.1) } })
  test('meantone has pure thirds and a wolf, Pythagorean has wide thirds', () => { for (const k of [0, 2, 5, 7]) expect(thirdOff('meantone', k)).toBeCloseTo(0, 1); expect(fifthOff('meantone', 8)).toBeGreaterThan(30); expect(thirdOff('pythagorean', 0)).toBeCloseTo(21.5, 0) })
})

describe('pipes', () => {
  test('the Normalmensur is 155.5 mm at the C of eight feet, and halves on the seventeenth note', () => { expect(normal(0)).toBeCloseTo(0.1555, 5); expect(normal(16)).toBeCloseTo(0.1555 / 2, 5) })
  test('a principal of eight feet is about that long, stopped ones half', () => {
    const p = pipe(P8, 65.41, 80); expect(p.length).toBeGreaterThan(2.2); expect(p.length).toBeLessThan(2.6); expect(p.cut).toBeGreaterThan(0.015); expect(p.cut).toBeLessThan(0.05); expect(p.flow).toBeGreaterThan(1); expect(p.flow).toBeLessThan(12)
    const g = pipe({ ...P8, kind: 'gedackt' }, 65.41, 80); expect(g.length / p.length).toBeGreaterThan(0.4); expect(g.length / p.length).toBeLessThan(0.55)
  })
  test('a wider pipe is louder and shorter, and a lower mouth is keener', () => { const a = pipe(P8, 200, 80), b = pipe({ ...P8, scale: 4 }, 200, 80), c = pipe({ ...P8, voice: 2.5 }, 200, 80); expect(b.width).toBeGreaterThan(a.width); expect(b.length).toBeLessThan(a.length); expect(b.loud).toBeGreaterThan(a.loud); expect(c.cut).toBeLessThan(a.cut) })
  test('the great organs have as many pipes as such organs have', () => { const n = (id: StyleId) => reckon(STYLES[id].build()).pipes; expect(n('north')).toBeGreaterThan(2800); expect(n('north')).toBeLessThan(4000); expect(n('nest')).toBeLessThan(500) })
})

describe('in the church', () => {
  test('every style fits every church, with wind enough', () => {
    for (const p of PRESETS) for (const id of IDS) { const c = checkOrgan(settle(STYLES[id].build(), p.design), p.design); expect(c.findings.filter(f => f.status === 'fails').map(f => `${p.id} ${id} ${f.id}`)).toEqual([]) }
  })
  test('every fix that is offered helps', () => {
    const o = STYLES.north.build(), d = PRESETS.find(p => p.id === 'paris')!.design, broken: OrganDesign = { ...o, bellows: 2, case: { ...o.case, front: 60, crown: 'pinnacles' }, divisions: o.divisions.map((q, i) => (i ? q : { ...q, stops: q.stops.filter(s => s.feet !== 2 && s.feet !== 4).map(s => ({ ...s, voice: s.kind === 'principal' ? 3.2 : s.voice })) })) }
    const rank = { stands: 0, risk: 1, fails: 2 }, c = checkOrgan(broken, d), bad = c.findings.filter(f => f.status !== 'stands'); expect(bad.map(f => f.id)).toEqual(expect.arrayContaining(['height', 'wind', 'speech', 'chorus-back']))
    for (const f of bad) for (const x of f.fixes) { const after = checkOrgan(x.organ, d).findings.find(q => q.id === f.id); expect(after ? rank[after.status] : 0, `${f.id}: ${x.say}`).toBeLessThan(rank[f.status]) }
  })
  test('a low middle tower opens the rose', () => { const o = { ...STYLES.north.build() }, d = PRESETS.find(p => p.id === 'triangulum')!.design, high = hidden(layoutOrgan({ ...o, case: { ...o.case, middle: 'high' } }, d)), low = hidden(layoutOrgan({ ...o, case: { ...o.case, middle: 'low' } }, d)); expect(low).toBeLessThanOrEqual(high) })
  test('every case is whole: sound numbers, and every corner faces some way', () => {
    for (const id of IDS) { const o = settle(STYLES[id].build(), DEFAULT), g = packOrgan(buildOrgan(o, layoutOrgan(o, DEFAULT)), DEFAULT); expect(g.idx.length).toBeGreaterThan(30000); expect(g.idx.length / 3).toBeLessThan(260000); expect(g.pos.every(Number.isFinite)).toBe(true); let zero = 0; for (let i = 0; i < g.nor.length; i += 3) if (Math.hypot(g.nor[i], g.nor[i + 1], g.nor[i + 2]) < 0.5) zero++; expect(zero).toBe(0) }
  })
})

describe('registrations and pieces', () => {
  test('every blend sounds on every keyboard that has stops', () => { for (const id of IDS) for (const d of STYLES[id].build().divisions) for (const b of Object.keys(BLENDS) as (keyof typeof BLENDS)[]) if (d.stops.length) expect(blend(d, b).length, `${id} ${d.id} ${b}`).toBeGreaterThan(0) })
  test('a plenum has its mixtures and no solo reeds', () => { const o = STYLES.north.build(), s = new Set(whole(o, 'plenum').stops), all = o.divisions.flatMap(d => d.stops); expect(all.some(x => x.kind === 'mixture' && s.has(x.id))).toBe(true); expect(all.some(x => ['krummhorn', 'regal', 'voxhumana'].includes(x.kind) && s.has(x.id))).toBe(false) })
  test('every piece can be played on its own organ, and leaves no key down', async () => {
    for (const p of PIECES) { const o = STYLES[p.for].build(), { acts: list, length } = await acts(p, o, false), down = new Map<string, number>(); expect(length).toBeGreaterThan(30); expect(length).toBeLessThan(400); expect(list[0].do).toBe('draw')
      for (const a of list) { expect(a.at).toBeGreaterThanOrEqual(0); if (a.do === 'on' || a.do === 'off') { const d = o.divisions.find(q => q.id === a.div)!; expect(a.key).toBeGreaterThanOrEqual(d.from); expect(a.key).toBeLessThanOrEqual(d.to); down.set(`${a.div}${a.key}`, (down.get(`${a.div}${a.key}`) ?? 0) + (a.do === 'on' ? 1 : -1)) } }
      expect([...down.values()].every(v => v === 0)).toBe(true) }
  })
  test('the toccata by Bach begins A G A', async () => { const n = await PIECES.find(p => p.id === 'bach')!.notes(); expect(n.I!.filter((_, i) => i % 2).slice(0, 3).map(x => x[2])).toEqual([81, 79, 81]) })
})

describe('the engine', () => {
  test('a key sounds at its pitch for as long as it is held, and then dies', () => {
    const e = engine(small([P8])); e.draw(['p'], []); e.press('great', 69); run(e, 0.3); const x = run(e, 3); expect(pitch(x)).toBeCloseTo(440, 0); expect(rms(x, 0, RATE) / rms(x, 2 * RATE)).toBeCloseTo(1, 1); e.lift('great', 69); run(e, 1); expect(rms(run(e, 0.2))).toBe(0); expect(e.pipes).toBe(0)
  })
  test('nothing sounds without a stop, and a stop may be drawn under held keys', () => { const e = engine(small([P8, { ...P8, id: 'o', feet: 4 }])); e.press('great', 60); expect(rms(run(e, 0.2))).toBe(0); e.draw(['p'], []); expect(rms(run(e, 0.5))).toBeGreaterThan(0.001); const one = e.pipes; e.draw(['p', 'o'], []); expect(e.pipes).toBeGreaterThan(one); e.draw([], []); run(e, 1.5); expect(e.pipes).toBe(0) })
  test('there are no clicks at the joins', () => { const e = engine(small([P8])); e.draw(['p'], []); e.press('great', 57); run(e, 0.2); const x = run(e, 2); let jump = 0; for (let i = 1; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1])); expect(jump).toBeLessThan(rms(x) * 1.5 * ((2 * Math.PI * 220) / RATE) * 1.5) })
  test('a coupler plays the other keyboard, and lets it go with the key', () => {
    const o = small([P8], { couplers: [{ on: 'great', adds: 'back' }], divisions: [{ id: 'great', name: 'G', from: 36, to: 84, stops: [P8] }, { id: 'back', name: 'B', from: 36, to: 84, stops: [{ ...P8, id: 'q' }] }] }), e = engine(o); e.draw(['p', 'q'], []); e.press('great', 60); run(e, 0.1); expect(e.pipes).toBe(1); e.draw(['p', 'q'], [0]); run(e, 0.1); expect(e.shown().keys.sort()).toEqual(['back:60', 'great:60']); e.press('back', 60); e.lift('great', 60); expect(e.shown().keys).toEqual(['back:60']); e.lift('back', 60); run(e, 1.5); expect(e.pipes).toBe(0)
  })
  test('soft wind sinks under a great load, and flue pipes sink with it', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...P8, id: `s${i}`, feet: 16 })), of = (give: number) => { const e = engine(small(many, { give, bellows: 8, bellowsArea: 5 })); e.draw(many.map(s => s.id), []); for (const k of [36, 40, 43, 48, 52, 55, 60]) e.press('great', k); run(e, 2); return e.wind }
    expect(of(1)).toBeGreaterThan(of(0)); expect(of(1)).toBeGreaterThan(0.1)
  })
  test('closed shutters hush a boxed keyboard', () => { const o = small([P8]); o.divisions[0].boxed = true; const e = engine(o); e.draw(['p'], []); e.press('great', 81); run(e, 1); const open = rms(run(e, 0.5)); e.setBox(0); run(e, 2); expect(rms(run(e, 0.5)) / open).toBeLessThan(0.35) })
  test('a list of acts is played in time, and says when it is over', () => { const e = engine(small([P8])); e.play([{ at: 0, do: 'draw', stops: ['p'], couplers: [] }, { at: 0.5, do: 'on', div: 'great', key: 60 }, { at: 1, do: 'off', div: 'great', key: 60 }]); const x = run(e, 0.45); expect(rms(x)).toBe(0); expect(rms(run(e, 0.4))).toBeGreaterThan(0); expect(e.ended).toBe(false); run(e, 0.4); expect(e.ended).toBe(true) })
})

describe('what is kept', () => {
  test('there are pipes for every tone, in order, each with a loop inside it', () => { for (const t of TONES) { const rows = (PIPES as unknown as Record<string, Kept>)[t]; expect(rows.length, t).toBeGreaterThan(10); rows.forEach(([hz, start, from, to, release, end], i) => { expect(start).toBeLessThan(from); expect(to - from).toBeGreaterThan(0.1); expect(release).toBeGreaterThanOrEqual(to - 0.001); expect(end).toBeGreaterThan(release); if (i) expect(hz).toBeGreaterThan(rows[i - 1][0]) }) } })
  test('an organ is saved and comes back the same, and a church without one stays so', async () => { const organ = STYLES.french.build(), back = async (x: Parameters<typeof toFile>[2]) => fromFile(await toFile('x', DEFAULT, x).text())!; expect((await back({ organ })).organ).toEqual(JSON.parse(JSON.stringify(organ))); expect((await back({ organ: null })).organ).toBeNull(); expect('organ' in (await back({}))).toBe(false) })
  test('a damaged organ is mended', () => { const o = STYLES.north.build(), s = o.divisions[0].stops[0], m = mendOrgan({ ...o, a: 1e9, wind: 'x', temper: 'none', couplers: [{ on: 'great', adds: 'nowhere' }], divisions: [{ ...o.divisions[0], stops: [s, s, { ...s, kind: 'kazoo' }, { ...s, feet: NaN }] }] })!; expect(m.a).toBe(560); expect(m.wind).toBe(80); expect(m.couplers).toEqual([]); expect(new Set(m.divisions[0].stops.map(x => x.id)).size).toBe(2); expect(mendOrgan('no')).toBeNull(); for (const id of IDS) expect(mendOrgan(STYLES[id].build())!.divisions.length).toBe(STYLES[id].build().divisions.length) })
  test('every kind has a tone, and every style a source', () => { for (const k of Object.values(KINDS)) expect(TONES).toContain(k.tone); for (const id of IDS) expect(STYLES[id].source.url).toMatch(/^https:/) })
})

describe('MIDI files', () => {
  const file = (...tracks: number[][]) => new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks.length, 0, 96, ...tracks.flatMap(t => [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, t.length, ...t])]).buffer
  test('reads notes, running status and a change of tempo', () => { const f = file([0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 96, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0, 0xff, 0x2f, 0], [0, 0x90, 60, 100, 96, 60, 0, 0, 62, 80, 96, 62, 0, 0, 0xff, 0x2f, 0]), { notes } = readMidi(f); expect(notes.map(n => [n.key, n.at, n.long])).toEqual([[60, 0, 0.5], [62, 0.5, 1]]) })
  test('gives the lowest of three voices to the feet', () => { const t = (k: number) => [0, 0x90, k, 90, 96, 0x80, k, 0, 0, 0xff, 0x2f, 0], a = midiActs(file(t(72), t(60), t(40)), STYLES.north.build()).acts; expect(a.filter(x => x.do === 'on').map(x => ('div' in x ? `${x.div}${x.key}` : '')).sort()).toEqual(['great60', 'great72', 'pedal40']) })
  test('refuses what is not one', () => { expect(() => readMidi(new ArrayBuffer(3))).toThrow(); expect(() => readMidi(new Uint8Array(40).buffer)).toThrow() })
})

describe('The drawing office', () => {
  const north = STYLES.north.build(), bare = (o: OrganDesign) => JSON.parse(JSON.stringify(o)) as OrganDesign
  test('gives every pallet the opening Colin Pykett asks, and no heavy one', () => {
    const p = palletFor(36, 1568, 75); expect(p.count * p.fall * (p.length + p.width) * 1e6).toBeCloseTo(3.5 * 1568, 0); expect(p.width).toBeGreaterThanOrEqual(2 * p.fall); expect(p.length).toBeLessThanOrEqual(0.3); expect(p.pluck).toBeLessThanOrEqual(200)
  })
  test('bends a scale only where it is bent', () => {
    const s = { ...north.divisions[0].stops[0], curve: { scale: [0, 0, 0, 4, 0, 0] } }, was = north.divisions[0].stops[0]
    expect(settings(s, 72).scale - settings(was, 72).scale).toBeCloseTo(4); expect(settings(s, 66).scale - settings(was, 66).scale).toBeCloseTo(2); expect(settings(s, 48).scale).toBe(settings(was, 48).scale)
    expect(pipe(s, 500, 75, 72).width).toBeGreaterThan(pipe(was, 500, 75, 72).width)
  })
  test('keeps what the designer wrote, and mends what is broken', () => {
    const o = bare(north), d = o.divisions[1], t = d.stops.find(s => s.kind === 'mixture')!; d.wind = 90; d.stand = 'above'; t.breaks = [{ key: 36, feet: [2, 1] }, { key: 60, feet: [4, 2, 2] }]; d.stops[0].to = 70; d.stops[0].mouth = 0.2; d.stops[0].curve = { voice: [0, 0.1, 0, 0, 0, 0] }; o.action = 'lever'; o.case.deep = 4; o.own = { ...temperOf(o), since: 0, cents: [0, 90, 190, 300, 390, 500, 590, 700, 790, 890, 1000, 1090] }
    const back = mendOrgan(JSON.parse(JSON.stringify(o)))!; expect(back).toEqual(o); expect(mendOrgan(back)).toEqual(back)
    expect(pipesOf(back.divisions[1], back.divisions[1].stops.find(s => s.id === t.id)!, 60).reduce((a, r) => a + r.count, 0)).toBe(3)
    const bad = JSON.parse(JSON.stringify(o)); bad.divisions[1].wind = 'x'; bad.divisions[1].stand = 'moon'; bad.divisions[1].stops[0].curve = { scale: [1, null], nose: 3 }; bad.own = { cents: [1] }; bad.divisions[1].stops.find((s: { id: string }) => s.id === t.id).breaks = [{ key: 1e9, feet: 'no' }]
    const m = mendOrgan(bad)!; expect(m.own).toBeUndefined(); expect(() => { checkOrgan(m, DEFAULT); pipeList(m); scaleList(m) }).not.toThrow()
  })
  test('reads the Scala file it writes', () => {
    const t = temperOf(north), r = readScala(toScala(t)); expect(r).toBeTruthy(); (r as { cents: number[] }).cents.forEach((c, i) => expect(c).toBeCloseTo(t.cents[i], 3))
    expect(beats(440, 660, 3, 2)).toBeCloseTo(0)
  })
  test('lists every pipe of every organ it can begin from', () => {
    for (const k of Object.keys(STYLES) as (keyof typeof STYLES)[]) {
      const o = STYLES[k].build(), rows = pipeList(o).trim().split('\r\n').slice(1).map(r => r.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!)
      expect(rows.reduce((n, r) => n + parseInt(r[5]), 0), k).toBe(reckon(o).pipes); expect(rows.reduce((n, r) => n + parseInt(r[5]) * parseFloat(r[22]), 0) / reckon(o).metal, k).toBeGreaterThan(0.5)
      expect(pipeList(o)).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
  test('stands the chests apart from each other, inside the case', () => {
    for (const k of Object.keys(STYLES) as (keyof typeof STYLES)[]) { const o = STYLES[k].build(), l = layoutOrgan(o, DEFAULT), f = furnish(o, l.main, !!l.back); expect(f.deep, k).toBeLessThanOrEqual(l.main.depth + 0.06)
      const ps = f.placed.filter(p => p.stand !== 'rail'); ps.forEach((p, i) => ps.slice(i + 1).forEach(q => { if (p.y === q.y) expect(p.x1 <= q.x0 + 1e-6 || q.x1 <= p.x0 + 1e-6 || p.z1 <= q.z0 + 1e-6 || q.z1 <= p.z0 + 1e-6, `${k} ${p.division.name} ${q.division.name}`).toBe(true) })) }
  })
  test('voices a stop even over its keys', () => {
    const d = north.divisions[0], s = d.stops[0], way = Array(8).fill(1), n = { ...s, curve: { ...s.curve, loud: even(north, d, s, way) } }, run = (q: Stop) => [36, 48, 60, 72, 84].map(k => heard(powers(north, d, q, k), way)), gap = (v: number[]) => Math.max(...v) - Math.min(...v)
    expect(gap(run(n))).toBeLessThan(Math.max(0.6, gap(run(s)) * 0.3))
  })
})

describe('The guide', () => {
  test('makes an organ that its builder would not object to, whatever is wished, in every church', () => {
    for (const d of [DEFAULT, ...PRESETS.map(p => p.design)]) { const w = wishFor(lay(d)); for (const place of ['west', 'nest', 'choir'] as const) for (const voice of ['singing', 'clear', 'warm'] as const) for (const [i, souls] of [100, 400, w.souls].entries()) {
      const wish: Wish = { ...w, place, voice, souls, work: (['people', 'choir', 'feasts'] as const)[i], hush: (['strings', 'reed', 'flutes'] as const)[i], tuning: (['every', 'chant', 'equal'] as const)[i], words: 'Soli Deo gloria' }, o = commission(wish, d), why = JSON.stringify(wish)
      expect(checkOrgan(o, d).findings.filter(f => f.status !== 'stands').map(f => `${f.id}: ${f.text}`), why).toEqual([]); expect(o.divisions[0].stops.some(s => s.feet === 8), why).toBe(true); expect(mendOrgan(JSON.parse(JSON.stringify(o)))).toEqual(o)
    } }
  }, 40_000)
  test('grows with the people it leads', () => { let was = 0; for (const s of [100, 200, 300, 500, 800, 1000]) { const r = ranksFor(s); expect(r.middle).toBeGreaterThan(was); was = r.middle } expect(ranksFor(300)).toMatchObject({ low: 18, high: 24 }) })
  test('every lesson sounds, on stops and keys that are there', () => {
    for (const l of LESSONS) for (const h of l.hear) {
      const o = h.organ ?? TEACH, acts = h.acts(), stops = o.divisions.flatMap(d => d.stops.map(s => s.id)), down = new Set<string>(); let t = 0
      for (const a of acts) { expect(a.at, `${l.id} ${h.say}`).toBeGreaterThanOrEqual(t); t = a.at; if (a.do === 'draw') for (const s of a.stops) expect(stops).toContain(s); if (a.do === 'on') { const d = o.divisions.find(q => q.id === a.div)!; expect(a.key >= d.from && a.key <= d.to, `${l.id} ${h.say} ${a.key}`).toBe(true); down.add(a.div + a.key) } if (a.do === 'off') down.delete(a.div + a.key) }
      expect(down.size, `${l.id} ${h.say}`).toBe(0); expect(acts.some(a => a.do === 'on')).toBe(true)
    }
  })
})

test('the guide begins from the places laid out for the people, where there are any', () => {
  const l = lay(DEFAULT); expect(wishFor(l, 640).souls).toBe(640); expect(wishFor(l, 1900).souls).toBe(1000); expect(wishFor(l, 20).souls).toBe(100); expect(wishFor(l).souls).toBeGreaterThan(100)
})
