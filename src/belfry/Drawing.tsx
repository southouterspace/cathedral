import { useMemo, useRef, useState } from 'react'
import { archPoints, opening, planTracery } from '../build/shapes'
import { boardsAt, boardsOut, edgeOf, profile } from './build'
import { hasNet, netAt } from '../build/bellstage'
import type { BelfryDesign, BellShape as Kind, Tower } from './design'
import { layout, type FrameLayout, type Seat } from './layout'
import { SHAPES, type Cast } from './ring'
import { stageAt, type Stage } from './stage'

type Rib = BelfryDesign['rib']
const n = (v: number) => v.toFixed(3)
/** The outside of a bell of width 1, with its lip at 0 and its crown above. */
const outlineOf = (shape: Kind = 'gothic', tall = 1) => { const p = profile('heavy', shape, tall).outer, r = p.map(([x, y]) => `${n(x)},${n(-y)}`), l = [...p].reverse().map(([x, y]) => `${n(-x)},${n(-y)}`); return `M${r.join('L')}L${l.join('L')}Z` }
const outline = outlineOf()
/** The bell cut down the middle, to show how thick it is cast. */
export const cut = (rib: Rib, shape: Kind = 'gothic') => { const { outer, inner } = profile(rib, shape), half = (s: number) => [...outer, ...inner].map(([x, y]) => `${n(s * x)},${n(-y)}`).join('L'); return `M${half(1)}ZM${half(-1)}Z` }

/** A bell with its yoke, drawn from the middle of its axle. */
export function BellShape({ seat, ghost }: { seat: Pick<Seat, 'bell' | 'hang' | 'how'>; ghost?: boolean }) {
  const D = seat.bell.diameter, lip = seat.hang.drop, crown = lip - seat.bell.body, high = seat.how === 'balanced' ? 0.76 * D : Math.max(0.2, 0.2 * D)
  return <g className={ghost ? 'ghost' : undefined}>
    {!ghost && <path className="clapper" d={`M0 ${n(lip - 0.6 * D)}V${n(lip - 0.02 * D)}`} style={{ strokeWidth: 0.07 * D }} />}
    <path className="bronze" transform={`translate(0 ${n(lip)}) scale(${n(D)})`} d={outlineOf(seat.bell.shape, seat.bell.body / D / SHAPES[seat.bell.shape].body)} />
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
  if (ghost) return <g className="ghost">{f.tiers.map((q, i) => <rect key={i} x={X(c) - h} width={2 * h} y={sy(q.head)} height={q.head - q.foot} />)}{f.seats.map((s, i) => <g key={i} transform={`translate(${n(X(s[way]))} ${n(sy(s.y))})`}><BellShape seat={s} ghost /></g>)}</g>
  return <g>
    {f.trusses.map((q, i) => { const tier = f.tiers[q.tier], y0 = tier.foot + t, y1 = tier.axle
      return q.way !== way ? <g key={i} className="far">{box(q.at, y0, y1)}</g> : <g key={i} className="far">{[q.from + t / 2, q.to - t / 2].map((e, k) => <g key={k}><path className="brace" style={{ strokeWidth: t * 0.85 }} d={`M${at(e, y0)}L${at(q.mid, y1 - t * 0.7)}`} />{d.bracing === 'crosses' && <path className="brace" style={{ strokeWidth: t * 0.85 }} d={`M${at(q.mid, y0)}L${at(e, y1 - t * 0.7)}`} />}</g>)}{box(q.mid, y0, y1)}</g> })}
    {back.map((s, i) => { const turns = s.way === way && s.hang.angle > 0, r = s.hang.drop, lean = Math.min(s.hang.angle, 3.05), a = [Math.sin(lean) * r, Math.cos(lean) * r]
      return <g key={i} transform={`translate(${n(X(s[way]))} ${n(sy(s.y))})`}>
        {turns && <path className="arc" d={`M${n(-a[0])} ${n(a[1])}A${n(r)} ${n(r)} 0 ${lean > Math.PI / 2 ? 1 : 0} 0 ${n(a[0])} ${n(a[1])}`} />}
        <g className={turns ? 'swings' : undefined} style={turns ? { '--lean': `${(s.hang.angle * 180) / Math.PI}deg`, animationDuration: `${s.hang.stroke}s` } as React.CSSProperties : undefined}><BellShape seat={s} /></g>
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
    {list.map(t => { const x = left.get(t.id)!, a = (design.slope * Math.PI) / 180, deep = design.board, out = boardsOut(design, t)
      return <g key={t.id}>
        {[-1, 1].map(k => <g key={k}>
          <rect className="stone" x={x + (k < 0 ? -wide(t) / 2 : t.inside / 2)} width={t.wall} y={sy(t.floor + t.height)} height={t.height} />
          {t.openings.map((o, i) => <g key={i}><rect className="void" x={x + (k < 0 ? -wide(t) / 2 : t.inside / 2)} width={t.wall} y={sy(o.spring + o.rise)} height={o.spring + o.rise - o.sill} />
            {boardsAt(design, o).map(y => <path key={y} className={`board ${design.covering}`} d={`M${n(x + k * out)} ${n(sy(y))}l${n(-k * deep * Math.cos(a))} ${n(-deep * Math.sin(a))}`} />)}</g>)}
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
  const a = (design.slope * Math.PI) / 180, deep = design.board, W = 3.2, H = 1.5, wall = (W - tower.wall) / 2 - 0.35, x1 = wall + boardsOut(design, tower) - tower.inside / 2, x0 = x1 - deep * Math.cos(a), rise = deep * Math.sin(a)
  const boards: number[] = []; if (design.gap >= 0.02) for (let y = H + 0.1 + rise; y > -rise - design.gap; y -= design.gap) boards.push(y)
  // Each streak falls 1 in 3 and stops at the first board it meets.
  const rain = Array.from({ length: 9 }, (_, i) => { const y = -0.75 + i * 0.27; let end = -0.05; for (const b of boards) { const m = rise / (x1 - x0), k = (b - m * x1 - (y + W / 3)) / (-1 / 3 - m), hit = Number.isFinite(k) && k <= x1 && k >= x0 ? k : null; if (hit !== null) end = Math.max(end, hit) } return { y, end } })
  const wet = rain.filter(r => r.end < x0 && r.y + (W - x0) / 3 < H && r.y + (W - x0) / 3 > 0).length
  return <svg className="section louvre" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={wet ? 'Driven rain passes between the boards' : 'The boards stop driven rain'}>
    <rect className="void" x={wall} width={tower.wall} height={H} />
    {boardsOut(design, tower) + design.recess < tower.inside / 2 + tower.wall - 0.01 && <rect className="stone" x={wall + tower.wall - netAt(tower.wall) - 0.13} width={0.26} height={H} />}
    {rain.map((r, i) => <path key={i} className={r.end < x0 ? 'rain wet' : 'rain'} d={`M${W} ${n(r.y)}L${n(r.end)} ${n(r.y + (W - r.end) / 3)}`} />)}
    {boards.map(y => <path key={y} className={`board ${design.covering}`} style={{ strokeWidth: design.boardThick }} d={`M${n(x1)} ${n(y)}L${n(x0)} ${n(y - rise)}`} />)}
    <text x={0.1} y={0.2} className="start">Inside</text><text x={W - 0.1} y={H - 0.1} className="end">Outside, driven rain</text>
  </svg>
}

const Tiny = ({ children, box = '0 0 60 40' }: { children: React.ReactNode; box?: string }) => <svg className="glyph" viewBox={box} aria-hidden>{children}</svg>
const Bell = ({ x, y, d, turn = 0, className }: { x: number; y: number; d: number; turn?: number; className?: string }) => <g transform={`translate(${x} ${y}) rotate(${turn})`}><g className={className}><path className="bronze" transform={`translate(0 ${d * 1.02}) scale(${d})`} d={outline} /><rect className="yoke" x={-d * 0.12} width={d * 0.24} y={-d * 0.12} height={d * 0.32} /></g></g>
/** Small pictures drawn by hand: the lines, whether they are stone or wood, and what is gold in them. */
const ART: Record<string, [string, string?, string?]> = {
  'top:stone': ['M20 39V33H40V39M21 33L30 3L39 33M27 33L30 3L33 33'], 'top:openwork': ['M20 39V33H40V39M21 33L30 3L39 33M27.5 29a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M28 22.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M28.600 17a1.400 1.400 0 1 0 2.800 0a1.400 1.400 0 1 0-2.800 0M29 12.500a1 1 0 1 0 2 0a1 1 0 1 0-2 0'],
  'top:lead': ['M20 39V33H40V39M21 33L30 3L39 33Z', 'lead'], 'top:pyramid': ['M16 39V26H44V39M15 26L30 9L45 26Z', 'lead'], 'top:saddle': ['M16 39V25L30 7L44 25V39M27 30V25A3 4 0 0 1 33 25V30Z'], 'top:flat': ['M16 39V14H44V39M16 18H44M20 18V14M24 18V14M28 18V14M32 18V14M36 18V14M40 18V14'],
  'arris:crockets': ['M30 2L16 38M30 2L44 38M27 9l-4-1M24 17l-5-1M21 25l-5-1M18 33l-5-1M33 9l4-1M36 17l5-1M39 25l5-1M42 33l5-1'], 'arris:roll': ['M30 2L16 38M30 2L44 38M30 8L20 38M30 8L40 38'], 'arris:plain': ['M30 2L16 38M30 2L44 38'],
  'finial:cross': ['', '', 'M30 4V36M21 14H39'], 'finial:cock': ['', '', 'M30 38V24M22 12Q20 24 30 24Q39 23 39 12L42 11L38 7Q35 16 30 16Q26 16 24 6Q19 6 22 12'], 'finial:both': ['', '', 'M30 38V15M22 25H38M25 8Q24 15 30 15Q36 14 36 7L38 6L35 4Q33 10 30 10Q27 10 26 3Q22 4 25 8'], 'finial:none': ['M14 30L30 10L46 30'],
  'corners:pinnacles': ['M14 39V24H46V39M14 24L17 6L20 24M40 24L43 6L46 24'], 'corners:turrets': ['M14 39V28H46V39M14 28V14M17 28V14M20 28V14M14 14L17 3L20 14ZM40 28V14M43 28V14M46 28V14M40 14L43 3L46 14Z'], 'corners:none': ['M14 39V20H46V39'],
  'parapet:pierced': ['M6 10H54M6 34H54M11 30V20Q14 14 17 20V30ZM23 30V20Q26 14 29 20V30ZM35 30V20Q38 14 41 20V30Z'], 'parapet:quatrefoils': ['M6 8H54M6 34H54M17 21m-4-4a4 4 0 1 1 8 0a4 4 0 1 1 0 8a4 4 0 1 1-8 0a4 4 0 1 1 0-8M41 21m-4-4a4 4 0 1 1 8 0a4 4 0 1 1 0 8a4 4 0 1 1-8 0a4 4 0 1 1 0-8'], 'parapet:battlements': ['M6 34V12H16V21H25V12H35V21H44V12H54V34Z'], 'parapet:plain': ['M6 12H54V34H6Z'], 'parapet:none': ['M6 30H54V34H6Z'],
  'gargoyles:yes': ['M6 4V36M6 16L34 13Q42 10 46 15Q48 19 42 20L34 20L6 24M22 15L18 6L30 14M44 20L40 24'], 'gargoyles:no': ['M6 4V36M6 14H12V20H6'],
  'hood:label': ['M20 38V22Q21 11 30 6Q39 11 40 22V38M14 24V21Q16 8 30 1Q44 8 46 21V24'], 'hood:gable': ['M20 38V26Q21 18 30 14Q39 18 40 26V38M12 30L30 2L48 30'], 'hood:ogee': ['M20 38V26Q21 18 30 14Q39 18 40 26V38M15 28Q16 17 25 13Q29 10 30 1Q31 10 35 13Q44 17 45 28'], 'hood:none': ['M20 38V22Q21 11 30 6Q39 11 40 22V38'],
  'cusps:yes': ['M18 38V24L23 22Q19 15 26 14L30 4L34 14Q41 15 37 22L42 24V38'], 'cusps:no': ['M18 38V22Q19 10 30 4Q41 10 42 22V38'], 'shafts:yes': ['M20 36V16M26 36V16M17 16H29M18 13H28M17 36H29M17 39H29M20 13Q22 5 40 2M26 13Q30 9 42 7'], 'shafts:no': ['M20 39V14Q22 5 40 2M26 39V14Q30 9 42 7'],
  'loops:six': ['M14 38Q16 26 30 26Q44 26 46 38', 'brown', 'M20 27Q16 12 25 9Q30 14 26 26M34 26Q30 14 35 9Q44 12 40 27M30 26V10'], 'loops:four': ['M14 38Q16 26 30 26Q44 26 46 38', 'brown', 'M22 27Q18 12 27 9Q31 14 27 26M33 26Q29 14 33 9Q42 12 38 27'], 'loops:none': ['M14 38Q16 26 30 26Q44 26 46 38M22 26V21H38V26M26 21V9M34 21V9', 'brown'],
  'badge:cross': ['', '', 'M30 5V35M20 14H40'], 'badge:lily': ['', '', 'M30 4Q23 14 30 27Q37 14 30 4M29 27Q20 27 18 18Q17 11 23 12M31 27Q40 27 42 18Q43 11 37 12M22 28H38M30 28V37'], 'badge:star': ['', '', 'M30 4V36M16 12L44 28M44 12L16 28'], 'badge:none': ['M16 20H44'],
  'joints:pegged': ['M6 30H54V38H6ZM14 30L34 4H42L24 30M20 34h.1M26 34h.1', 'wood'], 'joints:strapped': ['M6 30H54V38H6ZM14 30L34 4H42L24 30', 'wood', 'M17 36L28 18M22 36L32 18'],
}
const arrow = (x: number, y: number, dx: number, dy: number) => { const l = Math.hypot(dx, dy), u = dx / l, v = dy / l, h = (s: number) => `M${x + s * dx} ${y + s * dy}l${n(s * (-u * 4 - v * 3))} ${n(s * (-v * 4 + u * 3))}M${x + s * dx} ${y + s * dy}l${n(s * (-u * 4 + v * 3))} ${n(s * (-v * 4 - u * 3))}`; return `M${x - dx} ${y - dy}L${x + dx} ${y + dy}${h(1)}${h(-1)}` }

/** A small picture of one choice. */
export function Glyph({ of, value, steps }: { of: string; value: string; steps?: number[] }) {
  const id = `${of}:${value}`
  if (of === 'place') return <Tiny>{[10, 34].map((x, i) => <g key={x}><path className="line" d={`M${x} 38V8L${x + 8} 2L${x + 16} 8V38Z`} />{(value === 'both' || (value === 'south') === (i === 1)) && <Bell x={x + 8} y={12} d={value === 'both' ? 9 : 12} />}</g>)}</Tiny>
  if (of === 'tuning') return <Tiny>{[8, 16, 24, 32].map(y => <path key={y} className="faint" d={`M4 ${y}H56`} />)}{(steps ?? []).slice(0, 4).map((s, i) => <circle key={i} className="note" cx={11 + i * 12.5} cy={34 - s * 2.35} r={3} />)}</Tiny>
  const art = ART[id]; if (art) return <Tiny><path className={`art ${art[1] ?? ''}`} d={art[0]} />{art[2] && <path className="art gold" d={art[2]} />}</Tiny>
  if (of === 'shape') return <Tiny><path className="bronze" transform={`translate(30 38) scale(${value === 'sugarloaf' ? 34 : 38})`} d={outlineOf(value as Kind)} /></Tiny>
  if (of === 'edge') return <Tiny>{[3, 20].map(y => <g key={y} transform={`translate(30 ${y}) scale(44)`}><path className="slat" d={`M-0.5 0H0.5V0.2L${edgeOf(value as BelfryDesign['edge'], 0.5).map(([x, v]) => `${n(x)} ${n(0.2 + v)}`).join('L')}Z`} />{value === 'pierced' && [-0.36, -0.12, 0.12, 0.36].map(x => <circle key={x} className="hole" cx={x} cy={0.12} r={0.045} />)}</g>)}</Tiny>
  if (of === 'rib') return <Tiny box="0.14 -0.33 0.52 0.35"><path className="bronze" fillRule="evenodd" d={cut(value as Rib)} /></Tiny>
  if (of === 'hanging') return <Tiny>{value === 'balanced' ? <><g transform="translate(30 20) rotate(-24)"><path className="bronze" transform="translate(0 13) scale(21)" d={outline} /><rect className="yoke" x={-5} width={10} y={-17} height={12} /><circle className="axle" r={1.6} /></g></> : <Bell x={30} y={value === 'full' ? 26 : 8} d={value === 'full' ? 20 : 24} turn={value === 'still' ? 0 : value === 'full' ? 165 : -40} />}{value === 'still' && <path className="iron" d="M50 14L43.5 27M41 24l5 5" />}{value === 'swing' && <path className="arc" d="M14 27A25 25 0 0 0 46 27" />}{value === 'full' && <path className="arc" d="M33 7A19 19 0 1 1 27 7" />}</Tiny>
  if (of === 'axis') return <Tiny><rect className="line" x={13} y={3} width={34} height={34} />{value === 'crossed' ? <path className="arrow" d={arrow(30, 13, 12, 0) + arrow(30, 28, 0, 7)} /> : <path className="arrow" d={value === 'east-west' ? arrow(30, 14, 12, 0) + arrow(30, 26, 12, 0) : arrow(24, 20, 0, 12) + arrow(36, 20, 0, 12)} />}</Tiny>
  if (of === 'frame') return <Tiny><path className="stone" d="M4 2h8v36H4ZM48 2h8v36H48Z" /><path className="wood" d={value === 'free' ? 'M17 37V10H43V37M17 37L30 11L43 37M12 38H48' : 'M8 12H52M8 34H52M20 34V12M40 34V12M20 34L30 13L40 34'} /></Tiny>
  if (of === 'bracing') return <Tiny><path className="wood" d={`M8 36H52M8 6H52M30 36V6M10 36L29 8M50 36L31 8${value === 'crosses' ? 'M30 36L10 8M30 36L50 8' : ''}`} /></Tiny>
  return <Tiny>{[4, 14, 24, 34].map(y => <path key={id + y} className={`board ${value}`} style={{ strokeWidth: 3 }} d={`M22 ${y - 5}L40 ${y + 7}`} />)}<path className="faint" d="M18 0V40M44 0V40" /></Tiny>
}

type Pt = [number, number]
const line = (p: readonly (readonly [number, number])[], close = true) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${close ? 'Z' : ''}`

/** One tower as the square before the church sees it, with its middle at 0 and heights turned to run down the page. */
function Front({ t, s, ghost }: { t: Tower; s: Stage; ghost?: boolean }) {
  const half = t.inside / 2 + t.wall, c = t.crown, up = (y: number) => -y, b = s.buttress > 0.02 ? 0.9 * s.buttress : 0, A = c.wide / 2, E = A * Math.tan(Math.PI / 8), y0 = t.top + c.drum, peak = y0 + c.spire, pts = (p: Pt[], close = true) => line(p.map(([x, y]) => [x, up(y)] as Pt), close)
  const body = pts([[-half - b, t.floor - 4], [-half - b, t.top - 1], [-half, t.top], [half, t.top], [half + b, t.top - 1], [half + b, t.floor - 4]]), high = s.parapet === 'none' ? 0.15 : s.parapetHigh
  const roof = c.kind === 'flat' ? '' : c.kind === 'saddle' ? pts([[-A, t.top], [0, peak + 0.5], [A, t.top]]) : pts([[-A, t.top], [-A, y0], [0, peak], [A, y0], [A, t.top]])
  if (ghost) return <g className="ghost"><path d={body} />{roof && <path d={roof} />}</g>
  const corner = s.corners === 'none' ? 0 : s.corners === 'turrets' ? 2 : 1, tall = (corner === 2 ? 11 : Math.max(5, (c.drum + c.spire) * 0.26)) * s.cornerTall, sky = c.kind === 'openwork'
  const spots: Pt[] = []; if (sky) for (let y = y0 + 0.5, w = E; y < peak - 1; ) { w = E * (1 - (y - y0) / c.spire); const r = Math.max(0.12, w * 0.72); spots.push([y + r, r]); y += 2.25 * r }
  return <g>
    <path className="ashlar" d={body} />
    {b > 0 && [-1, 1].map(k => <path key={k} className="edge" d={pts([[k * (half - 1.3), t.floor - 4], [k * (half - 1.3), t.top - 0.6]], false)} />)}
    {t.openings.map((o, i) => o.at.map(x => { const a = o.width / 2, net = hasNet(s) ? planTracery(a, o.sill, o.spring, o.rise / a, s.lights, s.foils, s.bars) : null, arch = (k: number) => [[-a - k, o.sill], ...archPoints(a + k, o.rise + k, o.spring, 8), [a + k, o.sill]] as Pt[], top = o.spring + o.rise + s.rolls * 0.14, W = Math.min(a + s.rolls * 0.14 + 0.16, o.at.length > 1 ? (o.at[1] - o.at[0]) / 2 : 99)
      return <g key={`${i} ${x}`} transform={`translate(${n(x)} 0)`}>
        <path className={net ? 'ashlar' : 'void'} d={pts(arch(0))} />{net?.holes.map((h, j) => <path key={j} className="void" d={pts(h as Pt[])} />)}
        {Array.from({ length: Math.round(s.rolls) }, (_, j) => <path key={j} className="edge" d={pts(arch(j * 0.14), false)} />)}
        {s.hood === 'gable' && <path className="edge bold" d={pts([[-W, o.spring + o.rise * 0.1], [0, Math.max(top + 0.3, top + W * 1.1 * s.hoodTall)], [W, o.spring + o.rise * 0.1]], false)} />}
        {s.hood === 'label' && <path className="edge bold" d={pts(archPoints(a + s.rolls * 0.14 + 0.08, o.rise + s.rolls * 0.14 + 0.08, o.spring, 8) as Pt[], false)} />}
        {s.hood === 'ogee' && <path className="edge bold" d={`M${n(-W)} ${n(up(o.spring))}Q${n(-W)} ${n(up(o.spring + o.rise * 0.8))} ${n(-W * 0.35)} ${n(up(top))}Q0 ${n(up(top + 0.2))} 0 ${n(up(top + W * s.hoodTall))}Q0 ${n(up(top + 0.2))} ${n(W * 0.35)} ${n(up(top))}Q${n(W)} ${n(up(o.spring + o.rise * 0.8))} ${n(W)} ${n(up(o.spring))}`} />}
      </g> }))}
    {roof && (c.kind === 'saddle' ? <path className="ashlar" d={roof} /> : <>
      {c.drum > 0.2 && <><path className="ashlar" d={pts([[-A, t.top], [-A, y0], [A, y0], [A, t.top]])} />{c.drum >= 3 && <path className={sky ? 'sky' : 'void'} d={pts(opening(E * 0.62, t.top + c.drum * 0.16, y0 - c.drum * 0.12 - E * 1.1, E * 1.1, 6) as Pt[])} />}</>}
      <path className={c.kind === 'lead' || c.kind === 'pyramid' ? 'leaden' : 'ashlar'} d={pts([[-A, y0], [0, peak], [A, y0]])} />
      {c.kind !== 'pyramid' && <path className="edge" d={pts([[-E, y0], [0, peak], [E, y0]], false)} />}{spots.map(([y, r]) => <circle key={y} className="sky" cy={up(y)} r={r} />)}
      {s.arris === 'crockets' && c.kind !== 'pyramid' && <path className="crockets" d={pts([[-A - 0.12, y0], [-0.12, peak]], false) + pts([[A + 0.12, y0], [0.12, peak]], false)} />}
      {!sky && Array.from({ length: s.lucarnes }, (_, r) => { const q = r ? (r + 0.15) / (s.lucarnes + 0.6) : 0.01, y = y0 + c.spire * q, w = A * (1 - q) * 0.24, h = Math.min(Math.max(1.2, w * 4), c.spire * 0.2); return r % 2 && c.kind !== 'pyramid' ? null : <path key={r} className="ashlar" d={pts([[-w, y], [-w, y + h * 0.55], [0, y + h], [w, y + h * 0.55], [w, y]])} /> })}
    </>)}
    <path className={`rail ${s.parapet}`} d={pts([[-half, t.top], [-half, t.top + high], [half, t.top + high], [half, t.top]])} />
    {corner > 0 && [-1, 1].map(k => <g key={k} transform={`translate(${n(k * half * 0.88)} 0)`}>{corner === 2 ? <><path className="edge bold" d={[-0.6, 0, 0.6].map(x => pts([[x, t.top], [x, t.top + tall * 0.7]], false)).join('')} /><path className="ashlar" d={pts([[-0.7, t.top + tall * 0.7], [0, t.top + tall * 1.1], [0.7, t.top + tall * 0.7]])} /></> : <path className="ashlar" d={pts([[-0.5, t.top], [-0.5, t.top + tall * 0.4], [0, t.top + tall], [0.5, t.top + tall * 0.4], [0.5, t.top]])} />}</g>)}
    {s.gargoyles === 'yes' && [-1, 1].map(k => <path key={k} className="edge bold" d={pts([[k * half, t.top - 0.3], [k * (half + 1.3), t.top - 0.1]], false)} />)}
    {s.finial !== 'none' && (() => { const y = roof ? peak : t.top; return <path className="gilt" d={pts([[0, y], [0, y + 3]], false) + (s.finial !== 'cock' ? pts([[-0.8, y + 2], [0.8, y + 2]], false) : '') + (s.finial !== 'cross' ? pts([[-0.7, y + 3.9], [-0.5, y + 3.1], [0.4, y + 3.1], [0.7, y + 4]], false) : '')} /> })()}
  </g>
}

/** Both towers from the west, north on the left, with the present ones in outline while others are tried. */
export function Elevation({ design, now, towers, were, label }: { design: BelfryDesign; now?: BelfryDesign; towers: Tower[]; were?: Tower[]; label: string }) {
  const list = [...towers].sort((a, b) => a.x - b.x), all = [...towers, ...(were ?? [])], top = Math.max(...all.map(t => Math.max(t.top + 8, t.top + t.spire + 5))), low = Math.min(...all.map(t => t.floor)) - 4, half = towers[0].inside / 2 + towers[0].wall, far = half * 2 + 7, W = far * list.length
  const place = (t: Tower) => list.findIndex(x => x.id === t.id) * far + far / 2, d = (x: BelfryDesign, t: Tower) => stageAt(x, t.id)
  return <svg className="section" viewBox={`0 ${n(-top)} ${n(W)} ${n(top - low)}`} role="img" aria-label={label}>
    {list.map(t => <g key={t.id} transform={`translate(${n(place(t))} 0)`}><Front t={t} s={d(design, t)} /></g>)}
    {now && were?.map(t => <g key={t.id} transform={`translate(${n(place(t))} 0)`}><Front t={t} s={d(now, t)} ghost /></g>)}
  </svg>
}

/** The bells of one tower from above, east at the top. Each may be dragged to another place. */
export function FramePlan({ design, towers, chosen, onPick, onMove }: { design: BelfryDesign; towers: Tower[]; chosen: number; onPick: (i: number) => void; onMove: (i: number, x: number, z: number) => void }) {
  const frames = useMemo(() => layout(design, towers), [design, towers]), f = frames.find(f => f.seats.some(s => s.bell.index === chosen)) ?? frames[0], svg = useRef<SVGSVGElement>(null), [drag, setDrag] = useState<{ i: number; dx: number; dz: number; x: number; z: number } | null>(null)
  if (!f) return null
  const t = f.tower, h = t.inside / 2, w = h + Math.min(t.wall, 1.2), mine = f.seats.find(s => s.bell.index === chosen), tier = mine?.tier ?? 0
  const at = (e: React.PointerEvent): Pt => { const m = svg.current!.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [p.x, p.y] }
  const keep = (v: number) => Math.round(Math.min(h, Math.max(-h, v)) * 20) / 20
  return <svg ref={svg} className="section plan" viewBox={`${n(-w - 0.6)} ${n(-w - 1.1)} ${n(2 * w + 1.2)} ${n(2 * w + 1.2)}`} role="img" aria-label={`The bells of the ${t.name.toLowerCase()} from above`}>
    <path className="stone" fillRule="evenodd" d={`M${-w} ${-w}H${w}V${w}H${-w}ZM${-h} ${-h}H${h}V${h}H${-h}Z`} />
    <rect className="timber" x={-f.side / 2 + design.timber / 2} y={-f.side / 2 + design.timber / 2} width={f.side - design.timber} height={f.side - design.timber} style={{ strokeWidth: design.timber }} />
    {[...f.seats].sort((a, b) => Number(a.tier === tier) - Number(b.tier === tier) || Number(a.bell.index === chosen) - Number(b.bell.index === chosen)).map(s => { const i = s.bell.index, held = drag?.i === i, x = held ? drag.x : s.x - t.x, z = held ? drag.z : s.z - t.z, D = s.bell.diameter
      return <g key={i} className={`bell${i === chosen ? ' chosen' : ''}${s.tier === tier ? '' : ' away'}`} transform={`translate(${n(x)} ${n(z)})`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); onPick(i); setDrag({ i, dx: x - p[0], dz: z - p[1], x, z }) }}
        onPointerMove={e => { if (held) { const p = at(e); setDrag({ ...drag, x: keep(p[0] + drag.dx), z: keep(p[1] + drag.dz) }) } }}
        onPointerUp={() => { if (held) { if (Math.hypot(drag.x - (s.x - t.x), drag.z - (s.z - t.z)) > 0.03) onMove(i, drag.x, drag.z); setDrag(null) } }} onPointerCancel={() => setDrag(null)}>
        <rect className="reach" x={-s.room[0] / 2} y={-s.room[1] / 2} width={s.room[0]} height={s.room[1]} /><circle className="bronze" r={D / 2} /><path className="yokes" style={{ strokeWidth: D * 0.16 }} d={s.way === 'x' ? `M0 ${n(-D / 2 - 0.1)}V${n(D / 2 + 0.1)}` : `M${n(-D / 2 - 0.1)} 0H${n(D / 2 + 0.1)}`} />
        <text y={D * 0.12 + 0.02} style={{ fontSize: `${Math.max(0.3, D * 0.34)}px` }}>{i + 1}</text>
      </g> })}
    <text className="way" x={0} y={-w - 0.2}>East</text>
  </svg>
}

/** One bell cut in half: the outside on the left, with its words and its sign, and the thickness of the metal on the right. */
export function BellPortrait({ bell, text, badge, rules }: { bell: Cast; text: string; badge: BelfryDesign['badge']; rules: number }) {
  const tall = bell.body / bell.diameter / SHAPES[bell.shape].body, H = bell.body / bell.diameter, p = profile(bell.rib, bell.shape, tall), at = (y: number) => { const i = p.outer.findIndex(q => q[1] >= y); if (i < 1) return 0.5; const [a, b] = [p.outer[i - 1], p.outer[i]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / Math.max(1e-6, b[1] - a[1]) }
  const words = text ? `+ ${text}` : '', size = Math.min(0.085 * H, 0.055 + 0.3 / Math.max(6, words.length)), mid = 0.76 * H
  return <svg className="section portrait" viewBox={`-0.62 ${n(-H - 0.2)} 1.24 ${n(H + 0.25)}`} role="img" aria-label={`Bell ${bell.index + 1}`}>
    <clipPath id="bell-half"><rect x={-0.6} y={-2} width={0.6} height={3} /></clipPath>
    <path className="yoke" d={`M-0.5 ${n(-H - 0.17)}H0.5V${n(-H - 0.07)}H-0.5Z`} /><path className="crown" d={`M-0.09 ${n(-H)}L-0.05 ${n(-H - 0.08)}M0.09 ${n(-H)}L0.05 ${n(-H - 0.08)}M0 ${n(-H)}V${n(-H - 0.08)}`} />
    <path className="bronze" fillRule="evenodd" d={cutOf(p)} />
    <g clipPath="url(#bell-half)"><path className="bronze" d={outlineOf(bell.shape, tall)} />
      {[0.84, 0.68, 0.12, 0.2, 0.5].slice(0, rules).map(h => <path key={h} className="rule" d={`M${n(-at(h * H))} ${n(-h * H)}H0M${n(-at(h * H - 0.022))} ${n(-h * H + 0.022)}H0`} />)}
      <text className="cast" x={-at(mid) + 0.03} y={-mid + size * 0.36} style={{ fontSize: `${n(size)}px` }}>{words}</text>
      {badge !== 'none' && <path className="rule sign" transform={`translate(-0.33 ${n(-0.31 * H - 0.18)}) scale(0.0045)`} d={ART[`badge:${badge}`][2]} />}
    </g>
    <path className="faint" d={`M0 ${n(-H - 0.04)}V0.03`} />
  </svg>
}
const cutOf = ({ outer, inner }: ReturnType<typeof profile>) => { const half = (s: number) => [...outer, ...inner].map(([x, y]) => `${n(s * x)},${n(-y)}`).join('L'); return `M${half(1)}ZM${half(-1)}Z` }
