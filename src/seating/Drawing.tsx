import { memo, useMemo } from 'react'
import { labyrinthAt } from '../labyrinth/place'
import { ring } from '../labyrinth/shape'
import type { BayDesign } from '../model/params'
import { piers, type Plan } from '../model/plan'
import { DEEP, type Block, type Seat, type Seats } from './layout'

const n = (v: number) => v.toFixed(2)
const square = (x: number, z: number, w: number, h: number) => `M${n(x - w / 2)} ${n(z - h / 2)}h${n(w)}v${n(h)}h${n(-w)}Z`
/** A place someone has pointed at, in the block it belongs to. */
export interface Spot { block: string; x: number; z: number; sitting: boolean }

/** The stone of the plan, which changes only with the church. */
const Stone = memo(function Stone({ d, l }: { d: BayDesign; l: Plan }) {
  const g = l.g, o = g.outer - g.outerWall / 2, lab = labyrinthAt(d, l), e = -l.corner - g.L * 0.8
  return <>
    <path className="wall" d={`M${n(-o)} ${n(e)}V${n(-o)}H${n(-l.south)}V${n(o)}H${n(-o)}V${n(l.west)}H${n(o)}V${n(o)}H${n(l.south)}V${n(-o)}H${n(o)}V${n(e)}`} />
    {lab.r > 0 && [1, 0.66, 0.33].map(k => <polygon key={k} className="maze" points={ring(lab.maze.outline, lab.r * k).map(([x, y]) => `${x} ${lab.z + y}`).join(' ')} />)}
    {d.choirScreen !== 'open' && <path className={d.choirScreen === 'screen' ? 'screen shut' : 'screen'} d={`M${n(-g.a)} ${n(-g.a)}H${n(g.a)}`} />}
    {piers(d, l).filter(p => p[1] > e).map(([x, z, r], i) => <circle key={i} className="pier" cx={x} cy={z} r={r} />)}
    <path className="altar" d={`M0 ${n(e + 0.6)}v3.4M-1.1 ${n(e + 1.7)}h2.2`} />
  </>
})

/** The floor from above, with the altar at the top. Seats that see it are bright, and those that do not are only an outline. */
export function Floor({ d, l, seats, chosen, spot, onChoose }: { d: BayDesign; l: Plan; seats: Seats; chosen: string; spot: Spot | null; onChoose: (s: Spot) => void }) {
  const drawn = useMemo(() => { let bright = '', dim = '', wheel = ''; for (const b of seats.blocks) { for (const r of b.rows) { const w = Math.max(0.36, r.seats.length > 1 ? Math.hypot(r.seats[1].x - r.seats[0].x, r.seats[1].z - r.seats[0].z) - 0.1 : 0.45); for (const s of r.seats) { const p = square(s.x, s.z, r.turn ? DEEP : w, r.turn ? w : DEEP); if (s.sees) bright += p; else dim += p } } for (const s of b.wheels) wheel += square(s.x, s.z, 0.9, 0.9) } return { bright, dim, wheel } }, [seats])
  const box = useMemo(() => { const x = l.south + 1, top = -l.corner - l.g.L * 0.8; return [-x, top, x * 2, l.west + 1 - top].map(n).join(' ') }, [l])
  const point = (b: Block) => (e: React.PointerEvent<SVGRectElement>) => {
    const svg = e.currentTarget.ownerSVGElement!, at = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()), all: Seat[] = b.rows.flatMap(r => r.seats)
    const s = all.reduce<Seat | null>((a, c) => (!a || Math.hypot(c.x - at.x, c.z - at.y) < Math.hypot(a.x - at.x, a.z - at.y) ? c : a), null)
    onChoose({ block: b.id, x: s?.x ?? at.x, z: s?.z ?? at.y, sitting: !!s })
  }
  return <svg className="floor-plan" viewBox={box} role="img" aria-label={`Plan of the seating: ${seats.seats} seats, ${seats.sees} with sight of the altar`}>
    <Stone d={d} l={l} />
    {seats.ledges.map((q, i) => <path key={i} className="ledge" d={`M${n(q.x - Math.sign(q.x) * 0.3)} ${n(q.z - q.long / 2)}v${n(q.long)}`} />)}
    <path className="bright" d={drawn.bright} /><path className="dim" d={drawn.dim} /><path className="wheel" d={drawn.wheel} />
    {seats.blocks.map(b => <rect key={b.id} className="block" data-kind={b.kind} data-on={b.id === chosen} x={b.box[0]} y={b.box[1]} width={b.box[2] - b.box[0]} height={b.box[3] - b.box[1]} rx={0.3} onPointerDown={point(b)}><title>{b.name}</title></rect>)}
    {spot && <circle className="spot" cx={spot.x} cy={spot.z} r={0.55} />}
  </svg>
}
