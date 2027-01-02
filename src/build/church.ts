import * as THREE from 'three'
import { archY, m, vaultY, type BayDesign, type Dims } from '../model/params'
import { coreOf, readOwn, type OwnSet } from '../model/own'
import { lay, type Plan } from '../model/plan'
import { storyWindows, type StoryWindow } from '../model/windows'
import { buildBay, type Bay, type Traces } from './bay'
import { wedge } from './chevet'
import { crossing } from './crossing'
import { dome, side as domeSide, sidesOf } from '../dome/build'
import { flecheOf } from '../dome/dome'
import { furnish, type Fitted } from './fittings'
import { ends, front, pinnacle, sideOf, type Niche, type Yard } from './front'
import type { Vec3 } from './mesh'
import { Pieces, vaultCell, type Piece } from './pieces'
import { opensAt } from '../chapels/beside'
import { fitOf, keyOf, numbered, type Fit } from '../chapels/design'
import { shapeBeside, sideChapel } from '../chapels/side'
import { undercroft } from '../chapels/undercroft'
import { baseOf } from './names'
import { face } from '../heights/cut'
import { ways } from '../heights/plan'
import { domeTraces } from '../dome/traces'
import { keepsStraight, lopsided, mirrored, waveOf, type Wave } from '../wave/wave'
import { highWays } from '../heights/runs'
import { remember } from './remember'
import { sanctuary } from '../sanctuary/build'
import { platformOf } from '../sanctuary/place'
import { clergy, furniture } from '../seating/build'
import { seat } from '../seating/layout'
import { sweepRib } from '../masonry/stones'
import { planTracery, type TraceryPlan } from './shapes'

/** One copy of a set: where it stands, how it is turned, and the name by which it can be singled out. */
export interface Place { x: number; z: number; turn: number; id: string
  /** Which picture its window shows. Left out, windows take turns. */
  pane?: number }
export interface Group { pieces: Piece[]; at: Place[]; /** The design that gives it its stone, where that is not everyone's. */ d?: BayDesign }
export type Scope = 'bay' | 'church'
export interface Building {
  scope: Scope
  dims: Dims
  plan: Plan
  groups: Record<string, Group>
  windows: Record<string, TraceryPlan>
  traces: Traces
  /** How the walls of the aisles run in waves, if they do. */
  wave: Wave | null
  niches: Niche[]
  fitted: Fitted
  story: StoryWindow[]
  /** How many pictures each kind of window has, where the plan decides it. */
  shows: Record<string, number>
  /** Windows shaped by themselves, and which picture of which kind each shows. */
  alone: Record<string, { pane: string; turn: number | number[] }>
  /** Half sizes and centre of everything, for framing it and for the shadow of the sun. */
  box: { min: [number, number, number]; max: [number, number, number] }
}

const H = Math.PI / 2
/** The lines of a lopsided wave are drawn in the bays that are laid out the other way, too. */
const withTurned = (a: Traces, b: Traces): Traces => Object.fromEntries(Object.entries(a).map(([k, list]) => [k, k.startsWith('wave') ? [...list, ...(b[k as keyof Traces] ?? []).map(t => ({ ...t, set: 'aisle 1' as const }))] : list]))
/** Three bays or so, side by side and closed at the ends, for studying one bay closely. */
function study(whole: BayDesign, n: number, coarse: boolean): Building {
  // The ways to the heights need the towers and the arms.
  const d: BayDesign = { ...whole, heights: undefined, chapels: undefined, dome: 'no' }
  const b = buildBay(d, coarse), g = b.dims, l = lay(d), wave = waveOf(d, g), turned = lopsided(wave) ? buildBay(d, coarse, { flip: true }) : null, both = (z: number, id: string): Place[] => [{ x: 0, z, turn: 0, id: id + ' south' }, { x: 0, z, turn: Math.PI, id: id + ' north' }]
  const lines = Array.from({ length: n + 1 }, (_, i) => both((i - n / 2) * g.L, `line ${i + 1}`)).flat(), mids = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * g.L), sides = mids.flatMap((z, i) => both(z, `bay ${i + 1}`))
  const aisles = sides.map((p, pane) => ({ ...p, pane })), half = (n * g.L) / 2, far = g.outer + g.bd
  return {
    scope: 'bay', dims: g, plan: l, wave, traces: b.traces && turned ? withTurned(b.traces, turned.traces) : b.traces, niches: [], story: [], shows: {}, alone: {}, fitted: { steps: [], lamps: [] },
    windows: { window: b.window, aisle: b.aisleWindow, wall: b.endWindow },
    groups: {
      frame: { pieces: b.frame, at: lines }, flyer: { pieces: b.flyer, at: lines }, buttress: { pieces: b.buttress, at: lines }, panel: { pieces: b.panel, at: sides }, aisle: { pieces: b.aisle, at: turned ? aisles.filter(p => !mirrored(p, false)) : sides }, ...(turned ? { 'aisle 1': { pieces: turned.aisle, at: aisles.filter(p => mirrored(p, false)) } } : {}), floor: { pieces: b.floor, at: sides },
      centre: { pieces: b.centre, at: mids.map((z, i) => ({ x: 0, z, turn: 0, id: `bay ${i + 1}` })) },
      end: { pieces: b.end, at: n > 1 ? [{ x: 0, z: -half, turn: H, id: 'east' }, { x: 0, z: half, turn: -H, id: 'west' }] : [] },
    },
    box: { min: [-far, 0, -half - 1.4], max: [far, g.wallTop + g.roofRise, half + 1.4] },
  }
}

function whole(d: BayDesign, coarse: boolean, hung: boolean): Building {
  const l = lay(d), g = l.g, common = buildBay(d, coarse), same = !d.heights && Math.abs(g.A - g.L) < 0.01
  const corner: Bay = same ? common : buildBay(d, coarse, { dims: l.cornerBay, pane: 'corner', corner: true }), blind = buildBay(d, coarse, { blind: true })
  const narrow = l.side / g.L, apse = buildBay({ ...d, lights: Math.min(2, d.lights), triforiumArches: Math.max(1, Math.round(d.triforiumArches * narrow)), triforiumRise: Math.max(d.triforiumRise, 1.7) }, coarse, { dims: l.apseBay, pane: 'apse', roofless: true })
  const groups: Record<string, Group> = {}, niches: Niche[] = [], yard = (): Yard => ({ d, l, p: new Pieces(), coarse, niches: [], hung })
  const add = (name: string, pieces: Piece[], at: Place[]) => { if (at.length && pieces.length) groups[name] = { pieces, at } }
  /** `alike` names work that reads everything from its yard, so that it need not be done again while nothing it reads has changed. */
  const make = <T>(name: string, at: Place[], work: (y: Yard) => T, alike = false, fit?: Fit, bays = 0): T => {
    const done = ({ d, l, fit, bays }: { d: BayDesign; l: Plan; fit?: Fit; bays: number }) => { const y = { ...yard(), d, l, fit, bays }, made = work(y); return { pieces: y.p.build(), niches: y.niches, made } }
    const y = alike ? remember(`${name} ${coarse} ${hung}`, { d, l, fit, bays }, done) : done({ d, l, fit, bays }); add(name, y.pieces, at)
    for (const p of at) { const c = Math.cos(p.turn), s = Math.sin(p.turn); for (const n of y.niches) niches.push({ ...n, at: n.at ?? p.id ?? name, x: p.x + n.x * c + n.z * s, z: p.z + n.z * c - n.x * s, turn: n.turn + p.turn }) }
    return y.made
  }

  // ---- Pier lines and bays along each arm. `t` runs outwards from the crossing.
  type Arm = { name: string; n: number; end: number; at: (t: number, side: 1 | -1) => Place; mid: (t: number) => Place }
  const arms: Arm[] = [
    { name: 'nave', n: l.nave, end: l.west, at: (t, s) => ({ x: 0, z: t, turn: s > 0 ? 0 : Math.PI, id: s > 0 ? 'south' : 'north' }), mid: t => ({ x: 0, z: t, turn: 0, id: '' }) },
    { name: 'choir', n: l.choir, end: l.east, at: (t, s) => ({ x: 0, z: -t, turn: s > 0 ? 0 : Math.PI, id: s > 0 ? 'south' : 'north' }), mid: t => ({ x: 0, z: -t, turn: 0, id: '' }) },
    { name: 'south arm', n: l.transept, end: l.south, at: (t, s) => ({ x: t, z: 0, turn: s > 0 ? -H : H, id: s > 0 ? 'west' : 'east' }), mid: t => ({ x: t, z: 0, turn: H, id: '' }) },
    { name: 'north arm', n: l.transept, end: l.south, at: (t, s) => ({ x: -t, z: 0, turn: s > 0 ? -H : H, id: s > 0 ? 'west' : 'east' }), mid: t => ({ x: -t, z: 0, turn: H, id: '' }) },
  ]
  const frame: Place[] = [], flyer: Place[] = [], mass: Place[] = [], panel: Place[] = [], aisle: Place[] = [], centre: Place[] = [], first: Place[] = [], firstMid: Place[] = [], tower: Place[] = []
  for (const a of arms) for (const s of [1, -1] as const) {
    const put = (list: Place[], t: number, id: string) => { const p = a.at(t, s); list.push({ ...p, id: `${a.name}, ${id}, ${p.id} side` }) }
    for (let i = 0; i <= a.n; i++) {
      const t = l.corner + i * g.L, id = `pier ${i + 1}`, front = a.name !== 'choir' && i === a.n, underTower = a.name === 'nave' && i >= a.n - 1
      put(frame, t, id)
      if (!front && !underTower) { put(flyer, t, id); if (i > 0 || a.n === 0) put(mass, t, id) }
    }
    for (let i = 0; i < a.n; i++) { const t = l.corner + (i + 0.5) * g.L, id = `bay ${i + 2}`; put(a.name === 'nave' && i === a.n - 1 ? tower : panel, t, id); put(aisle, t, id); if (s > 0) centre.push({ ...a.mid(t), id: `${a.name}, ${id}` }) }
    put(first, g.a + g.A / 2, 'bay 1'); if (s > 0) firstMid.push({ ...a.mid(g.a + g.A / 2), id: `${a.name}, bay 1` })
  }
  for (let i = 1; i < l.sides; i++) { const p = { x: 0, z: -l.east, turn: i * 2 * l.half, id: `apse, pier ${i}` }; frame.push(p); flyer.push(p); mass.push(p) }
  // Every aisle window along the nave and choir has its own place in the story. Those in the arms show the saints.
  const story = storyWindows(l).map(w => (opensAt(l, w.z) ? { ...w, x: Math.sign(w.x) * (l.beside!.x1 + 0.36) } : w)), others = 4
  aisle.forEach((p, i) => { const w = story.find(w => Math.abs(w.z - p.z) < 0.01 && (w.side === 'type') === (p.turn > 1)); p.pane = p.x === 0 && w ? w.layer : story.length + (i % others) })
  const gores = Array.from({ length: l.sides }, (_, i) => ({ x: 0, z: -l.east, turn: (i * 2 + 1) * l.half, id: `apse, side ${i + 1}`, pane: i }))
  add('frame', common.frame, frame)
  // Where the aisles end in the towers, the last shafts are carried on corbels, clear of the doors to the stairs.
  const atTower = (p: Place) => p.x === 0 && Math.abs(p.z - l.west) < 0.01; add('respond', common.respond, frame.filter(p => !atTower(p))); add('corbelled respond', common.corbelled, frame.filter(atTower))
  add('flyer', common.flyer, flyer); add('buttress', common.buttress, mass)
  if (same) { panel.push(...first); centre.push(...firstMid) } else { add('corner panel', corner.panel, first); add('corner centre', corner.centre, firstMid) }
  add('panel', common.panel, panel); add('centre', common.centre, centre); add('tower panel', blind.panel, tower)
  add('apse panel', apse.panel, gores)
  // Bays that open into a chapel between the buttresses are sets of their own, one for each way the chapels are fitted and each side of the church.
  const open = aisle.filter(p => p.x === 0 && opensAt(l, p.z)), rooms = new Map<string, { fit: Fit; south: boolean; at: Place[] }>(), turns = open.map(p => p.pane!)
  open.forEach((p, i) => {
    const south = p.turn < 1, fit = fitOf(d.chapels!, keyOf(p.z > 0 ? 'nave' : 'choir', south ? 'south' : 'north', Math.round((Math.abs(p.z) - l.corner) / g.L - 0.5))), k = `${south} ${JSON.stringify(fit)}`;
    (rooms.get(k) ?? rooms.set(k, { fit, south, at: [] }).get(k)!).at.push({ ...p, pane: i })
  })
  const stiff = (p: Place) => !!waveOf(d, g) && keepsStraight(d, l, p.x, p.z), shut = aisle.filter(p => !open.includes(p))
  // A wave that differs from end to end is laid out away from the crossing, so that the church is alike on both sides.
  const turned = lopsided(waveOf(d, g)) ? buildBay(d, coarse, { flip: true }) : null, back = (p: Place) => !!turned && mirrored(p, true), bent = shut.filter(p => !stiff(p))
  add('aisle', common.aisle, bent.filter(p => !back(p))); if (turned) add('aisle 1', turned.aisle, bent.filter(back)); add('aisle 0', blind.aisle, shut.filter(stiff))
  const opened = (from: Bay, south: boolean) => (y: Yard) => { from.cover(y.p); sideChapel(y, south ? -1 : 1) };
  [...rooms.values()].forEach(({ fit, south, at }, i) => make(`aisle ${i + 2}`, at, opened(common, south), false, fit))
  // Chapels fitted out alike are one set; each that differs is a set of its own.
  const number = numbered(l.sides), fits = new Map<string, { fit?: Fit; bays: number; at: Place[] }>()
  gores.forEach((p, i) => { const fit = d.chapels && l.chapels ? fitOf(d.chapels, number[i]) : undefined, bays = number[i] === 1 ? l.lady.n : 0, k = `${bays} ${JSON.stringify(fit ?? null)}`; (fits.get(k) ?? fits.set(k, { fit, bays, at: [] }).get(k)!).at.push(p) });
  [...fits.values()].sort((a, b) => b.at.length - a.at.length).forEach(({ fit, bays, at }, i) => make(i ? `apse ${i + 1}` : 'apse', at, wedge, true, fit, bays))
  // Solid stone between the apse walls, where they turn.
  make('apse corner', Array.from({ length: l.sides + 1 }, (_, i) => ({ x: 0, z: -l.east, turn: i * 2 * l.half, id: `apse, turn ${i + 1}` })), ({ p }) => {
    const w = g.tw * Math.tan(l.half) + 0.12, b = p.get('wall', 'wall'), foot = g.capital + 0.28, top = g.wallTop + (d.heights?.gutter === 'yes' ? 0 : 1), high = d.heights ? ways(d, l).ledge : null, far = g.a / Math.cos(l.half) + g.tw / 2 + 0.12
    b.box([g.a - 0.1, foot, -w], [far, high ? high.y - 0.1 : top, w])
    if (!high) return
    // Beside the walk the turn of the wall is cut to a clean edge, so that a walker can pass.
    const q = l.apseBay, edge = (q.a + q.tw / 2) / Math.cos(l.half), t = Math.tan(l.half)
    for (const s of [1, -1]) face(b, [[edge, high.y - 0.1, 0], [edge, top, 0], [edge - w * t, top, s * w], [edge - w * t, high.y - 0.1, s * w]], [1, 0, s])
  })

  // ---- The four squares where aisle meets aisle, and the pier outside each that catches the arches of two arms.
  const mid = (g.a + g.tw / 2 + l.corner) / 2, quarter = [0, 1, 2, 3].map(i => ({ x: 0, z: 0, turn: i * H, id: ['south-west', 'south-east', 'north-east', 'north-west'][i] + ' corner' }))
  make('corner', quarter, ({ p }) => {
    const half = l.corner - mid
    // The square vault is the aisle's own, made as long as it is wide.
    squareVault(p, d, l, mid, half, coarse)
    const aTop = g.arcadeTop + 0.6, rl = Math.min(g.triTop - 0.2, aTop + g.A * 0.55), xo = g.a + g.tw / 2, oy = g.outer + 0.7, lead = p.get('roof', 'lead')
    lead.quad([oy, aTop, oy], [xo, rl, xo], [xo, rl, oy], [xo, rl, oy]); lead.quad([oy, aTop, oy], [oy, rl, xo], [xo, rl, xo], [xo, rl, xo])
    const c = l.corner + 0.55, r = 1.35, b = p.get('buttress', 'wall'), e = p.get('buttress', 'dressed')
    b.box([c - r, 0, c - r], [c + r, g.buttressTop - 1, c + r], true); e.frustum([c, c], [r + 0.18, r + 0.18], 0, [r, r], 1.1); e.frustum([c, c], [r + 0.12, r + 0.12], g.buttressTop - 1.1, [r * 0.72, r * 0.72], g.buttressTop + 0.3)
    cornerPinnacle(p, d, c, g.buttressTop + 0.2, Math.max(4, g.pinnacle * 1.25), coarse)
  })
  make('crossing', [{ x: 0, z: 0, turn: 0, id: 'crossing' }], crossing, true)
  const over = l.dome
  if (over) { make('dome', [{ x: 0, z: 0, turn: 0, id: 'dome' }], dome, true); make('dome side', sidesOf(over), domeSide, true) }

  if (l.crypt) make('crypt', [{ x: 0, z: 0, turn: 0, id: 'crypt' }], undercroft, true)
  if (d.heights) make('heights', [{ x: 0, z: 0, turn: 0, id: 'heights' }], highWays, true)

  // ---- The three fronts, the furniture and the floor
  make('west front', [{ x: 0, z: l.west, turn: -H, id: 'west front' }], y => front(y, 'west', new THREE.Matrix4()), true); make('transept front', [{ x: l.south, z: 0, turn: 0, id: 'south front' }, { x: -l.south, z: 0, turn: Math.PI, id: 'north front' }], y => front(y, 'transept', new THREE.Matrix4()), true)
  const furnished = make('fittings', [{ x: 0, z: 0, turn: 0, id: 'fittings' }], furnish, true)
  // ---- Where the people and the clergy sit
  const sat = d.seating ? seat(d.seating, d, l) : null, chairs = sat ? make('clergy', [{ x: 0, z: 0, turn: 0, id: 'clergy' }], ({ p }) => clergy(d.seating!, sat, l, p, coarse)) : []
  if (sat) for (const f of furniture(d.seating!, sat, coarse)) make(f.name, f.at, f.work)
  const altar = d.sanctuary ? make('sanctuary', [{ x: 0, z: 0, turn: 0, id: 'sanctuary' }], sanctuary) : null
  const fitted = { steps: [...furnished.steps, ...chairs, ...(altar?.steps ?? [])], lamps: [...(altar?.lamps ?? []), ...furnished.lamps], ...(altar ? { altar: platformOf(d, l.east, g.a).z } : {}) }

  const we = ends(d, l, 'west'), te = ends(d, l, 'transept'), top = Math.max(l.towerTop + l.spire, g.wallTop + g.roofRise + m(flecheOf(d)), (over?.top ?? 0) + 1)
  const windows: Record<string, TraceryPlan> = { window: common.window, aisle: common.aisleWindow, apse: apse.window, rose: we.rose, rose2: te.rose, chapel: chapelWindow(d, l), side: sideWindow(d, l, te.bar) }
  if (!same) windows.corner = corner.window
  if (te.lancet) windows.lancet = te.lancet

  if (open.length) windows.beside = shapeBeside(d, g, l.beside!).window

  if (over?.window) windows.drum = over.window
  if (over?.slit) windows.lantern = over.slit

  // Every high window keeps its own picture, whoever is taken out of the row.
  panel.forEach((p, i) => { p.pane = i })
  // ---- Parts that stand alone are taken out of their set and built from their own design.
  const alone: Building['alone'] = open.length ? { beside: { pane: 'aisle', turn: turns } } : {}
  Object.entries(readOwn(d.own)).forEach(([key, patch], i) => {
    const [set, id] = key.split('|') as [OwnSet, string], home = Object.keys(groups).find(k => baseOf(k) === set && !k.startsWith('own ') && groups[k].at.some(p => p.id === id)); if (!home) return
    const from = groups[home], n = from.at.findIndex(p => p.id === id), chapel = [...rooms.values()].find(r => r.at === from.at)
    const mine: BayDesign = { ...d, ...patch, ...(patch.pierStone && d.masonry ? { masonry: { ...d.masonry, stonePier: '' } } : {}) }, bay = buildBay(mine, coarse, { dims: { ...g, D: coreOf(d, patch), pinnacle: m(mine.pinnacleHeight) }, straight: stiff(from.at[n]), flip: back(from.at[n]) }), [place] = from.at.splice(n, 1), pane = `own ${i}`
    const y = yard(); if (chapel) opened(bay, chapel.south)({ ...y, d: mine, fit: chapel.fit })
    const pieces = (chapel ? y.p.build() : bay[set]).map(p => (p.finish === 'glass' ? { ...p, pane } : p))
    if (pieces.some(p => p.pane === pane)) { windows[pane] = chapel ? shapeBeside(mine, g, l.beside!).window : set === 'aisle' ? bay.aisleWindow : bay.window; alone[pane] = { pane: set === 'aisle' ? 'aisle' : 'window', turn: chapel ? turns[place.pane!] : place.pane ?? n } }
    groups[`own ${key}`] = { pieces, at: [{ ...place, pane: 0 }], d: mine }
    if (!from.at.length) delete groups[home]
  })
  const wide = Math.max(l.south + l.front + 7, g.outer + g.bd)
  return { scope: 'church', dims: g, plan: l, wave: waveOf(d, g), groups, windows, traces: { ...(turned ? withTurned(common.traces, turned.traces) : common.traces), ...armTraces(d, l) }, niches, fitted, story, shows: { aisle: story.length + others, ...(open.length ? { beside: open.length } : {}), apse: l.sides }, alone, box: { min: [-wide, 0, -l.east - Math.max(l.ring + 0.6 + g.bd, l.far - l.east)], max: [wide, top + 3.5, l.west + l.front + l.portal + 1] } }
}

/** Outlines of the arms, at the foot of the walls and at their head. */
function armTraces(d: BayDesign, l: Plan): Traces {
  const c = l.corner, g = l.g, both = [0.05, g.wallTop], path = (p: Vec3[]) => ({ set: 'whole' as const, path: p })
  const box = (x0: number, x1: number, z0: number, z1: number) => both.map(y => path([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0]]))
  const bays = (n: number, at: (t: number) => Vec3[]) => Array.from({ length: n + 1 }, (_, i) => path(at(c + i * g.L)))
  const f = g.wallTop + g.roofRise, tip = f + m(d.flecheHeight)
  return {
    ...domeTraces(d, l),
    naveBays: [...box(-c, c, c, l.west), ...bays(l.nave, t => [[-c, 0.05, t], [c, 0.05, t]])], choirBays: [...box(-c, c, -l.east, -c), ...bays(l.choir, t => [[-c, 0.05, -t], [c, 0.05, -t]])],
    transeptBays: [1, -1].flatMap(s => [...box(s * c, s * l.south, -c, c), ...bays(l.transept, t => [[s * t, 0.05, -c], [s * t, 0.05, c]])]),
    apseSides: both.map(y => path(Array.from({ length: l.sides + 1 }, (_, i) => { const a = i * 2 * l.half; return [Math.cos(a) * c, y, -l.east - Math.sin(a) * c] as Vec3 }))),
    flecheHeight: [path([[0, f - 1, 0], [0, tip, 0]]), path([[-2, f - 1, 0], [0, tip, 0], [2, f - 1, 0]]), path([[0, f - 1, -2], [0, tip, 0], [0, f - 1, 2]])],
  }
}

/** The same proportions as the windows cut in front.ts and chevet.ts, for painting their glass. */
function sideWindow(d: BayDesign, l: Plan, bar: number) { const g = l.g, { h } = sideOf(d, l); return planTracery(h, 3, g.arcadeTop - 2.4 - h * 1.5, 1.5, 2, 6, bar) }
function chapelWindow(d: BayDesign, l: Plan) {
  const y: Yard = { d, l, p: new Pieces(), coarse: true, niches: [] }
  let seen: TraceryPlan | null = null
  wedge(y, t => { seen = t })
  return seen!
}

function squareVault(p: Pieces, d: BayDesign, l: Plan, mid: number, half: number, coarse: boolean) {
  const g = l.g, spr = g.arcadeTop - g.aisleRise - 0.25, web = p.get('aisle', 'web'), ribs = p.get('aisle', 'dressed'), rib = Math.min(0.26, g.rib * 0.75), diag = half * Math.SQRT2
  vaultCell(web, web, half, half, mid, (x, z) => spr + vaultY(half, half, g.aisleRise, x, z), 0.2, coarse, (x, z) => [x, z + mid], 0, d.masonry?.webs)
  if (coarse) return
  for (const s of [1, -1]) sweepRib(p, 'aisle', d, Array.from({ length: 41 }, (_, i) => { const t = Math.sin(((i - 20) / 20) * H); return [mid + half * t, spr + archY(diag, g.aisleRise, t * diag), mid + s * half * t] as Vec3 }), [s, 0, -1], rib * 0.45, rib)
  ribs.lathe([[0, spr + g.aisleRise - rib * 1.3], [rib * 0.8, spr + g.aisleRise - rib * 1.1], [rib, spr + g.aisleRise - rib * 0.4], [rib * 0.9, spr + g.aisleRise]], mid, mid, 14)
}
function cornerPinnacle(p: Pieces, d: BayDesign, c: number, y: number, h: number, coarse: boolean) { pinnacle(p.get('buttress', 'dressed'), c, c, y, h, 0.8, d.crockets, coarse) }

export const build = (d: BayDesign, scope: Scope, bays: number, coarse = false, hung = false): Building => (scope === 'church' ? whole(d, coarse, hung) : study(d, bays, coarse))
