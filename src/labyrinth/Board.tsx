import { useMemo, useState } from 'react'
import type { Maze } from './design'
import { line, Laid } from './Plan'
import { draw, spotAt } from './shape'
import { join, spotsOf, trace, turnHere, turnsAt, type Spot } from './way'

const ORDINAL = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
/** Names a spot for those who cannot see it, and under the drawing for those who can. */
export const tell = (z: Maze, s: Spot) => {
  const where = typeof s.at === 'number' ? (z.arms === 4 ? ['on the side one first comes to', 'on the side of the altar', 'on the far side'][s.at - 1] : `on axis ${s.at}`) : s.at === 'first' ? 'beside the way in' : 'on the other side of the way in', a = s.k === 0 ? 'the floor outside' : `the ${ORDINAL(s.k)}`, b = s.k === z.rings ? 'the middle' : `the ${ORDINAL(s.k + 1)} ring`
  return turnsAt(z, s) ? `Let both rings pass: ${a} and ${b}, ${where}` : `Turn here: from ${a} into ${b}, ${where}`
}
/** What one press does. With `whole`, the rest of the way is mended at once, as near the hand as can be. */
export const press = (z: Maze, s: Spot, whole: boolean): Maze | null => { const m = turnHere(z, s); return m && (whole ? join(m, s) : m) }

/** The drawing board. Every dot is a place where the way may turn from one ring to the next. */
export function Board({ value: z, R, whole, way, onDone }: { value: Maze; /** Half its width in the church, in metres. */ R: number; whole: boolean; /** Whether the way is drawn as a thread. */ way: boolean; onDone: (z: Maze) => void }) {
  const [over, setOver] = useState<Spot | null>(null), t = useMemo(() => draw(z, R), [z, R]), spots = useMemo(() => spotsOf(z).filter(s => typeof s.at === 'number' || !turnsAt(z, s)), [z]), open = t.loops.length
  // While something is closed off, the places that would join it again are shown in gold.
  const mends = useMemo(() => new Set(open ? spots.flatMap((s, i) => { const m = turnHere(z, s); return m && trace(m).loops.length < open ? [i] : [] }) : []), [z, spots, open])
  const next = useMemo(() => (over ? press(z, over, whole) : null), [z, over, whole]), then = useMemo(() => (next ? draw(next, R) : null), [next, R]), size = R * 1.06, key = (s: Spot) => `${s.at} ${s.k}`
  const act = (s: Spot) => { const m = press(z, s, whole); if (m) { setOver(null); onDone(m) } }
  return <div className="maze-board">
    <svg viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`} role="group" aria-label="Plan of the labyrinth, with the way in at the foot" onPointerLeave={() => setOver(null)}>
      <Laid z={next ?? z} t={then ?? t} />
      {way && !then && <path d={line(t.walked)} className="thread" style={{ strokeWidth: t.m.w * 0.16 }} />}
      {!then && t.loops.map((p, i) => <path key={i} d={line(p)} className="closed" style={{ strokeWidth: t.m.w * 0.3 }} />)}
      {then && <><path d={line(then.walked)} className="thread next" style={{ strokeWidth: t.m.w * 0.16 }} />{then.loops.map((p, i) => <path key={i} d={line(p)} className="closed next" style={{ strokeWidth: t.m.w * 0.2 }} />)}</>}
      {spots.map((s, i) => { const [x, y] = spotAt(z, t.m, s), on = turnsAt(z, s); return <g key={key(s)} className="dot" data-on={on} data-mends={mends.has(i)} role="button" tabIndex={0} aria-label={tell(z, s)} transform={`translate(${x.toFixed(3)} ${y.toFixed(3)})`} onPointerEnter={() => setOver(s)} onFocus={e => { if (e.target.matches(':focus-visible')) setOver(s) }} onBlur={() => setOver(null)} onClick={() => act(s)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(s) } }}><circle r={t.m.w * 0.48} className="reach" /><circle r={t.m.w * 0.2} /></g> })}
    </svg>
    <span className="why" aria-live="polite">{over ? (next ? tell(z, over) : 'There is no room for another walk beside the way in') : ''}</span>
  </div>
}
