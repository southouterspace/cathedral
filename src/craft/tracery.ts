import { ends } from '../build/front'
import { lay } from '../model/plan'
import { EDGES, PLAIN, readTracery, writeTracery, type Tracery } from '../tracery/design'
import { STARTS } from '../tracery/library'
import { looseEnds, MOVES, NoMove, readBoard } from '../tracery/moves'
import { coreOf, standOf } from '../tracery/relief'
import { solve, type Solved } from '../tracery/solve'
import { before, raise } from './furnish'
import type { Finding } from './judge'
import { createMeasures } from './measures'
import type { Work } from './work'
import { defineTool, type Board, type Item } from './workshop'

const ROSES = { 'west rose': { key: 'roseWest', light: 'rose 1', where: 'The great wheel of the west front', end: 'west' }, 'transept roses': { key: 'roseArms', light: 'rose2 1', where: 'The wheels at the ends of both transepts', end: 'transept' } } as const, PETALS = 'petals'
type Rose = keyof typeof ROSES
const IDS = Object.keys(ROSES) as Rose[], number = (label: string, lo: number, hi: number, hard: [number, number]) => ({ kind: 'number' as const, label, period: [lo, hi] as const, hard })
const NET = createMeasures<object>({
  repeats: number('How often the design is repeated round the wheel', 3, 16, [3, 24]), way: { kind: 'choice', label: 'Each repeat is', options: [{ value: 'mirror', label: 'Mirrored' }, { value: 'whirl', label: 'Only turned' }] },
  foils: number('Foils in every opening, where 0 leaves them plain', 3, 8, [0, 16]), depth: number('Depth of the cusps', 0.4, 0.8, [0, 1]), bar: number('Width of the bars beside the usual', 0.7, 1.4, [0.3, 2]),
  relief: number('How deep the stone is carved, where 0 is flat', 0.3, 0.9, [0, 1]), edge: { kind: 'choice', label: 'Edges of the bars', options: EDGES.map(value => ({ value, label: value })) },
  variation: number('Grows another design from this one, adding lines of the same sizes. Each number gives its own', 1, 400, [1, 100000]),
}, {})
const kept = new Map<string, { t: Tracery; s: Solved }>()
/** The drawing of a rose and what it comes to, or null for the wheel of petals. */
export function drawingOf(w: Work, id: string): { t: Tracery; s: Solved } | null {
  const text = Object.hasOwn(ROSES, id) ? w.design[ROSES[id as Rose].key] : ''; let k = kept.get(text); if (k) return k
  const t = readTracery(text); if (!t) return null
  k = { t, s: solve(t) }; if (kept.size > 20) kept.delete(kept.keys().next().value!); kept.set(text, k); return k
}
const sizeOf = (w: Work, id: Rose) => ends(w.design, lay(w.design), ROSES[id].end).R
export const halfOf = (w: Work, id: string) => sizeOf(w, id as Rose)
const give = (w: Work, id: Rose, t: Tracery | null): Work => ({ ...w, design: { ...w.design, [ROSES[id].key]: writeTracery(t) } })
const open = (s: Solved) => s.cells.filter(c => c.holes.length)
/** A design from the library, shaped as asked. */
function wheel(id: string, more: Record<string, unknown>): Tracery | null {
  let t = STARTS.find(s => s.id === id)?.design; if (!t) return null
  const { variation, ...rest } = more, s = solve(t, 0.5)
  if (rest.repeats) t = MOVES.wheel.make(t, s, { repeats: rest.repeats }).t
  if (variation) try { t = MOVES.vary.make(t, s, { number: variation }).t } catch (e) { if (!(e instanceof NoMove)) throw e }
  const { repeats: _, ...last } = rest; return Object.keys(last).length ? MOVES.wheel.make(t, s, last).t : t
}
/** Drawing on a rose by name. The screen makes the same moves by hand. */
const board: Board<Work> = {
  how: 'Draw one line and the wheel repeats it, then rub out what is not wanted. Places are degrees from the top @ way out, where the rim is 1: "30@0.667". Name them from "places" and "crossings" and lines will meet exactly. Say what a circle touches and leave the radius to be found. Every line must end on another or it is left out of the stone. Relief comes last: "forward" on a line sets its bar before or behind the others, and "wheel" has the relief of the whole and the edges. To carry a rose to the other place, use "copy".',
  sheets: () => IDS.map(id => ({ id, where: ROSES[id].where })),
  moves: { ...Object.fromEntries(Object.entries(MOVES).map(([k, m]) => [k, { about: m.about, with: m.with }])), copy: { about: 'Draws here what is drawn in another place.', with: { from: IDS.map(x => `"${x}"`).join(' or ') } } },
  read: (w, on) => { const d = drawingOf(w, on); return d ? readBoard(d.t, d.s, sizeOf(w, on as Rose)) : { drawn: false, note: 'The wheel of petals stands here. The first move begins from a bare ring of six circles. "place" puts a design from the library here instead.' } },
  make: (w, on, move, a) => {
    if (move === 'copy') { const d = drawingOf(w, String(a.from)); return d ? { w: give(w, on as Rose, d.t), said: [`${ROSES[on as Rose].where} is drawn like the ${String(a.from)}.`] } : { error: `Nothing is drawn in "${String(a.from)}". The places are ${IDS.join(', ')}.` } }
    const d = drawingOf(w, on), t = d?.t ?? { ...PLAIN, eye: false }, s = d?.s ?? solve(t)
    try { const r = MOVES[move].make(t, s, a), n = solve(r.t, 0.5), was = new Set(looseEnds(t, s).map(o => o.line)), cut = (x: Solved) => open(x).length; return { w: give(w, on as Rose, r.t), said: [`${d || move === 'blank' ? '' : 'Begun from a bare ring of six. '}${r.said} ${cut(s) === cut(n) ? `${cut(n)} openings, as before.` : `${cut(s)} openings became ${cut(n)}.`}`, ...looseEnds(r.t, n).filter(o => !was.has(o.line)).map(o => `So far the piece of ${o.line} at ${o.at} reaches nothing, so it is left out of the stone.${o.nearest ? ` The nearest crossing is ${o.nearest}.` : ''}`)] } } catch (e) { if (e instanceof NoMove) return { error: e.message }; throw e }
  },
}
/** Below this an opening can hardly be cut or glazed. Our own measure, in metres. */
const LEAST = 0.06
export const tracery = defineTool<Work, object>({
  name: 'tracery', title: 'The stone of the rose windows', about: 'Roses drawn once and repeated round a wheel, after R. W. Billings. "place" puts a design from the library in a rose, and "trace" draws on it. The pictures in the glass belong to the glass tool, and their room changes with the stone, so settle the stone first.',
  measures: createMeasures<object>({}, {}), get: () => ({}), put: w => w, board,
  judge: w => IDS.flatMap((id): Finding[] => {
    const d = drawingOf(w, id); if (!d) return []
    const k = sizeOf(w, id) / (1 + d.s.half), loose = looseEnds(d.t, d.s), small = open(d.s).filter(c => 2 * (c.disc.r - d.s.half) * k < LEAST), name = id.replace(' ', '-')
    return [{ id: `${name}-lines`, label: `Lines of the ${id}`, grade: loose.length ? 'risk' : 'stands', why: loose.length ? `${loose.map(o => `${o.line} at ${o.at}`).join(', ')} ${loose.length > 1 ? 'reach' : 'reaches'} nothing, so that part is not built.` : 'Every line is held at both ends.', ...(loose.length ? { fix: `Carry it on to a crossing${loose[0].nearest ? `, such as ${loose[0].nearest}` : ''}, or remove it.` } : {}) },
      { id: `${name}-lights`, label: `Openings of the ${id}`, grade: small.length ? 'risk' : 'stands', why: small.length ? `${small.length} openings are less than ${LEAST * 100} cm across, too small to cut and glaze. This limit is our own.` : 'Every opening can be cut and glazed.', ...(small.length ? { fix: 'Rub out a line beside them, or make the bars thinner.' } : {}) }]
  }),
  facts: w => Object.assign({}, ...IDS.map(id => {
    const d = drawingOf(w, id), n = id === 'west rose' ? 'westRose' : 'transeptRoses'; if (!d) return { [n]: 'wheel of petals' }
    const k = sizeOf(w, id) / (1 + d.s.half), o = open(d.s), area = (p: readonly (readonly [number, number])[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2), cm = (v: number) => Math.round(Math.max(0, v) * k * 100)
    return { [n]: `${d.t.n} repeats, ${d.t.strokes.length} drawn lines`, [`${n}ThickCm`]: Math.round(200 * (d.t.relief > 0 ? Math.max(...d.s.bars.map(b => standOf(d.t.relief, b.rise))) : coreOf(0))), [`${n}Heights`]: d.t.relief > 0 ? new Set(d.s.bars.map(b => b.rise)).size : 1, [`${n}Openings`]: o.length, [`${n}Shapes`]: new Set(o.map(c => c.kin)).size, [`${n}OpenPercent`]: Math.round((o.reduce((v, c) => v + c.holes.reduce((x, h) => x + area(h as unknown as [number, number][]), 0), 0) / Math.PI) * 100), [`${n}SmallestLightCm`]: o.length ? cm(Math.min(...o.map(c => 2 * (c.disc.r - d.s.half)))) : 0, [`${n}LargestLightCm`]: o.length ? cm(Math.max(...o.map(c => 2 * (c.disc.r - d.s.half)))) : 0 }
  })) as Record<string, string | number>,
  places: {
    how: 'One design to a place. "with" shapes it: repeats, foils, bars, or a variation by number. "petals" is the wheel that the church tool shapes. Placing begins afresh: to change what is there, use "trace".', with: NET,
    spots: w => { const r = raise(w); return IDS.map(id => { const R = ROSES[id], d = drawingOf(w, id), l = r.lights.find(l => l.id === R.light); return { id, where: R.where, holds: [d ? STARTS.find(x => writeTracery(x.design) === w.design[R.key])?.id ?? 'a design of its own' : PETALS], room: 1, own: !!d, more: { ...(d ? { repeats: d.t.n, openings: open(d.s).length } : {}), roomForPictures: l?.room ?? 0 }, view: () => l && before(r, l) } }) },
    shelf: () => [{ id: PETALS, name: 'Wheel of petals', shelf: 'Wheels', text: 'Petals that open outwards between rings of circles.', source: 'Shaped by the church tool.' }, ...STARTS.map((s): Item => ({ id: s.id, name: s.name, shelf: s.group === 'billings' ? 'After Billings, whose curves are often later than High Gothic' : 'Wheels', text: s.note, source: s.group === 'billings' ? 'R. W. Billings, The Power of Form Applied to Geometric Tracery, 1851. Made from his curves, not copied from his plates.' : 'Drawn for this library. It copies no one building.' }))],
    put: (w, at, [what], more) => at.reduce((x, id) => give(x, id as Rose, wheel(what, more)), w), clear: (w, at) => at.reduce((x, id) => give(x, id as Rose, null), w),
  },
  sources: [{ says: 'Every design grows from one diagram of equal circles that touch, and is found by drawing whole lines and rubbing parts out. The same radius is used again and again.', source: 'R. W. Billings, The Power of Form Applied to Geometric Tracery, Blackwood, 1851. https://archive.org/details/powerofformappli00bill_0' }],
})
