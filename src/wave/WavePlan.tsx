import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp } from '../model/store'
import { derive, PIED, type BayDesign } from '../model/params'
import { Hint } from '../ui/kit'
import { shareAt, swell, waveOf, type Wave } from './wave'
import './wave.css'

const STEPS = 96, EDGES = [{ id: 'foot', name: 'Foot', size: 'waveFoot', slide: 'waveSlideFoot', side: 1 }, { id: 'top', name: 'Top', size: 'waveTop', slide: 'waveSlideTop', side: -1 }] as const
/** How far from its crest each handle stands, m, so that two crests in one place keep two handles. */
const STEM = 0.75
/** Where the first crest of an edge lies, as a share of the bay between its straight ends. */
function crest(w: Wave, id: 'foot' | 'top', slide: number) {
  const e = { ...w[id], slide }, at = (i: number) => shareAt(w, e, -w.bay / 2 + w.rest + (i / STEPS) * (w.bay - 2 * w.rest)); let best = 0
  for (let i = 1; i <= STEPS; i++) if (at(i) > at(best) + 1e-6) best = i
  return best / STEPS
}
/** One bay from above, with the curve of the foot and the curve of the top. Drag a crest outwards to make its wave larger, or along the wall to slide it. */
export function WavePlan({ design, onChange }: { design: BayDesign; onChange: (p: Partial<BayDesign>, done: boolean) => void }) {
  const svg = useRef<SVGSVGElement>(null), held = useRef<{ id: 'foot' | 'top'; dx: number; dy: number; /** The drawing may shift while its figures change, so a drag keeps the measure it began with. */ from: DOMMatrix } | null>(null), g = derive(design)
  // A straight wall has no wave to read, so one too small to see stands in for it.
  const w = waveOf(design, g) ?? waveOf({ ...design, waveFoot: 1e-6 }, g)!, half = w.bay / 2, run = w.bay - 2 * w.rest, t = g.outerWall / 2, deep = Math.min(g.bd, 3.2)
  const line = (h: number, off: number) => Array.from({ length: STEPS + 1 }, (_, i): [number, number] => { const z = (i / STEPS - 0.5) * w.bay; return [z, swell(w, w.high * h, z) + off] }), d = (p: [number, number][]) => `M${p.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}`
  const grips = EDGES.map(e => { const x = -half + w.rest + crest(w, e.id, w[e.id].slide) * run, y = swell(w, e.id === 'foot' ? 0 : w.high, x); return { ...e, x, y, hy: y + e.side * STEM } })
  const spot = (e: PointerEvent, m: DOMMatrix) => new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
  const grab = (e: PointerEvent<SVGGElement>, i: number) => { const from = svg.current!.getScreenCTM()!.inverse(), p = spot(e, from), q = grips[i]; held.current = { id: q.id, dx: q.x - p.x, dy: q.y - p.y, from }; e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault() }
  const moved = (e: PointerEvent<SVGGElement>, i: number, done: boolean) => {
    const h = held.current, q = grips[i]; if (!h || h.id !== q.id) return
    if (done) { held.current = null; onChange({}, true); return }
    const p = spot(e, h.from), u = Math.min(0.95, Math.max(0.05, (p.x + h.dx + half - w.rest) / run)), slide = Math.round(Math.min(100, Math.max(-100, (Math.PI * (u - crest(w, q.id, 0)) * 100) / (0.9 * Math.sin(Math.PI * u) ** 2))))
    onChange({ [q.size]: clamp(q.size, Math.round(((p.y + h.dy) / PIED) * 10) / 10), [q.slide]: Math.abs(slide) < 6 ? 0 : slide }, false)
  }
  const press = (e: KeyboardEvent, i: number) => {
    const q = grips[i], by = { ArrowDown: [q.size, 0.1], ArrowUp: [q.size, -0.1], ArrowRight: [q.slide, 5], ArrowLeft: [q.slide, -5] }[e.key] as ['waveFoot' | 'waveTop' | 'waveSlideFoot' | 'waveSlideTop', number] | undefined; if (!by) return
    e.preventDefault(); onChange({ [by[0]]: clamp(by[0], Number((design[by[0]] + by[1]).toFixed(1))) }, true)
  }
  const low = Math.min(-1.9, ...grips.map(q => q.hy - 0.5)), far = Math.max(deep + 0.3, ...grips.map(q => q.hy + 0.5))
  return <div className="wave-plan">
    <div className="k-label">One bay from above<Hint about="the drawing">Inside the church is at the top and the open air at the bottom. Drag a handle down to swell the wall outwards, up to draw it in, or sideways to slide the crest. The left end is nearer the crossing.</Hint></div>
    <svg ref={svg} viewBox={`${-half - 0.4} ${low} ${w.bay + 0.8} ${far - low}`} role="group" aria-label="One bay of the wall from above">
      {[-half, half].map(x => <rect key={x} className="mass" x={x - g.bw / 2} y={t} width={g.bw} height={deep} />)}
      <path className="body" d={`${d([...line(0, t), ...line(0, -t).reverse()])}Z`} />
      <path className="plumb" d={`M${-half} 0H${half}`} />
      {Array.from({ length: 17 }, (_, i) => (i / 16 - 0.5) * w.bay).map(z => <path key={z} className="cord" d={`M${z} ${swell(w, 0, z)}V${swell(w, w.high, z)}`} />)}
      <path className="foot" d={d(line(0, 0))} /><path className="top" d={d(line(1, 0))} />
      {grips.map((q, i) => <g key={q.id} className={`grip ${q.id}`} tabIndex={0} role="slider" aria-label={`Crest of the ${q.id}`} aria-valuenow={design[q.size]} aria-valuetext={`${design[q.size]} pieds outwards, slid ${design[q.slide]}%`} onKeyDown={e => press(e, i)} onPointerDown={e => grab(e, i)} onPointerMove={e => moved(e, i, false)} onPointerUp={e => moved(e, i, true)} onPointerCancel={e => moved(e, i, true)}>
        <path d={`M${q.x} ${q.y}V${q.hy}`} /><circle className="reach" cx={q.x} cy={q.hy} r={0.75} /><circle cx={q.x} cy={q.hy} r={0.2} /><text x={q.x + (q.x > half * 0.5 ? -0.36 : 0.36)} y={q.hy + 0.13} textAnchor={q.x > half * 0.5 ? 'end' : 'start'}>{q.name}</text>
      </g>)}
    </svg>
  </div>
}
