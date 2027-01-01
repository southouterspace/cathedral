import type { P2 } from '../build/mesh'
import { EDGES, linesOf, MOST, PLAIN, recount, type Edge, type Foils, type Stroke, type Tracery } from './design'
import { bendTo, farFrom, moved, pathOf, snapPoint } from './hand'
import { at, nook } from './library'
import { coreOf, standOf, USUAL } from './relief'
import { solve, turns, within, type Solved } from './solve'
import { chance, vary } from './vary'

/** The moves of the tracing floor, without a screen. The app makes them by hand, and an agent by name. */
const gap = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]), DEG = 180 / Math.PI
/** Why a move cannot be made. */
export class NoMove extends Error {}
const no = (why: string): never => { throw new NoMove(why) }

// ---- Places and lines by name
/** A place is named by its turn from the top, in degrees, and its way out from the middle, where the rim is 1: `30@0.667`. */
export const nameOf = (p: P2) => { const r = Math.hypot(...p); if (r < 5e-4) return 'middle'; const a = ((Math.atan2(p[0], p[1]) * DEG) % 360 + 360) % 360, d = Math.round(a * 10) / 10; return `${d === 360 ? 0 : d}@${Math.round(r * 1000) / 1000}` }
/** The names that mean a place on any wheel. */
export const placesOf = (t: Tracery): { name: string; at: P2; what: string }[] => {
  const ring = linesOf({ ...t, ring: true, strokes: [] })[0] as Extract<Stroke, { kind: 'circle' }>, d = ring.c[1], half = 180 / t.n
  return [{ name: 'middle', at: [0, 0], what: 'the middle of the wheel' }, { name: 'rim', at: [0, 1], what: 'the rim, over a circle of the ring' }, { name: 'rim between', at: at(half, 1), what: 'the rim, between two of them' }, { name: 'ring', at: [0, d], what: 'the middle of a circle of the ring' }, { name: 'ring foot', at: [0, d - ring.r], what: 'where that circle comes nearest to the middle' }, { name: 'touch', at: at(half, d * Math.cos(Math.PI / t.n)), what: 'where two circles of the ring touch' }, { name: 'nook', at: at(half, nook(t.n).d), what: 'the middle of the round that fits between two of them and the rim' }]
}
/** Finds a place by name. A place that was nearly named is drawn to the crossing, middle or axis beside it, as the hand is on the screen. */
export function placeAt(t: Tracery, s: Solved, name: unknown, near = 0.012): { p: P2; why: string } {
  const text = String(name).trim(), known = placesOf(t).find(x => x.name === text.toLowerCase()); if (known) return { p: known.at, why: '' }
  const m = /^(-?\d+(?:\.\d+)?)\s*°?\s*@\s*(\d+(?:\.\d+)?)$/.exec(text); if (!m || Number(m[2]) > 2) return no(`"${text}" is no place. Name one as degrees from the top @ way out, where the rim is 1, such as "30@0.667", or as ${placesOf(t).map(x => `"${x.name}"`).join(', ')}.`)
  return snapPoint(t, s, at(Number(m[1]), Number(m[2])), near)
}
/** The lines as they are called: the rim, the ring, the eye, and the others by number. */
export function namedLines(t: Tracery): { name: string; s: Stroke }[] {
  const all = linesOf(t), own = all.slice(all.length - t.strokes.length), base = all.slice(0, all.length - t.strokes.length)
  return [{ name: 'rim', s: { kind: 'circle', c: [0, 0], r: 1 } }, ...base.map(s => ({ name: s.kind === 'circle' && gap(s.c, [0, 0]) < 1e-6 ? 'eye' : 'ring', s })), ...(t.strokes.length ? own : []).map((s, i) => ({ name: `line ${i + 1}`, s }))]
}
/** Which of the drawn lines a name means. */
export function lineAt(t: Tracery, name: unknown): number { const m = /^(?:line )?(\d+)$/.exec(String(name).trim().toLowerCase()), i = m ? Number(m[1]) - 1 : -1; return i >= 0 && i < t.strokes.length ? i : no(t.strokes.length ? `There is no drawn line called "${String(name)}". There are ${t.strokes.map((_, i) => `line ${i + 1}`).join(', ')}. The ring and the eye belong to the wheel.` : 'No line is drawn yet but the wheel itself.') }

// ---- Drawing
/** How large a circle is: a number, or what it does to another line. */
export type Size = { radius: number } | { like: string } | { through: string } | { touching: string } | { holding: string }
/** The radius that fits. `touching` a line is the nearest size that meets it without crossing, `holding` one that closes round it, and `itself` means its own copies round the wheel. */
export function radiusFor(t: Tracery, s: Solved, c: P2, size: Size): number {
  if ('radius' in size) return size.radius >= 0.02 && size.radius <= 2 ? size.radius : no('A radius lies between 0.02 and 2, where the rim is 1.')
  if ('through' in size) { const r = gap(placeAt(t, s, size.through).p, c); return r >= 0.02 ? r : no('That place is the middle of the circle itself.') }
  const which = 'like' in size ? size.like : 'touching' in size ? size.touching : size.holding, f = turns(t), name = String(which).trim().toLowerCase()
  if (name === 'itself') { const d = Math.min(...f.map(g => gap(g(c), c)).filter(d => d > 1e-3)); return 'touching' in size && Number.isFinite(d) ? d / 2 : no('A circle can touch its own copies only when its middle is not the middle of the wheel.') }
  const l = namedLines(t).find(l => l.name === (/^\d+$/.test(name) ? `line ${name}` : name)) ?? no(`There is no line called "${name}". There are ${namedLines(t).map(l => l.name).join(', ')}, and "itself".`)
  if (l.s.kind !== 'circle') return no(`${l.name} is a curve. A circle can be like, touch or hold only another circle. Use "through" with a place on the curve.`)
  const k = l.s; if ('like' in size) return k.r
  const all = f.flatMap(g => { const d = gap(g(k.c), c); return 'touching' in size ? [Math.abs(d - k.r)] : [d + k.r] }).filter(r => r >= 0.02); return all.length ? Math.min(...all) : no(`No circle round that place touches ${l.name}.`)
}
const room = (t: Tracery) => { if (t.strokes.length >= MOST.strokes) no(`A design holds ${MOST.strokes} lines. Remove one first.`) }
export const addStroke = (t: Tracery, s: Stroke): Tracery => { room(t); return { ...t, strokes: [...t.strokes, s] } }
export const setStroke = (t: Tracery, i: number, s: Stroke): Tracery => ({ ...t, strokes: t.strokes.map((x, j) => (j === i ? s : x)) })
export const removeStroke = (t: Tracery, i: number): Tracery => ({ ...t, strokes: t.strokes.filter((_, j) => j !== i) })
/** Bends a curve so that it runs through a place. */
export const bentTo = (s: Extract<Stroke, { kind: 'curve' }>, p: P2) => ({ ...s, bend: bendTo(s, p) })

// ---- Rubbing out
/** The piece of a line, from crossing to crossing, that lies nearest. The rim is never rubbed out. */
export function pieceAt(s: Solved, p: P2, near: number): P2[] | null { let best = near, hit: P2[] | null = null; for (const e of s.edges) if (!e.rim) { const d = farFrom(p, e.path); if (d < best) { best = d; hit = e.path } } return hit }
export const middleOf = (path: P2[]): P2 => { const a = path[(path.length - 1) >> 1], b = path[path.length >> 1]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
export const goneAt = (s: Solved, p: P2, near: number) => s.rubbed.find(r => farFrom(p, r.path) < near)
export const rubOut = (t: Tracery, piece: P2[]): Tracery => (t.rubbed.length < MOST.rubbed ? { ...t, rubbed: [...t.rubbed, middleOf(piece)] } : t)
export const bringBack = (t: Tracery, by: number): Tracery => ({ ...t, rubbed: t.rubbed.filter((_, i) => i !== by) })

// ---- Cusps
/** Gives one opening and all its copies foils of their own, or with `rest` lets them follow the others again. */
export function cuspOpening(t: Tracery, s: Solved, cell: Solved['cells'][number], foils: Foils | 'rest'): Tracery {
  const f = turns(t), kin = s.cells.filter(c => c.kin === cell.kin), others = t.own.filter(o => !kin.some(c => f.some(g => within(g(o.at), c.outline))))
  return { ...t, own: foils === 'rest' || others.length >= MOST.own ? others : [...others, { at: [cell.disc.x, cell.disc.y], foils }] }
}

// ---- What an agent asks for, by name
type Args = Record<string, unknown>
interface Move { about: string; with: Record<string, string>; make: (t: Tracery, s: Solved, a: Args) => { t: Tracery; said: string } }
const PLACE = 'A place', SIZES = { radius: 'Its size, where the rim is 1', like: 'The same size as another circle: "ring", "eye", "line 2"', through: 'A place it passes through', touching: 'A circle it just touches: "rim", "ring", "eye", "line 2", or "itself" for its own copies', holding: 'A circle it closes round and touches' }
const flagOf = (v: unknown, name: string) => (typeof v === 'boolean' ? v : no(`"${name}" is true or false.`)), numberOf = (v: unknown, name: string, a: number, b: number) => (typeof v === 'number' && v >= a && v <= b ? v : no(`"${name}" is a number from ${a} to ${b}.`))
const foilsOf = (v: unknown): Foils => (v === 'fit' ? 'auto' : Math.round(numberOf(v, 'foils', 0, 16)))
/** How far a bar stands forward, or `usual` for where its kind stands. */
const forwardOf = (v: unknown, name: string) => (v === 'usual' ? undefined : numberOf(v, name, -1, 1))
const sizeIn = (a: Args): Size | null => { const k = Object.keys(SIZES).filter(k => a[k] !== undefined); if (k.length > 1) no(`Give one size only, not ${k.join(' and ')}.`); return k.length ? k[0] === 'radius' ? { radius: numberOf(a.radius, 'radius', 0.02, 2) } : ({ [k[0]]: String(a[k[0]]) } as unknown as Size) : null }
const spoken = (s: Stroke) => (s.kind === 'circle' ? `circle about ${nameOf(s.c)}, radius ${Math.round(s.r * 1000) / 1000}` : `${s.flow ? 'curve that turns over' : s.bend ? 'curve' : 'straight line'} from ${nameOf(s.a)} to ${nameOf(s.b)}${s.bend ? `, bend ${Math.round(s.bend * 1000) / 1000}` : ''}`)
const pulled = (q: { p: P2; why: string }, asked: unknown) => (q.why && nameOf(q.p) !== String(asked).trim() ? ` "${String(asked)}" was drawn to ${nameOf(q.p)}, ${q.why}.` : '')
function shaped(t: Tracery, s: Solved, k: Stroke, a: Args): { s: Stroke; said: string } {
  let said = ''; const put = (name: string) => { const q = placeAt(t, s, a[name]); said += pulled(q, a[name]); return q.p }, light = { ...(a.light === undefined ? {} : flagOf(a.light, 'light') ? { light: true } : { light: undefined }), ...(a.forward === undefined ? {} : { rise: forwardOf(a.forward, 'forward') }) }
  if (k.kind === 'circle') { const wrong = ['from', 'to', 'bend', 'by', 'flow'].filter(x => a[x] !== undefined); if (wrong.length) no(`A circle has no ${wrong.join(', ')}.`); const c = a.middle === undefined ? k.c : put('middle'), size = sizeIn(a); return { s: { ...k, c, r: size ? radiusFor(t, s, c, size) : k.r, ...light }, said } }
  const wrong = ['middle', ...Object.keys(SIZES)].filter(x => a[x] !== undefined); if (wrong.length) no(`A curve has no ${wrong.join(', ')}. To run it through a place, use "by".`)
  const next = { ...k, a: a.from === undefined ? k.a : put('from'), b: a.to === undefined ? k.b : put('to'), ...(a.bend === undefined ? {} : { bend: numberOf(a.bend, 'bend', -3, 3) }), ...(a.flow === undefined ? {} : flagOf(a.flow, 'flow') ? { flow: true } : { flow: undefined }), ...light }
  if (gap(next.a, next.b) < 0.02) no('A curve needs two places that lie apart.'); if (a.by !== undefined && a.bend !== undefined) no('Give "bend" or "by", not both.')
  return { s: a.by === undefined ? next : bentTo(next, put('by')), said }
}
const FORWARD = 'How far its bar stands forward of the others: from -1 at the back to 1 at the front, or "usual"'
const CURVE = { from: PLACE, to: PLACE, bend: 'Height of the curve over half its length, to the left as it goes: 0 is straight, 1 is half a circle, below 0 bends right', by: 'A place it should run towards at its highest, instead of a bend', flow: 'True to turn over halfway, as an ogee', light: 'True for a thinner bar', forward: FORWARD }
/** One kind of piece or opening is named by any of its copies, so a place may lie in any part of the wheel. */
const cellAt = (t: Tracery, s: Solved, name: unknown) => { const q = placeAt(t, s, name, 0.0001).p; return s.cells.find(c => within(q, c.outline)) ?? no(`No opening lies at "${String(name)}".`) }
export const MOVES: Record<string, Move> = {
  circle: { about: 'Draws a circle, and the wheel repeats it. Give its middle and one size.', with: { middle: PLACE, ...SIZES, light: CURVE.light, forward: FORWARD }, make: (t, s, a) => { room(t); if (a.middle === undefined || !sizeIn(a)) no('A circle needs a middle and one size: radius, like, through, touching or holding.'); const q = shaped(t, s, { kind: 'circle', c: [0, 0], r: 0.1 }, a); return { t: addStroke(t, q.s), said: `Line ${t.strokes.length + 1} is a ${spoken(q.s)}.${q.said}` } } },
  curve: { about: 'Draws a straight line, an arc or an ogee from place to place, and the wheel repeats it.', with: CURVE, make: (t, s, a) => { room(t); if (a.from === undefined || a.to === undefined) no('A curve needs "from" and "to".'); const q = shaped(t, s, { kind: 'curve', a: [0, 0], b: [0, 1], bend: 0 }, a); return { t: addStroke(t, q.s), said: `Line ${t.strokes.length + 1} is a ${spoken(q.s)}.${q.said}` } } },
  // The line itself is out of the way while it is moved, so that it is not drawn to where it was.
  change: { about: 'Changes a drawn line: whatever is named, and nothing else.', with: { line: 'Which, such as "line 2"', middle: PLACE, ...SIZES, ...CURVE }, make: (t, _, a) => { const i = lineAt(t, a.line), { line: _l, ...rest } = a; if (!Object.keys(rest).length) no('Say what should change.'); const hid: Tracery = { ...t, strokes: t.strokes.map((x, j): Stroke => (j === i ? { kind: 'circle', c: [0, 0], r: 2 } : x)) }; if (rest.like !== undefined && [`line ${i + 1}`, String(i + 1)].includes(String(rest.like))) no('A line cannot be measured against itself.'); const q = shaped(hid, solve(removeStroke(t, i), 0.5), t.strokes[i], rest); return { t: setStroke(t, i, q.s), said: `Line ${i + 1} is now a ${spoken(q.s)}.${q.said}` } } },
  remove: { about: 'Takes a drawn line away. Those after it move up by one.', with: { line: 'Which, such as "line 2"' }, make: (t, _, a) => { const i = lineAt(t, a.line); return { t: removeStroke(t, i), said: `Line ${i + 1}, a ${spoken(t.strokes[i])}, is gone.${i < t.strokes.length - 1 ? ' The lines after it are now numbered one lower.' : ''}` } } },
  rub: { about: 'Rubs out pieces of lines, from crossing to crossing, with all their copies.', with: { at: 'A place on the piece, or a list. The pieces are named by their middles' }, make: (t, s, a) => {
    let d = t, now = s; const said: string[] = []
    for (const name of [a.at].flat()) { const q = placeAt(d, now, name, 0.0001).p, e = pieceAt(now, q, 0.03) ?? no(`No piece lies at "${String(name)}".`); if (d.rubbed.length >= MOST.rubbed) no(`No more than ${MOST.rubbed} pieces can be rubbed out.`); d = rubOut(d, e); now = solve(d, 0.5); said.push(nameOf(middleOf(e))) }
    return { t: d, said: `Rubbed out ${said.join(', ')}, and every copy.` } } },
  restore: { about: 'Brings back what was rubbed out.', with: { at: 'A place on the piece, or "all"' }, make: (t, s, a) => { if (a.at === 'all') return { t: { ...t, rubbed: [] }, said: 'Everything that was rubbed out is back.' }; const g = goneAt(s, placeAt(t, s, a.at, 0.0001).p, 0.03) ?? no(s.rubbed.length ? `Nothing was rubbed out there. Rubbed out: ${[...new Map(s.rubbed.map(r => [r.by, nameOf(middleOf(r.path))])).values()].join(', ')}.` : 'Nothing is rubbed out.'); return { t: bringBack(t, g.by), said: `The piece at ${nameOf(middleOf(g.path))} is back, with its copies.` } } },
  cusp: { about: 'Gives one opening and its copies foils of their own.', with: { at: 'A place in the opening', foils: 'How many leaves, 0 for none, "fit" for what suits it, or "as the others"' }, make: (t, s, a) => { const c = cellAt(t, s, a.at), f = a.foils === 'as the others' ? 'rest' : foilsOf(a.foils), next = cuspOpening(t, s, c, f), n = s.cells.filter(x => x.kin === c.kin).length; return { t: next, said: `${n === 1 ? 'The opening' : `${n} openings`} at ${nameOf([c.disc.x, c.disc.y])}: ${f === 'rest' ? 'foils as the others' : f === 'auto' ? 'foils that fit' : f ? `${f} foils` : 'plain'}.` } } },
  wheel: { about: 'Sets what belongs to the whole wheel. A new number of repeats carries every line with it.', with: { repeats: 'From 3 to 24', way: '"mirror" or "whirl"', ring: 'True for the ring of equal circles that touch', eye: 'True for a circle in the middle that touches the ring', foils: 'Foils of every opening: a number, 0 for none, or "fit"', depth: 'How deep the cusps reach, 0 to 1', bar: 'Width of the bars beside the usual, 0.3 to 2', relief: 'How deep the stone is carved: 0 is flat, 1 the deepest', edge: `Edges of the bars: ${EDGES.join(', ')}. Splay is cut slantwise`, rimForward: 'How far the rim stands forward, -1 to 1, or "usual"', ringForward: 'The same for the ring', eyeForward: 'The same for the eye' }, make: (t, _, a) => {
    if (!Object.keys(a).length) no('Say what should change.'); if (a.way !== undefined && a.way !== 'mirror' && a.way !== 'whirl') no('"way" is "mirror" or "whirl".')
    if (a.edge !== undefined && !EDGES.includes(a.edge as Edge)) no(`"edge" is ${EDGES.join(', ')}.`)
    const stand = { ...t.stand }; for (const k of ['rim', 'ring', 'eye'] as const) if (a[`${k}Forward`] !== undefined) stand[k] = forwardOf(a[`${k}Forward`], `${k}Forward`)
    const d = a.repeats === undefined ? t : recount(t, Math.round(numberOf(a.repeats, 'repeats', 3, MOST.n)))
    return { t: { ...d, ...(a.way ? { way: a.way as Tracery['way'] } : {}), ...(a.ring === undefined ? {} : { ring: flagOf(a.ring, 'ring') }), ...(a.eye === undefined ? {} : { eye: flagOf(a.eye, 'eye') }), ...(a.foils === undefined ? {} : { foils: foilsOf(a.foils) }), ...(a.depth === undefined ? {} : { depth: numberOf(a.depth, 'depth', 0, 1) }), ...(a.bar === undefined ? {} : { bar: numberOf(a.bar, 'bar', 0.3, 2) }), ...(a.relief === undefined ? {} : { relief: numberOf(a.relief, 'relief', 0, 1) }), ...(a.edge ? { edge: a.edge as Edge } : {}), stand }, said: `The wheel: ${Object.entries(a).map(([k, v]) => `${k} ${String(v)}`).join(', ')}.` } } },
  vary: { about: 'Keeps every line and adds one to three more, with sizes the design already holds. Each number gives its own.', with: { number: 'Any whole number' }, make: (t, _, a) => { const rnd = chance(Math.round(numberOf(a.number, 'number', 1, 100000))); for (let i = 0; i < 400; i++) { const v = vary(t, rnd); if (v) return { t: v, said: `Added ${v.strokes.slice(t.strokes.length).map((k, j) => `line ${t.strokes.length + j + 1}, a ${spoken(k)}`).join('; ')}.` } } return no('This design is too full to add to. Remove a line first.') } },
  blank: { about: 'Clears the board to a wheel with nothing drawn on it but the ring.', with: { repeats: 'From 3 to 24' }, make: (_, _s, a) => ({ t: { ...PLAIN, eye: false, n: a.repeats === undefined ? 6 : Math.round(numberOf(a.repeats, 'repeats', 3, MOST.n)) }, said: 'The board holds only the ring of circles that touch.' }) },
}

/** All that is on the board, in words and numbers. Of things that are repeated, one of each is named. */
export function readBoard(t: Tracery, s: Solved, /** Half the width of the rose, in metres. */ R: number) {
  const k = R / (1 + s.half), m = (v: number) => Math.round(v * k * 100) / 100, f = turns(t), seen = new Set<number>(), lines = namedLines(t), first = <T,>(list: T[], p: (x: T) => P2): { x: T; copies: number }[] => { const out: { x: T; at: P2; copies: number }[] = []; for (const x of list) { const q = p(x), o = out.find(o => f.some(g => gap(g(o.at), q) < 0.008)); if (o) o.copies++; else out.push({ x, at: q, copies: 1 }) } return out }
  // Each kind is named by the copy that stands nearest to the top, on the right.
  const lead = <T,>(list: T[], p: (x: T) => P2) => [...list].sort((a, b) => { const turn = (q: P2) => (Math.round(Math.atan2(q[0], q[1]) * DEG * 10) / 10 + 360) % 360; return turn(p(a)) - turn(p(b)) })
  const on = (p: P2) => lines.find(l => f.some(g => farFrom(p, pathOf(moved(l.s, g))) < 0.006))?.name, touching = (p: P2) => [...new Set(lines.filter(l => f.some(g => farFrom(p, pathOf(moved(l.s, g))) < 0.008)).map(l => l.name))]
  const high = (rise: number) => (t.relief > 0 ? { forward: rise, standsOutCm: Math.round((standOf(t.relief, rise) - coreOf(t.relief)) * 100) } : {})
  return {
    repeats: t.n, way: t.way, foils: t.foils === 'auto' ? 'fit' : t.foils, depth: t.depth, bar: t.bar, relief: t.relief, edge: t.edge, barWidthMetres: m(2 * s.half),
    lines: lines.map(l => ({ line: l.name, is: l.name === 'rim' ? 'the rim, radius 1' : spoken(l.s), ...(l.s.light ? { light: true } : {}), ...high(l.name === 'rim' ? t.stand.rim ?? USUAL.rim : l.s.rise ?? (l.s.light ? USUAL.light : USUAL.line)) })),
    places: [...placesOf(t).map(x => ({ place: x.name, at: nameOf(x.at), what: x.what }))],
    crossings: first(lead(s.nodes, p => p), p => p).map(({ x, copies }) => ({ at: nameOf(x), copies, of: touching(x) })),
    pieces: first(lead(s.edges.filter(e => !e.rim), e => middleOf(e.path)), e => middleOf(e.path)).map(({ x, copies }) => ({ at: nameOf(middleOf(x.path)), copies, of: on(middleOf(x.path)) })),
    openings: lead(s.cells, c => [c.disc.x, c.disc.y]).filter(c => !seen.has(c.kin) && seen.add(c.kin)).sort((a, b) => b.disc.r - a.disc.r).map(c => ({ at: nameOf([c.disc.x, c.disc.y]), copies: s.cells.filter(x => x.kin === c.kin).length, acrossMetres: Math.max(0, m(2 * (c.disc.r - s.half))), ...(c.holes.length ? { cusps: c.cusps } : { pierced: false }), ...(c.own ? { own: true } : {}) })),
    ...(s.rubbed.length ? { rubbedOut: [...new Map(s.rubbed.map(r => [r.by, nameOf(middleOf(r.path))])).values()] } : {}),
    ...(s.loose.length ? { reachNothing: looseEnds(t, s) } : {}),
  }
}
/** The lines that hold on to nothing, where each piece lies, and the nearest place it could be carried to. */
export function looseEnds(t: Tracery, s: Solved) {
  const lines = namedLines(t), f = turns(t), out: { line: string; at: string; nearest?: string }[] = []
  for (const p of s.loose) { const q = middleOf(p), l = lines.find(l => f.some(g => farFrom(q, pathOf(moved(l.s, g))) < 0.006)); if (!l || out.some(o => o.line === l.name)) continue; const near = [p[0], p.at(-1)!].flatMap(e => s.nodes.map(n => ({ n, d: gap(n, e) }))).filter(x => x.d > 0.008).sort((a, b) => a.d - b.d)[0]; out.push({ line: l.name, at: nameOf(q), ...(near ? { nearest: nameOf(near.n) } : {}) }) }
  return out
}
