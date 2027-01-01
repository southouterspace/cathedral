import * as THREE from 'three'
import { build, type Building } from '../build/church'
import { sheetsFor, type Shape } from '../build/pack'
import { surfaces } from '../build/surfaces'
import { designById, DESIGNS, GROUND_NAMES, place, SHELVES, type Design, type Placement } from '../mosaic/library'
import { BORDERS } from '../mosaic/draw'
import type { Surface } from '../mosaic/skin'
import { FINISH_NAMES, FINISHES } from '../model/finishes'
import { LEAF, lights, readPictures, writePictures, type Light } from '../model/glazing'
import { readSaints, standing, writeSaints, type Standing } from '../model/saints'
import { STATUES } from '../model/statues'
import { STORY } from '../model/story'
import { ICON_GROUPS, iconById, ICONS } from '../view/icons'
import { picturesFor } from '../view/programme'
import { readTracery, recount, writeTracery, type Tracery } from '../tracery/design'
import { STARTS } from '../tracery/library'
import { solve } from '../tracery/solve'
import { chance, vary } from '../tracery/vary'
import { createMeasures, speaks } from './measures'
import { built, type Work } from './work'
import { defineTool, type Item, type Spot } from './workshop'

/** The church raised from a design, with every place in it that can be given glass, a saint or mosaic. */
export interface Raised { b: Building; s: Pick<Shape, 'scope' | 'plan' | 'story' | 'windows' | 'sheets' | 'alone'>; lights: Light[]; saints: Building['niches']; surfaces: Surface[] }
const kept: { key: string; r: Raised }[] = []
/** What is chosen for the glass, the statues and the mosaic leaves the stone as it was, so the same church is not raised twice. */
export function raise(w: Work): Raised {
  const d = { ...built(w), saints: '', pictures: '' }, key = JSON.stringify(d), was = kept.find(k => k.key === key); if (was) return was.r
  const b = build(d, 'church', 5, false, true), s = { scope: 'church' as const, plan: b.plan, story: b.story, windows: b.windows, sheets: sheetsFor(b.windows, b.shows), alone: b.alone }
  const r: Raised = { b, s, lights: lights(s), saints: b.niches, surfaces: surfaces(d, { scope: 'church', dims: b.dims, places: Object.fromEntries(Object.entries(b.groups).map(([k, g]) => [k, g.at])) }, b.plan) }
  kept.unshift({ key, r }); kept.length = Math.min(kept.length, 2); return r
}
type V3 = [number, number, number]
type View = NonNullable<ReturnType<NonNullable<Spot['view']>>>
const round = (v: THREE.Vector3): V3 => v.toArray().map(x => Number(x.toFixed(1))) as V3

// ---- Glass
/** Which picture a pane shows, by the kind of window and its turn among them. */
export const showing = (s: Raised['s'], pane: string, turn: number): [string, number] => { const own = s.alone[pane]; return own ? [own.pane, (typeof own.turn === 'number' ? own.turn : own.turn[turn % own.turn.length]) % s.sheets[own.pane].count] : [pane, turn % s.sheets[pane].count] }
/** What a window shows now, as far as it has room. */
export const shownIn = (r: Raised, w: Work, l: Light) => picturesFor(r.s as Shape, l.pane, l.turn, w.design.pictures).slice(0, l.room)
/** Where to stand to read a window: square before it, on the inside. */
function before(r: Raised, l: Light): View | undefined {
  let best: View | undefined, least = Infinity
  for (const g of Object.values(r.b.groups)) for (const p of g.pieces) if (p.pane) for (const [i, at] of g.at.entries()) {
    const [pane, turn] = showing(r.s, p.pane, (p.turn ?? 0) + (at.pane ?? i)); if (pane !== l.pane || turn !== l.turn) continue
    p.geometry.computeBoundingBox(); const m = new THREE.Matrix4().makeRotationY(at.turn).setPosition(at.x, 0, at.z), box = p.geometry.boundingBox!, n = new THREE.Vector3().fromBufferAttribute(p.geometry.attributes.normal as THREE.BufferAttribute, 0).transformDirection(m), to = box.getCenter(new THREE.Vector3()).applyMatrix4(m)
    // The clearest pane is a single light. What stands before it, such as a pier, is cut away.
    // Of the chapels, the one on the axis first, then any that has it in the middle.
    const size = box.getSize(new THREE.Vector3()).length(), central = l.pane === 'chapel' && p.geometry.attributes.normal.array[0] < -0.99, rank = size + (l.pane !== 'chapel' ? 0 : central && at.pane === (r.b.plan.sides - 1) / 2 ? 0 : central ? 1000 : 2000)
    if (rank < least) { least = rank; best = { from: round(to.clone().addScaledVector(n, size * 1.2)), to: round(to), near: size * 1.2 - 1, wide: 50, inside: true } }
  }
  return best
}
/** The chapels that have this picture in their middle light. */
const middle = (r: Raised, l: Light) => (l.pane !== 'chapel' ? [] : Object.values(r.b.groups).flatMap(g => g.pieces.filter(p => p.pane === 'chapel' && p.geometry.attributes.normal.array[0] < -0.99).flatMap(p => g.at.filter(at => showing(r.s, 'chapel', (p.turn ?? 0) + (at.pane ?? 0))[1] === l.turn).map(at => (at.pane === (r.b.plan.sides - 1) / 2 ? 'the Lady chapel, on the axis' : `the chapel on side ${(at.pane ?? 0) + 1} of the apse`)))))
const NARROW = 'Its lights are too narrow for a picture to be read, so it has leafwork only. Fewer or wider lights would give it room: see the church tool, section window.'
const scenes = new Map(STORY.flatMap(p => [[p.type.scene, `Promise of "${p.fulfilment.title}". ${p.parallel.who}: ${p.parallel.source}`], [p.fulfilment.scene, `Fulfils "${p.type.title}". ${p.parallel.who}: ${p.parallel.source}`]]))
export const glass = defineTool<Work, object>({
  name: 'glass', title: 'What the windows tell', about: 'The subjects of the painted windows. The colour of the glass and the shape of the windows belong to the church tool, section window.',
  measures: createMeasures<object>({}, {}), get: () => ({}), put: w => w,
  places: {
    how: 'Give subjects from the ground up: the first lancet is filled, then the next. In a wheel the hub comes first, then the petals. Room left over is filled with leafwork. "leaf" leaves one space to leafwork, and "none" the whole window; "lights" says how many climb each lancet. Windows with the same picture change together. By old custom here the Old Testament is on the north and its fulfilment straight across on the south.',
    spots: w => { const r = raise(w), own = readPictures(w.design.pictures); return r.lights.map(l => ({ id: l.id, where: `${l.where}${middle(r, l).length ? `. It is the middle light of ${middle(r, l).join(' and ')}` : ''}`, ...(l.room ? { more: l.lights.length ? { lights: l.lights } : {} } : { note: NARROW }), room: l.room, holds: shownIn(r, w, l), own: own.has(l.id), view: () => before(r, l) })) },
    shelf: () => [{ id: LEAF, name: 'Leafwork', shelf: 'Ornament', text: 'A boss of leaves, to leave a space between pictures.', source: 'Ornament. Nothing is claimed for it.' }, ...ICONS.map((x): Item => ({ id: x.id, name: x.title, shelf: ICON_GROUPS[x.group], text: x.meaning, source: x.source, ...(scenes.has(x.id) ? { pairs: scenes.get(x.id) } : {}) }))],
    put: (w, at, what) => { const own = readPictures(w.design.pictures); for (const id of at) own.set(id, what); return { ...w, design: { ...w.design, pictures: writePictures(own) } } },
    clear: (w, at) => { const own = readPictures(w.design.pictures); for (const id of at) own.delete(id); return { ...w, design: { ...w.design, pictures: writePictures(own) } } },
  },
  meanings: ask => { const q = ask.trim().toLowerCase(); if (!q || Number.isFinite(Number(q))) return []; return [...STORY.filter(p => speaks(q, [p.type, p.fulfilment, p.parallel].map(x => `${'title' in x ? x.title : x.who} ${x.text} ${x.source} ${x.quote ?? ''}`).join(' '))).slice(0, 4).map(p => ({ title: `${p.type.title}, and ${p.fulfilment.title}`, text: `${p.parallel.who}: ${p.parallel.text}`, source: p.parallel.source, ...(p.parallel.quote ? { quote: p.parallel.quote } : {}) })), ...ICONS.filter(x => !scenes.has(x.id) && speaks(q, `${x.title} ${x.meaning} ${x.source}`)).slice(0, 4).map(x => ({ title: x.title, text: x.meaning, source: x.source }))] },
})

// ---- Saints
export const standingIn = (w: Work): Standing[] => standing(raise(w).saints, w.design)
export const saints = defineTool<Work, object>({
  name: 'saints', title: 'Who stands in the niches', about: 'The carved figures at the doors, beside the Cross and in the chapels. What all of them are made of belongs to the church tool, section saints.',
  measures: createMeasures<object>({}, {}), get: () => ({}), put: w => w,
  places: {
    how: 'One figure to a place, or "none" for an empty niche. "with" may give a finish of its own.',
    with: createMeasures<object>({ finish: { kind: 'choice', label: 'Made of', options: FINISHES.map(f => ({ value: f, label: FINISH_NAMES[f] })) } }, {}),
    spots: w => standingIn(w).map(({ id, where, who, finish, own, niche: n }) => ({ id, where, holds: [who], room: 1, own, more: { finish }, view: () => { const far = n.height * 1.9, y = n.y + n.height * 0.55; return { from: round(new THREE.Vector3(n.x + Math.cos(n.turn) * far, y + n.height * 0.1, n.z - Math.sin(n.turn) * far)), to: round(new THREE.Vector3(n.x, y, n.z)) } } })),
    shelf: () => STATUES.map((s): Item => ({ id: s.id, name: s.name, shelf: s.place, text: s.attributes.map(a => `${a.what}: ${a.meaning}${a.note ? ` ${a.note}` : ''}`).join(' '), source: s.attributes.map(a => a.source).join('; '), ...(s.feast ? { feast: s.feast } : {}) })),
    put: (w, at, [who], more) => { const own = readSaints(w.design.saints); for (const id of at) own.set(id, { ...own.get(id), who, ...(more as { finish?: (typeof FINISHES)[number] }) }); return { ...w, design: { ...w.design, saints: writeSaints(own) } } },
    clear: (w, at) => { const own = readSaints(w.design.saints); for (const id of at) own.delete(id); return { ...w, design: { ...w.design, saints: writeSaints(own) } } },
  },
})

// ---- Mosaic
const number = (label: string, lo: number, hi: number, hard: [number, number], unit?: string, about?: string) => ({ kind: 'number' as const, label, period: [lo, hi] as const, hard, ...(unit ? { unit } : {}), ...(about ? { about } : {}) })
const HOW = createMeasures<object>({
  tessera: number('Width of a stone', 5, 20, [4, 60], 'mm'), scale: number('Size of the picture against the space it has', 0.5, 2, [0.1, 5]), x: number('Moved to the right', -5, 5, [-50, 50], 'm'), y: number('Moved up', -5, 5, [-50, 50], 'm'), borderWidth: number('Width of the border', 0, 0.6, [0, 3], 'm'),
  border: { kind: 'choice', label: 'Border', options: Object.entries(BORDERS).map(([value, label]) => ({ value, label })) }, ground: { kind: 'choice', label: 'Ground', options: Object.entries(GROUND_NAMES).map(([value, label]) => ({ value, label })) },
  variety: number('How unlike neighbouring stones are', 0, 1, [0, 1]), joint: number('Joints, as a part of a stone', 0.02, 0.15, [0, 0.4]), tilt: number('Lean of the stones', 0, 15, [0, 45], '°'),
}, {})
export const choiceFor = (s: Surface, all: readonly Placement[]) => all.find(c => c.surface === s.id) ?? all.find(c => c.surface === s.group)
/** Square before a surface, as far off as it is large. A floor is seen aslant. */
function facing(s: Surface): View | undefined {
  const C = s.nu + 1, P = (i: number, j: number) => new THREE.Vector3().fromArray(s.pos, (j * C + i) * 3), box = new THREE.Box3(); for (let i = 0; i < s.pos.length; i += 3) box.expandByPoint(new THREE.Vector3().fromArray(s.pos, i))
  const to = P(s.nu >> 1, s.nv >> 1).lerp(P((s.nu + 1) >> 1, (s.nv + 1) >> 1), 0.5), n = P(s.nu, s.nv >> 1).sub(P(0, s.nv >> 1)).cross(P(s.nu >> 1, s.nv).sub(P(s.nu >> 1, 0))).normalize(), size = box.getSize(new THREE.Vector3()).length()
  if (s.kind === 'floor') return { from: round(to.clone().add(new THREE.Vector3(0, Math.min(14, size * 0.45), Math.min(18, size * 0.55)))), to: round(to) }
  // The top of the picture is the top of the surface, also on a vault seen from below.
  return { from: round(to.clone().addScaledVector(n, size)).map((v, i) => (i === 1 ? Math.max(1.2, v) : v)) as V3, to: round(to), up: round(P(s.nu >> 1, s.nv).sub(P(s.nu >> 1, 0)).normalize()), inside: true }
}
/** A wall whose middle is taken by an arch has room for a picture on either side of it. */
const arched = (s: Surface) => s.id.startsWith('spandrel')
/** The choices with these places laid bare. A group gives up what its members had of their own, and one member taken out leaves the rest of its group as it was. */
function without(w: Work, at: string[]): Placement[] {
  const all = raise(w).surfaces, named = (id: string) => all.filter(s => s.id === id || s.group === id), bare = new Set(at.flatMap(id => named(id).map(s => s.id)))
  return w.mosaic.flatMap(c => { if (bare.has(c.surface) || at.includes(c.surface)) return []; const mine = all.filter(s => s.group === c.surface), left = mine.filter(s => !bare.has(s.id)); return left.length === mine.length ? [c] : left.filter(s => !w.mosaic.some(o => o.surface === s.id)).map(s => ({ ...c, surface: s.id })) })
}
export const mosaic = defineTool<Work, object>({
  name: 'mosaic', title: 'Mosaic on vaults, walls and floors', about: 'Gold and glass laid on the stone. Each design says where it was really used, and most are out of period in the north: the pictures then belonged to the glass.',
  measures: createMeasures<object>({}, {}), get: () => ({}), put: w => w,
  places: {
    how: 'One design to a surface, and two scenes to a wall above an arch, left and right of it, or to a whole group of them by its group id. A choice for one surface outranks that of its group. "none" takes away what lies there. x and y are metres along the surface from its middle, right and up as seen by someone looking at it. On a ribbed vault the ribs cross a picture, so a smaller one between two ribs reads best.', with: HOW,
    spots: w => raise(w).surfaces.map(s => { const c = choiceFor(s, w.mosaic); return { id: s.id, where: s.name, group: s.group, groupName: s.groupName, kind: s.kind, room: arched(s) ? 2 : 1, holds: c ? [c.design, ...(c.beside ? [c.beside] : [])] : [], own: !!c, view: () => facing(s) } }),
    shelf: () => DESIGNS.map((d: Design): Item => ({ id: d.id, name: d.name, shelf: SHELVES.find(s => s.id === d.shelf)!.name, text: d.text, source: d.source, ...(d.quote ? { quote: d.quote } : {}), suits: d.suits, after: d.after, note: d.note })),
    put: (w, at, [id, other], more) => { const d = designById(id), rest = without(w, at), beside = other && d?.art.scene && designById(other)?.art.scene ? { beside: other } : {}; return { ...w, mosaic: d ? [...rest, ...at.map(s => ({ ...place(s, d, w.mosaic.find(c => c.surface === s)), ...beside, ...more }) as Placement)] : rest } },
    clear: (w, at) => ({ ...w, mosaic: without(w, at) }),
  },
})
/** The title of a subject of the glass. */
export const titleOf = (id: string) => iconById(id)?.title ?? id

// ---- The stone of the roses
const ROSES = { 'west rose': ['roseWest', 'rose 1', 'The great wheel of the west front'], 'transept roses': ['roseArms', 'rose2 1', 'The wheels at the ends of both transepts'] } as const, PETALS = 'petals'
const NET = createMeasures<object>({
  repeats: number('How often the design is repeated round the wheel', 3, 16, [3, 24]), way: { kind: 'choice', label: 'Each repeat is', options: [{ value: 'mirror', label: 'Mirrored' }, { value: 'whirl', label: 'Only turned' }] },
  foils: number('Foils in every opening, where 0 leaves them plain', 3, 8, [0, 16]), depth: number('Depth of the cusps', 0.4, 0.8, [0, 1]), bar: number('Width of the bars beside the usual', 0.7, 1.4, [0.3, 2]),
  variation: number('Grows another design from this one, adding lines of the same sizes. Each number gives its own', 1, 400, [1, 100000]),
}, {})
/** A design from the library, shaped as asked. */
function wheel(id: string, more: Record<string, unknown>): string {
  let t = STARTS.find(s => s.id === id)?.design; if (!t) return ''; const n = more.repeats as number | undefined; if (n) t = recount(t, Math.round(n))
  if (more.variation) { const rnd = chance(more.variation as number); let v: Tracery | null = null; for (let i = 0; i < 400 && !v; i++) v = vary(t, rnd); if (v) t = v }
  return writeTracery({ ...t, ...(more.way ? { way: more.way as Tracery['way'] } : {}), ...(more.foils !== undefined ? { foils: more.foils as number } : {}), ...(more.depth !== undefined ? { depth: more.depth as number } : {}), ...(more.bar ? { bar: more.bar as number } : {}) })
}
export const tracery = defineTool<Work, object>({
  name: 'tracery', title: 'The stone of the rose windows', about: 'Designs drawn once and repeated round a wheel, after R. W. Billings. A design drawn in the app, or written by hand as src/tracery/design.ts describes, is kept in the fields roseWest and roseArms of the design. The pictures in the glass belong to the glass tool, and their room changes with the stone.',
  measures: createMeasures<object>({}, {}), get: () => ({}), put: w => w,
  places: {
    how: 'One design to a place. "with" shapes it: repeats, foils, bars, or a variation by number. See it before you keep it. "petals" is the wheel that the church tool shapes.', with: NET,
    spots: w => { const r = raise(w); return Object.entries(ROSES).map(([id, [k, light, where]]) => { const t = readTracery(w.design[k]), s = t && solve(t), l = r.lights.find(l => l.id === light); return { id, where, holds: [t ? STARTS.find(x => writeTracery(x.design) === w.design[k])?.id ?? 'a design of its own' : PETALS], room: 1, own: !!t, more: s ? { repeats: t.n, openings: s.cells.filter(c => c.holes.length).length, linesThatReachNothing: s.loose.length, roomForPictures: l?.room ?? 0 } : { roomForPictures: l?.room ?? 0 }, view: () => l && before(r, l) } }) },
    shelf: () => [{ id: PETALS, name: 'Wheel of petals', shelf: 'Wheels', text: 'Petals that open outwards between rings of circles.', source: 'Shaped by the church tool.' }, ...STARTS.map((s): Item => ({ id: s.id, name: s.name, shelf: s.group === 'billings' ? 'After Billings, whose curves are often later than High Gothic' : 'Wheels', text: s.note, source: s.group === 'billings' ? 'R. W. Billings, The Power of Form Applied to Geometric Tracery, 1851. Made from his curves, not copied from his plates.' : 'Drawn for this library. It copies no one building.' }))],
    put: (w, at, [what], more) => ({ ...w, design: { ...w.design, ...Object.fromEntries(at.map(id => [ROSES[id as keyof typeof ROSES][0], what === PETALS ? '' : wheel(what, more)])) } }),
    clear: (w, at) => ({ ...w, design: { ...w.design, ...Object.fromEntries(at.map(id => [ROSES[id as keyof typeof ROSES][0], ''])) } }),
  },
})
