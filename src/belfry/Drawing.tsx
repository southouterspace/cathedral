import { useMemo } from 'react'
import { board, BOARD_THICK } from './analyse'
import { boardsAt, profile } from './build'
import type { BelfryDesign, Tower } from './design'
import { layout, type FrameLayout, type Seat } from './layout'

type Rib = BelfryDesign['rib']
const n = (v: number) => v.toFixed(3)
/** The outside of a bell of width 1, with its lip at 0 and its crown at -0.78. */
const outline = (() => { const p = profile('heavy').outer, r = p.map(([x, y]) => `${n(x)},${n(-y)}`), l = [...p].reverse().map(([x, y]) => `${n(-x)},${n(-y)}`); return `M${r.join('L')}L${l.join('L')}Z` })()
/** The bell cut down the middle, to show how thick it is cast. */
export const cut = (rib: Rib) => { const { outer, inner } = profile(rib), half = (s: number) => [...outer, ...inner].map(([x, y]) => `${n(s * x)},${n(-y)}`).join('L'); return `M${half(1)}ZM${half(-1)}Z` }

/** A bell with its yoke, drawn from the middle of its axle. */
export function BellShape({ seat, hanging, ghost }: { seat: Pick<Seat, 'bell' | 'hang'>; hanging: BelfryDesign['hanging']; ghost?: boolean }) {
  const D = seat.bell.diameter, lip = seat.hang.drop, crown = lip - 0.78 * D, high = hanging === 'balanced' ? 0.76 * D : Math.max(0.2, 0.2 * D)
  return <g className={ghost ? 'ghost' : undefined}>
    {!ghost && <path className="clapper" d={`M0 ${n(lip - 0.6 * D)}V${n(lip - 0.02 * D)}`} style={{ strokeWidth: 0.07 * D }} />}
    <path className="bronze" transform={`translate(0 ${n(lip)}) scale(${n(D)})`} d={outline} />
    <rect className="yoke" x={-0.11 * D} width={0.22 * D} y={crown - 0.09 * D - high} height={high + 0.06 * D} />
    <circle className="axle" r={0.05 + D * 0.02} />
  </g>
}

interface Look { way: 'x' | 'z'; /** World to drawing, sideways. */ sx: (t: Tower, v: number) => number; sy: (y: number) => number }
const across = (w: 'x' | 'z') => (w === 'x' ? 'z' : 'x')

function Frame({ f, d, look, ghost }: { f: FrameLayout; d: BelfryDesign; look: Look; ghost?: boolean }) {
  const t = d.timber, { way, sx, sy } = look, c = f.tower[way], h = f.side / 2, X = (v: number) => sx(f.tower, v), side = way === 'x' ? 1 : -1
  const at = (v: number, y: number) => `${n(X(v))} ${n(sy(y))}`
  const box = (v: number, y0: number, y1: number, w = t) => <rect className="oak" x={X(v) - w / 2} width={w} y={sy(y1)} height={Math.max(0, y1 - y0)} />
  const back = [...f.seats].sort((a, b) => (a[across(way)] - b[across(way)]) * side)
  if (ghost) return <g className="ghost">{f.tiers.map((q, i) => <rect key={i} x={X(c) - h} width={2 * h} y={sy(q.head)} height={q.head - q.foot} />)}{f.seats.map((s, i) => <g key={i} transform={`translate(${n(X(s[way]))} ${n(sy(s.y))})`}><BellShape seat={s} hanging={d.hanging} ghost /></g>)}</g>
  return <g>
    {f.trusses.map((q, i) => { const tier = f.tiers[q.tier], y0 = tier.foot + t, y1 = tier.axle
      return q.way !== way ? <g key={i} className="far">{box(q.at, y0, y1)}</g> : <g key={i} className="far">{[q.from + t / 2, q.to - t / 2].map((e, k) => <g key={k}><path className="brace" style={{ strokeWidth: t * 0.85 }} d={`M${at(e, y0)}L${at(q.mid, y1 - t * 0.7)}`} />{d.bracing === 'crosses' && <path className="brace" style={{ strokeWidth: t * 0.85 }} d={`M${at(q.mid, y0)}L${at(e, y1 - t * 0.7)}`} />}</g>)}{box(q.mid, y0, y1)}</g> })}
    {back.map((s, i) => { const turns = s.way === way && s.hang.angle > 0, r = s.hang.drop, lean = Math.min(s.hang.angle, 3.05), a = [Math.sin(lean) * r, Math.cos(lean) * r]
      return <g key={i} transform={`translate(${n(X(s[way]))} ${n(sy(s.y))})`}>
        {turns && <path className="arc" d={`M${n(-a[0])} ${n(a[1])}A${n(r)} ${n(r)} 0 ${lean > Math.PI / 2 ? 1 : 0} 0 ${n(a[0])} ${n(a[1])}`} />}
        <g className={turns ? 'swings' : undefined} style={turns ? { '--lean': `${(s.hang.angle * 180) / Math.PI}deg`, animationDuration: `${s.hang.stroke}s` } as React.CSSProperties : undefined}><BellShape seat={s} hanging={d.hanging} /></g>
      </g> })}
    {f.tiers.map((q, i) => <g key={i}>
      {[q.foot + t / 2, q.head - t / 2].map((y, k) => <rect key={k} className="oak" x={X(c) - h} width={2 * h} y={sy(y + t / 2)} height={t} />)}
      {[-1, 1].map(k => <g key={k}>{box(c + k * (h - t / 2), q.foot + t, q.head - t)}{d.frame === 'walls' && <rect className="oak" x={X(c) + k * h - (k < 0 ? 0.35 : 0)} width={0.35} y={sy(q.head)} height={t} />}</g>)}
    </g>)}
    {f.seats.length > 0 && f.foot > f.tower.floor + 0.05 && [-1, 1].map(k => { const w = f.tower.inside / 2; return <path key={k} className="stone" d={`M${n(X(c) + k * w)} ${n(sy(f.foot))}h${n(-k * (w - h + t * 1.2))}l${n(k * (w - h + t * 1.2))} 0.9Z`} /> })}
  </g>
}

/** Both bell chambers cut down the middle, with the design in full and, while another is tried, today's in outline. */
export function Section({ design, now, room = [], towers, label }: { design: BelfryDesign; now?: BelfryDesign; /** Belfries to leave room for, so that the scale holds still while they are tried. */ room?: BelfryDesign[]; towers: Tower[]; label: string }) {
  const frames = useMemo(() => layout(design, towers), [design, towers]), was = useMemo(() => (now ? layout(now, towers) : []), [now, towers])
  const list = [...towers].sort((a, b) => a.x - b.x), way = design.axis === 'north-south' ? 'x' : 'z', wide = (t: Tower) => t.inside + 2 * t.wall, gap = 1.7
  const left = new Map<string, number>(); let w = 0; for (const t of list) { left.set(t.id, w + wide(t) / 2); w += wide(t) + gap } w -= gap
  const base = Math.min(...list.map(t => t.floor)), chamber = Math.max(...list.map(t => t.floor + t.height)) - base
  // The empty height above the bells is cut away.
  const spare = useMemo(() => Math.max(0, ...room.flatMap(d => layout(d, towers).map(f => f.head - f.tower.floor))), [room, towers]), high = Math.min(chamber, Math.max(6.5, spare + 1.6, ...[...frames, ...was].map(f => f.head - f.tower.floor + 1.6))), torn = high < chamber - 0.1, sy = (y: number) => high - (y - base)
  const look: Look = { way, sy, sx: (t, v) => left.get(t.id)! + (way === 'x' ? 1 : -1) * (v - t[way]) }, man = (list.length > 1 ? wide(list[0]) + gap / 2 : w + 0.8)
  return <svg className="section" preserveAspectRatio="xMidYMax meet" viewBox={`-0.1 -0.3 ${n((list.length > 1 ? w : w + 1.6) + 0.2)} ${n(high + 1.7)}`} role="img" aria-label={label}>
    {list.map(t => { const x = left.get(t.id)!, o = t.opening, top = o.spring + o.rise, a = (design.slope * Math.PI) / 180, deep = board(t)
      return <g key={t.id}>
        {[-1, 1].map(k => <g key={k}>
          <rect className="stone" x={x + (k < 0 ? -wide(t) / 2 : t.inside / 2)} width={t.wall} y={sy(t.floor + t.height)} height={t.height} />
          {o.at.length > 0 && <><rect className="void" x={x + (k < 0 ? -wide(t) / 2 : t.inside / 2)} width={t.wall} y={sy(top)} height={top - o.sill} />
            {boardsAt(design, o).map(y => <path key={y} className={`board ${design.covering}`} d={`M${n(x + k * (t.inside / 2 + t.wall / 2 + (deep * Math.cos(a)) / 2))} ${n(sy(y))}l${n(-k * deep * Math.cos(a))} ${n(-deep * Math.sin(a))}`} />)}</>}
        </g>)}
        <rect className="stone" x={x - wide(t) / 2} width={wide(t)} y={sy(t.floor)} height={0.35} />
        <text x={x} y={sy(t.floor) + 1.15}>{t.name}</text>
      </g> })}
    {frames.map(f => <Frame key={f.tower.id} f={f} d={design} look={look} />)}
    {now && was.map(f => <Frame key={f.tower.id} f={f} d={now} look={look} ghost />)}
    {torn && list.map(t => <path key={t.id} className="torn" d={`M${n(left.get(t.id)! - wide(t) / 2 - 0.3)} -0.4v0.35${'l0.4 0.35l0.4 -0.35'.repeat(Math.ceil((wide(t) + 0.6) / 0.8))}V-0.4Z`} />)}
    <g className="man" transform={`translate(${n(man)} ${n(sy(base))})`}><circle cy={-1.58} r={0.13} /><path d="M-0.2-0.75L-0.17-1.38Q0-1.5 0.17-1.38L0.2-0.75H0.13L0.11 0H0.02L0-0.7L-0.02 0H-0.11L-0.13-0.75Z" /></g>
  </svg>
}

/** One stretch of the opening, large, with driven rain coming in from the right and the sound going out. */
export function Louvres({ design, tower }: { design: BelfryDesign; tower: Tower }) {
  const a = (design.slope * Math.PI) / 180, deep = board(tower), W = 3.2, H = 1.5, wall = (W - tower.wall) / 2 - 0.35, x1 = wall + tower.wall / 2 + (deep * Math.cos(a)) / 2, x0 = x1 - deep * Math.cos(a), rise = deep * Math.sin(a)
  const boards: number[] = []; if (design.gap >= 0.02) for (let y = H + 0.1 + rise; y > -rise - design.gap; y -= design.gap) boards.push(y)
  // Each streak falls 1 in 3 and stops at the first board it meets.
  const rain = Array.from({ length: 9 }, (_, i) => { const y = -0.75 + i * 0.27; let end = -0.05; for (const b of boards) { const m = rise / (x1 - x0), k = (b - m * x1 - (y + W / 3)) / (-1 / 3 - m), hit = Number.isFinite(k) && k <= x1 && k >= x0 ? k : null; if (hit !== null) end = Math.max(end, hit) } return { y, end } })
  const wet = rain.filter(r => r.end < x0 && r.y + (W - x0) / 3 < H && r.y + (W - x0) / 3 > 0).length
  return <svg className="section louvre" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={wet ? 'Driven rain passes between the boards' : 'The boards stop driven rain'}>
    <rect className="void" x={wall} width={tower.wall} height={H} />
    {rain.map((r, i) => <path key={i} className={r.end < x0 ? 'rain wet' : 'rain'} d={`M${W} ${n(r.y)}L${n(r.end)} ${n(r.y + (W - r.end) / 3)}`} />)}
    {boards.map(y => <path key={y} className={`board ${design.covering}`} style={{ strokeWidth: BOARD_THICK }} d={`M${n(x1)} ${n(y)}L${n(x0)} ${n(y - rise)}`} />)}
    <text x={0.1} y={0.2} className="start">Inside</text><text x={W - 0.1} y={H - 0.1} className="end">Outside, driven rain</text>
  </svg>
}

const Tiny = ({ children, box = '0 0 60 40' }: { children: React.ReactNode; box?: string }) => <svg className="glyph" viewBox={box} aria-hidden>{children}</svg>
const Bell = ({ x, y, d, turn = 0, className }: { x: number; y: number; d: number; turn?: number; className?: string }) => <g transform={`translate(${x} ${y}) rotate(${turn})`}><g className={className}><path className="bronze" transform={`translate(0 ${d * 1.02}) scale(${d})`} d={outline} /><rect className="yoke" x={-d * 0.12} width={d * 0.24} y={-d * 0.12} height={d * 0.32} /></g></g>
const arrow = (x: number, y: number, dx: number, dy: number) => { const l = Math.hypot(dx, dy), u = dx / l, v = dy / l, h = (s: number) => `M${x + s * dx} ${y + s * dy}l${n(s * (-u * 4 - v * 3))} ${n(s * (-v * 4 + u * 3))}M${x + s * dx} ${y + s * dy}l${n(s * (-u * 4 + v * 3))} ${n(s * (-v * 4 - u * 3))}`; return `M${x - dx} ${y - dy}L${x + dx} ${y + dy}${h(1)}${h(-1)}` }

/** A small picture of one choice. */
export function Glyph({ of, value, steps }: { of: string; value: string; steps?: number[] }) {
  const id = `${of}:${value}`
  if (of === 'place') return <Tiny>{[10, 34].map((x, i) => <g key={x}><path className="line" d={`M${x} 38V8L${x + 8} 2L${x + 16} 8V38Z`} />{(value === 'both' || (value === 'south') === (i === 1)) && <Bell x={x + 8} y={12} d={value === 'both' ? 9 : 12} />}</g>)}</Tiny>
  if (of === 'tuning') return <Tiny>{[8, 16, 24, 32].map(y => <path key={y} className="faint" d={`M4 ${y}H56`} />)}{(steps ?? []).slice(0, 4).map((s, i) => <circle key={i} className="note" cx={11 + i * 12.5} cy={34 - s * 2.35} r={3} />)}</Tiny>
  if (of === 'rib') return <Tiny box="0.14 -0.33 0.52 0.35"><path className="bronze" fillRule="evenodd" d={cut(value as Rib)} /></Tiny>
  if (of === 'hanging') return <Tiny>{value === 'balanced' ? <><g transform="translate(30 20) rotate(-24)"><path className="bronze" transform="translate(0 13) scale(21)" d={outline} /><rect className="yoke" x={-5} width={10} y={-17} height={12} /><circle className="axle" r={1.6} /></g></> : <Bell x={30} y={value === 'full' ? 26 : 8} d={value === 'full' ? 20 : 24} turn={value === 'still' ? 0 : value === 'full' ? 165 : -40} />}{value === 'still' && <path className="iron" d="M50 14L43.5 27M41 24l5 5" />}{value === 'swing' && <path className="arc" d="M14 27A25 25 0 0 0 46 27" />}{value === 'full' && <path className="arc" d="M33 7A19 19 0 1 1 27 7" />}</Tiny>
  if (of === 'axis') return <Tiny><rect className="line" x={13} y={3} width={34} height={34} />{value === 'crossed' ? <path className="arrow" d={arrow(30, 13, 12, 0) + arrow(30, 28, 0, 7)} /> : <path className="arrow" d={value === 'east-west' ? arrow(30, 14, 12, 0) + arrow(30, 26, 12, 0) : arrow(24, 20, 0, 12) + arrow(36, 20, 0, 12)} />}</Tiny>
  if (of === 'frame') return <Tiny><path className="stone" d="M4 2h8v36H4ZM48 2h8v36H48Z" /><path className="wood" d={value === 'free' ? 'M17 37V10H43V37M17 37L30 11L43 37M12 38H48' : 'M8 12H52M8 34H52M20 34V12M40 34V12M20 34L30 13L40 34'} /></Tiny>
  if (of === 'bracing') return <Tiny><path className="wood" d={`M8 36H52M8 6H52M30 36V6M10 36L29 8M50 36L31 8${value === 'crosses' ? 'M30 36L10 8M30 36L50 8' : ''}`} /></Tiny>
  return <Tiny>{[4, 14, 24, 34].map(y => <path key={id + y} className={`board ${value}`} style={{ strokeWidth: 3 }} d={`M22 ${y - 5}L40 ${y + 7}`} />)}<path className="faint" d="M18 0V40M44 0V40" /></Tiny>
}
