import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { P2 } from '../build/mesh'
import { linesOf, MOST, type Stroke, type Tracery } from './design'
import { bendAt, bendTo, farFrom, moved, pathOf, snapPoint, snapRadius, strokeAt, usual, type Spot } from './hand'
import { Frame, line, Stone } from './Rose'
import { solve, turns, within } from './solve'

export type Tool = 'pick' | 'circle' | 'curve' | 'rub'
/** What is held: a line of the design, or an opening, named by a point in it. */
export type Held = { line: number } | { cell: P2 } | null
type Grip = 'c' | 'r' | 'a' | 'b' | 'bend'
const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4
/** Where the handles of a line stand. */
const gripsOf = (s: Stroke): [Grip, P2, string][] => (s.kind === 'circle' ? [['c', s.c, 'Middle of the circle'], ['r', [s.c[0] + (s.c[0] < 0 ? -s.r : s.r), s.c[1]], 'Size of the circle']] : [['a', s.a, 'Start of the curve'], ['b', s.b, 'End of the curve'], ['bend', bendAt(s), 'Bend of the curve']])

/** The drawing board. One stroke is drawn and the wheel repeats it. `onDraft` shows a design while the hand still moves, and `onDone` keeps it. */
export function Board({ value: t, tool, held, diagram, onHold, onDraft, onDone }: { value: Tracery; tool: Tool; held: Held; diagram: boolean; onHold: (h: Held) => void; onDraft: (t: Tracery) => void; onDone: (t: Tracery) => void }) {
  const svg = useRef<SVGSVGElement>(null), [spot, setSpot] = useState<Spot | null>(null), [over, setOver] = useState<P2[][]>([])
  /** What the hand is doing, from press to release. */
  const act = useRef<{ kind: 'new' | 'grip' | 'rub'; grip: Grip; from: Tracery; i: number; start: P2; now: Tracery; moved: boolean } | null>(null)
  const s = useMemo(() => solve(t), [t]), whole = useMemo(() => turns(t), [t]), mine = held && 'line' in held ? t.strokes[held.line] : undefined, cell = held && 'cell' in held ? s.cells.find(c => within(held.cell, c.outline)) : undefined
  const place = (e: { clientX: number; clientY: number }): P2 => { const m = svg.current!.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, -p.y] }, reach = (px: number) => px * (2.12 / Math.max(200, Math.min(svg.current!.clientWidth, svg.current!.clientHeight)))
  const withLine = (d: Tracery, i: number, k: Stroke): Tracery => ({ ...d, strokes: d.strokes.map((x, j) => (j === i ? k : x)) })
  /** The line with one handle brought to a point. Snapping looks at the design without that line, so that it is not drawn to itself. */
  const drag = (d: Tracery, i: number, g: Grip, p: P2, near: number, free: boolean) => {
    const k = d.strokes[i], rest: Tracery = { ...d, strokes: d.strokes.filter((_, j) => j !== i) }, bare = act.current ? (bases.current?.d === d ? bases.current.s : (bases.current = { d, s: solve(rest, 0.4) }).s) : solve(rest, 0.4)
    if (k.kind === 'circle') {
      if (g === 'r') { const r = Math.min(2, Math.max(0.02, Math.hypot(p[0] - k.c[0], p[1] - k.c[1]))), q = free ? { r, why: '' } : snapRadius(rest, bare, k.c, r, near); setSpot({ p, why: q.why }); return withLine(d, i, { ...k, r: q.r }) }
      const q = free ? { p, why: '' } : snapPoint(rest, bare, p, near); setSpot(q); return withLine(d, i, { ...k, c: q.p })
    }
    if (g === 'bend') { setSpot(null); return withLine(d, i, { ...k, bend: bendTo(k, p) }) }
    const q = free ? { p, why: '' } : snapPoint(rest, bare, p, near); setSpot(q); if (same(q.p, g === 'a' ? k.b : k.a)) return d
    return withLine(d, i, { ...k, [g]: q.p })
  }
  const bases = useRef<{ d: Tracery; s: ReturnType<typeof solve> } | null>(null)
  /** Rubs out the piece under the hand, or brings it back. */
  const edgeAt = (p: P2, near: number) => { let best = near, hit: P2[] | null = null; for (const e of s.edges) if (!e.rim) { const d = farFrom(p, e.path); if (d < best) { best = d; hit = e.path } } return hit }
  const goneAt = (p: P2, near: number) => s.rubbed.find(r => farFrom(p, r.path) < near)
  const rub = (d: Tracery, p: P2, near: number) => { const e = edgeAt(p, near); return e && d.rubbed.length < MOST.rubbed ? { ...d, rubbed: [...d.rubbed, e[e.length >> 1]] } : d }

  const down = (e: PointerEvent) => {
    if (e.button) return
    const p = place(e), near = reach(e.pointerType === 'mouse' ? 11 : 20); svg.current!.setPointerCapture(e.pointerId); bases.current = null
    const g = (e.target as Element).getAttribute('data-grip') as Grip | null
    if (g && held && 'line' in held) { act.current = { kind: 'grip', grip: g, from: t, i: held.line, start: p, now: t, moved: false }; return }
    if (tool === 'rub') { const back = goneAt(p, near), now = back ? { ...t, rubbed: t.rubbed.filter((_, i) => i !== back.by) } : rub(t, p, near); act.current = { kind: 'rub', grip: 'c', from: t, i: back ? 1 : 0, start: p, now, moved: now !== t }; if (now !== t) onDraft(now); return }
    if (tool === 'pick') {
      const hit = strokeAt(t, p, near)
      // The copy that was touched becomes the one that is held.
      if (hit) { const now = withLine(t, hit.i, hit.as); onHold({ line: hit.i }); onDraft(now); act.current = null; return }
      const c = s.cells.find(c => within(p, c.outline)); onHold(c ? { cell: [c.disc.x, c.disc.y] } : null); return
    }
    if (t.strokes.length >= MOST.strokes) return
    const q = e.altKey ? p : snapPoint(t, s, p, near).p, k: Stroke = tool === 'circle' ? { kind: 'circle', c: q, r: Math.min(usual(t), 1) } : { kind: 'curve', a: q, b: [q[0], q[1] + 0.02], bend: 0 }, from = { ...t, strokes: [...t.strokes, k] }
    act.current = { kind: 'new', grip: tool === 'circle' ? 'r' : 'b', from, i: t.strokes.length, start: p, now: from, moved: false }
  }
  const move = (e: PointerEvent) => {
    const p = place(e), near = reach(e.pointerType === 'mouse' ? 11 : 20), a = act.current
    if (!a) {
      if (tool === 'rub') { const g = goneAt(p, near)?.path ?? edgeAt(p, near), mid = g && g[g.length >> 1]; setOver(mid ? [g, ...s.edges.map(x => x.path).concat(s.rubbed.map(x => x.path)).filter(x => whole.some(f => { const q = f(mid); return farFrom(q, x) < 0.006 }))] : []) }
      else if (tool === 'pick') { const h = strokeAt(t, p, near); setOver(h ? whole.map(f => pathOf(moved(h.as, f))) : []) }
      else { setOver([]); setSpot(e.altKey ? null : snapPoint(t, s, p, near)) }
      return
    }
    if (a.kind === 'rub') { if (!a.i) { const now = rub(a.now, p, near * 0.6); if (now !== a.now) { a.now = now; onDraft(now) } } return }
    if (!a.moved && Math.hypot(p[0] - a.start[0], p[1] - a.start[1]) < reach(5)) return
    if (!a.moved && a.kind === 'new') onHold({ line: a.i })
    a.moved = true; a.now = drag(a.from, a.i, a.grip, p, near, e.altKey); onDraft(a.now)
  }
  const up = () => {
    const a = act.current; act.current = null; bases.current = null; setSpot(null); setOver([]); if (!a) return
    // A press without a pull sets a circle of the size last used. A curve needs both its ends.
    if (a.kind === 'new' && !a.moved) { if (tool === 'circle') { onHold({ line: a.i }); onDone(a.from) } return }
    const k = a.now.strokes[a.i]; if (a.kind === 'new' && k?.kind === 'curve' && Math.hypot(k.a[0] - k.b[0], k.a[1] - k.b[1]) < 0.03) { onHold(null); onDraft({ ...a.from, strokes: a.from.strokes.slice(0, -1) }); return }
    if (a.kind === 'rub' ? a.now !== a.from : a.moved) onDone(a.now)
  }
  const nudge = (e: KeyboardEvent, g: Grip) => { const v = ({ ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, P2>)[e.key]; if (!v || !mine || !held || !('line' in held)) return; e.preventDefault(); const [, q] = gripsOf(mine).find(x => x[0] === g)!, by = e.shiftKey ? 0.05 : 0.01; onDone(drag(t, held.line, g, [q[0] + v[0] * by, q[1] + v[1] * by], 0, true)); setSpot(null) }

  const all = useMemo(() => (diagram ? linesOf(t).flatMap(k => whole.map(f => line(pathOf(moved(k, f))))).join('') : ''), [diagram, t, whole])
  return <div className="board" data-tool={tool}>
    <Frame ref={svg} role="application" aria-label="Drawing of the rose window" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (!act.current) { setOver([]); setSpot(null) } }}>
      <Stone s={s} />
      {all && <path d={all} className="diagram" />}
      {cell && s.cells.filter(c => c.kin === cell.kin).map((c, i) => <path key={i} d={line(c.outline, true)} className="kin" data-on={c === cell} />)}
      {s.loose.length > 0 && <path d={s.loose.map(p => line(p)).join('')} className="loose" />}
      {tool === 'rub' && <path d={s.rubbed.map(r => line(r.path)).join('')} className="gone" />}
      {over.length > 0 && <path d={over.map(p => line(p)).join('')} className="over" />}
      {mine && <><path d={whole.map(f => line(pathOf(moved(mine, f)))).join('')} className="over" /><path d={line(pathOf(mine))} className="mine" />{gripsOf(mine).filter(([g]) => tool === 'pick' || (tool === 'circle' ? g === 'r' : g === 'bend')).map(([g, [x, y], name]) => <circle key={g} data-grip={g} className="grip" cx={x} cy={-y} r={0.02} tabIndex={0} role="slider" aria-label={name} aria-valuetext={`${x.toFixed(2)}, ${y.toFixed(2)}`} aria-valuenow={Math.round(Math.hypot(x, y) * 100)} onKeyDown={e => nudge(e, g)} />)}</>}
      {spot && spot.why && <circle cx={spot.p[0]} cy={-spot.p[1]} r={0.014} className="spot" />}
    </Frame>
    <span className="why" aria-live="polite">{spot?.why ? `On ${spot.why}`.replace('On touching', 'Touching').replace('On through', 'Through').replace('On the same size', 'The same size') : ''}</span>
  </div>
}
