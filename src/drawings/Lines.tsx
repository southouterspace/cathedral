import type { PointerEvent } from 'react'
import type { Plan } from '../model/plan'
import { angle, baysAt, heightAt, letter, met, metresAt, square, storeyAt, storeyName, ways, type Cut, type Level } from './design'

export type P2 = readonly [number, number]
/** From metres on the ground to the picture, and back. */
export interface Map2 { to: (x: number, z: number) => P2; back: (px: number, py: number) => P2; /** Pixels to the metre. */ k: number }
const CUT = { dark: '#ff9a7a', white: '#bf3f1b' }, REST = { dark: '#93a4b8', white: '#6b7480' }

/** Follows the hand from a press until it is let go. Escape puts things back. */
function pull(e: PointerEvent<SVGElement>, move: (p: P2, free: boolean) => void, done: (moved: boolean) => void, back: () => void) {
  if (e.button) return
  e.preventDefault(); e.stopPropagation()
  const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as SVGSVGElement), at = (q: { clientX: number; clientY: number }): P2 => { const m = svg.getScreenCTM()!.inverse(); return [q.clientX * m.a + m.e, q.clientY * m.d + m.f] }
  let moved = false; const x = e.clientX, y = e.clientY
  const go = (q: globalThis.PointerEvent) => { if (!moved && Math.hypot(q.clientX - x, q.clientY - y) < 3) return; moved = true; move(at(q), q.altKey) }
  const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); removeEventListener('keydown', key, true) }
  const up = () => { end(); done(moved) }, stop = () => { end(); back(); done(true) }, key = (q: KeyboardEvent) => { if (q.key === 'Escape') { q.preventDefault(); q.stopPropagation(); stop() } }
  addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', stop); addEventListener('keydown', key, true)
}

/** Settles a place on the middles and edges of the bays, when it is near enough to one. */
const settle = (v: number, l: Plan, near: number) => { const b = baysAt(v, l), s = Math.round(b * 2) / 2; return Math.abs(metresAt(s, l) - v) < near ? s : Math.round(b * 100) / 100 }
/** A cut carried sideways to where the hand is. */
export function carried(c: Cut, by: P2, l: Plan, near: number): Cut {
  const { look } = ways(c.turn), d = by[0] * look[0] + by[1] * look[1], x = metresAt(c.x, l) + look[0] * d, z = metresAt(c.z, l) + look[1] * d
  if (!square(c.turn)) return { ...c, x: baysAt(x, l), z: baysAt(z, l) }
  return Math.abs(look[0]) > 0.5 ? { ...c, x: settle(x, l, near) } : { ...c, z: settle(z, l, near) }
}
/** A cut turned about its point, so that the end in hand lies towards the pointer. */
export function turned(c: Cut, to: P2, end: 1 | -1, l: Plan, free: boolean): Cut {
  const raw = angle((Math.atan2((to[1] - metresAt(c.z, l)) * end, (to[0] - metresAt(c.x, l)) * end) * 180) / Math.PI), s = Math.round(raw / 15) * 15
  return { ...c, turn: angle(!free && Math.abs(s - raw) < 4 ? s : Math.round(raw * 2) / 2) }
}

/** The lines of the cuts on a plan: each is dragged to move it, and its letters to turn it. */
export function CutLines({ cuts, now, l, map, white, small, onCut, onDone, onPick, onOpen }: { cuts: Cut[]; now?: string; l: Plan; map: Map2; white?: boolean; small?: boolean; onCut: (c: Cut) => void; onDone: () => void; onPick: (id: string) => void; onOpen?: (id: string) => void }) {
  const ink = white ? 'white' : 'dark', r = small ? 8 : 11, over = (small ? 12 : 20) / map.k
  return <>{cuts.map((c, i) => ({ c, i })).sort((a, b) => Number(a.c.id === now) - Number(b.c.id === now)).map(({ c, i }) => {
    const x = metresAt(c.x, l), z = metresAt(c.z, l), { look, right } = ways(c.turn), m = met(l, x, z, c.turn), base = x * right[0] + z * right[1], on = c.id === now, colour = (on ? CUT : REST)[ink]
    const spot = (u: number): P2 => map.to(x + right[0] * (u - base), z + right[1] * (u - base)), from = spot((m?.from ?? base - 20) - over), to = spot((m?.to ?? base + 20) + over), name = letter(i)
    const move = (e: PointerEvent<SVGElement>) => { const svg = e.currentTarget.ownerSVGElement!, q = svg.getScreenCTM()!.inverse(), start = map.back(e.clientX * q.a + q.e, e.clientY * q.d + q.f); onPick(c.id); pull(e, (p, free) => { const g = map.back(...p); onCut(carried(c, [g[0] - start[0], g[1] - start[1]], l, free ? 0 : 7 / map.k)) }, onDone, () => onCut(c)) }
    const turn = (e: PointerEvent<SVGElement>, end: 1 | -1) => { onPick(c.id); pull(e, (p, free) => onCut(turned(c, map.back(...p), end, l, free)), onDone, () => onCut(c)) }
    return <g key={c.id} data-cut={name} opacity={on || !small ? 1 : 0.6}>
      <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={colour} strokeWidth={on ? 1.6 : 1} strokeDasharray="12 3 2 3" />
      <line data-live x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="transparent" strokeWidth={14} style={{ pointerEvents: 'stroke', cursor: 'move', touchAction: 'none' }} onPointerDown={move}><title>{`Move section ${name}`}</title></line>
      {([[from, -1], [to, 1]] as const).map(([p, end]) => <g key={end} style={{ pointerEvents: 'auto', cursor: 'grab', touchAction: 'none' }} onPointerDown={e => turn(e, end)} onDoubleClick={() => onOpen?.(c.id)}>
        <title>{`Turn section ${name}`}</title>
        <path d={`M${p[0] + look[0] * (r + 7)} ${p[1] + look[1] * (r + 7)}L${p[0] + right[0] * r} ${p[1] + right[1] * r}L${p[0] - right[0] * r} ${p[1] - right[1] * r}Z`} fill={colour} />
        <circle cx={p[0]} cy={p[1]} r={r} fill={white ? '#fff' : '#0b1119'} stroke={colour} strokeWidth={1.4} />
        <text x={p[0]} y={p[1]} dy=".35em" textAnchor="middle" fontSize={small ? 9.5 : 12} fontWeight={600} fill={colour} style={{ userSelect: 'none' }}>{name}</text>
      </g>)}
    </g>
  })}</>
}

/** The heights of the plans on a section: each is dragged up and down. `up` turns a height in metres into a place on the picture. */
export function LevelLines({ levels, now, l, up, down, x0, x1, white, onLevel, onDone, onPick }: { levels: Level[]; now?: string; l: Plan; up: (y: number) => number; down: (py: number) => number; x0: number; x1: number; white?: boolean; onLevel: (v: Level) => void; onDone: () => void; onPick: (id: string) => void }) {
  const ink = white ? 'white' : 'dark'
  return <>{levels.map(v => {
    const y = up(heightAt(v.y, l)), on = v.id === now, colour = (on ? CUT : REST)[ink], low = l.crypt ? l.crypt.floor + 0.3 : -3
    return <g key={v.id} data-level={storeyName(v)}>
      <line x1={x0} x2={x1} y1={y} y2={y} stroke={colour} strokeWidth={on ? 1.6 : 1} strokeDasharray="12 3 2 3" />
      <path d={`M${x0} ${y}l-4 7h8z`} fill={colour} />
      <text x={x0 + 7} y={y - 4} fontSize={10.5} fill={colour} stroke={white ? '#f9f8f5' : '#0b1119'} strokeWidth={3} paintOrder="stroke">{storeyName(v)}</text>
      <rect data-live x={x0 - 6} width={Math.max(0, x1 - x0 + 12)} y={y - 7} height={14} fill="transparent" style={{ pointerEvents: 'auto', cursor: 'ns-resize', touchAction: 'none' }} onPointerDown={e => { onPick(v.id); pull(e, p => onLevel({ ...v, y: Math.round(storeyAt(Math.max(low, down(p[1])), l) * 100) / 100 }), onDone, () => onLevel(v)) }}><title>{`Move the plan: ${storeyName(v)}`}</title></rect>
    </g>
  })}</>
}
