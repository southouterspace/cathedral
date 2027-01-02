import type { Ref } from 'react'
import type { Plan } from '../model/plan'
import { PIED } from '../model/params'
import { met, metresAt, patches, ways } from './design'
import type { Cutting, Sheet } from '../view/viewer'
import { CutLines, LevelLines } from './Lines'
import type { Hands } from './use'

const pieds = (v: number) => `${Math.round(v / PIED)} pieds, ${v.toFixed(1)} m`
/** What a draughtsman writes on the sheet: heights, lengths, the scale, north, and where the other drawings are cut. All in plain SVG, so that it can be laid on a saved picture too. */
export function Marks({ sheet: s, cutting: c, l, title, north, room, white, hands, svg }: { sheet: Sheet; cutting: Cutting; l: Plan; title: string[]; /** Degrees from north to the altar, clockwise. */ north: number; /** The part of the window that no panel covers. */ room: { x0: number; x1: number; y0: number; y1: number }; white?: boolean; hands: Hands; svg: Ref<SVGSVGElement> }) {
  const ink = white ? '#33373d' : '#b4c3d3', paper = white ? '#f9f8f5' : '#0b1119', halo = { stroke: paper, strokeWidth: 3.5, paintOrder: 'stroke', strokeLinejoin: 'round' } as const
  const step = [1, 2, 5, 10, 20, 50, 100].find(v => v * s.k > 70) ?? 200, g = l.g, bar = { x: room.x0 + 16, y: room.y1 - 20 }
  return <svg ref={svg} className="marks" width="100%" height="100%" fontFamily="ui-sans-serif, -apple-system, 'Segoe UI', system-ui, sans-serif" fontSize={11} fill={ink}>
    {c.view === 'plan' ? <PlanMarks /> : <Heights />}
    <g {...{ stroke: ink }} fill="none"><path d={`M${bar.x} ${bar.y - 4}v4h${step * s.k}v-4M${bar.x + (step * s.k) / 2} ${bar.y - 3}v3`} /></g>
    <text {...halo} x={bar.x + step * s.k + 7} y={bar.y + 1}>{step} m</text>
    <text {...halo} x={bar.x} y={bar.y - (title[1] ? 27 : 12)} fontSize={12} fontWeight={600}>{title[0]}</text>{title[1] && <text {...halo} x={bar.x} y={bar.y - 12}>{title[1]}</text>}
  </svg>

  function Heights() {
    if (c.view === 'plan') return null
    const turn = c.view === 'section' ? c.cut.turn : c.turn, { right } = ways(turn), m = c.view === 'section' ? met(l, metresAt(c.cut.x, l), metresAt(c.cut.z, l), turn) : null
    const ends = patches(l).flatMap(p => [p.x0, p.x1].flatMap(x => [p.z0, p.z1].map(z => x * right[0] + z * right[1]))), from = m?.from ?? Math.min(...ends), to = m?.to ?? Math.max(...ends), x = Math.min(room.x1 - 152, Math.max(room.x0 + 60, s.x + (to + 2) * s.k)), up = (y: number) => s.y - y * s.k
    const all: [string, number][] = [['Floor', 0], ['Arcade', g.arcadeTop], ['Triforium', g.triTop], ['Vault', g.H], ['Ridge', g.wallTop + g.roofRise], ['Towers', l.towerTop], ...(l.spire > 1 ? [['Spires', l.towerTop + l.spire] as [string, number]] : []), ...(l.crypt && c.view === 'section' ? [['Crypt', l.crypt.floor] as [string, number]] : [])]
    const seen: number[] = [], list = all.filter(([, y]) => { const p = up(y); if (p < room.y0 || p > room.y1 - 34 || seen.some(q => Math.abs(q - p) < 13)) return false; seen.push(p); return true }), ys = list.map(([, y]) => up(y))
    return <>
      <line x1={Math.max(room.x0, s.x + (from - 12) * s.k)} x2={Math.min(room.x1, s.x + (to + 12) * s.k)} y1={s.y} y2={s.y} stroke={ink} strokeWidth={1.6} />
      {ys.length > 1 && <line x1={x} x2={x} y1={Math.min(...ys)} y2={Math.max(...ys)} stroke={ink} strokeWidth={0.8} />}
      {list.map(([name, y]) => <g key={name}><path d={`M${x - 4} ${up(y)}h10M${x - 3} ${up(y) + 3}l6 -6`} stroke={ink} strokeWidth={0.9} /><text {...halo} x={x + 9} y={up(y) + 3.5}>{name}<tspan opacity={0.75} dx={5}>{y ? pieds(y) : ''}</tspan></text></g>)}
      {c.view === 'section' && <LevelLines levels={hands.levels.filter(v => v.y < 6)} l={l} white={white} up={up} down={p => (s.y - p) / s.k} x0={room.x0 + 14} x1={room.x0 + 74} onLevel={hands.onLevel} onDone={hands.onDone} onPick={() => {}} />}
    </>
  }
  function PlanMarks() {
    const X = (x: number) => s.x + x * s.k, Y = (z: number) => s.y + z * s.k, side = l.south + l.front, far = l.west + l.front, right = X(side) + 54, top = Y(-l.far) - 16, nx = room.x0 + 34, ny = room.y1 - 96, a = ((-north) * Math.PI) / 180, tip = (r: number, t: number) => `${(nx + Math.sin(a + t) * r).toFixed(1)} ${(ny - Math.cos(a + t) * r).toFixed(1)}`
    return <>
      <g stroke={ink} strokeWidth={0.8} fill="none"><path d={`M${right} ${Y(-l.far)}V${Y(far)}M${right - 4} ${Y(-l.far)}h8M${right - 4} ${Y(far)}h8M${X(-side)} ${top}H${X(side)}M${X(-side)} ${top - 4}v8M${X(side)} ${top - 4}v8`} /></g>
      <text {...halo} textAnchor="middle" transform={`translate(${right + 13} ${Y(l.west * 0.72)}) rotate(-90)`}>{pieds(l.length)}</text>
      <text {...halo} textAnchor="start" x={X(-side) + 4} y={top - 5}>{pieds(2 * side)}</text>
      <g><path d={`M${tip(17, 0)}L${tip(9, 2.5)}L${tip(3, Math.PI)}Z`} fill={ink} /><path d={`M${tip(17, 0)}L${tip(9, -2.5)}L${tip(3, Math.PI)}Z`} fill="none" stroke={ink} strokeWidth={0.8} /><text {...halo} textAnchor="middle" x={nx + Math.sin(a) * 26} y={ny - Math.cos(a) * 26 + 4} fontWeight={600}>N</text></g>
      <CutLines cuts={hands.cuts} now={hands.now} l={l} white={white} map={{ k: s.k, to: (x, z) => [X(x), Y(z)], back: (px, py) => [(px - s.x) / s.k, (py - s.y) / s.k] }} onCut={hands.onCut} onDone={hands.onDone} onPick={hands.onPick} onOpen={hands.onOpen} />
    </>
  }
}
