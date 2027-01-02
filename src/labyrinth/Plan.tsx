import { memo, useMemo } from 'react'
import type { Maze } from './design'
import { band, draw, ring, type Drawn, type P } from './shape'

/** Points as a path, a hundred to the metre. West, where one comes in, lies at the foot of the page. */
export const line = (p: readonly P[], shut = false) => `M${p.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}${shut ? 'Z' : ''}`
const bands = (paths: P[][], wide: number, ends = 0) => paths.flatMap(p => band(p, wide, ends)).map(q => line(q, true)).join('')
/** The labyrinth in its own stones, as it lies in the floor. */
export function Laid({ z, t }: { z: Maze; t: Drawn }) {
  const stones = useMemo(() => bands(t.heart, t.bold) + (z.lay === 'line' ? bands(t.walls, t.m.line, t.m.line / 2) : bands([t.trod, ...t.loops], t.m.path)) + t.cusps.map(q => line(q, true)).join(''), [z, t])
  return <g className="laid" data-stone={z.stone} data-ground={z.ground}><path className="bed" d={line(ring(z.outline, t.m.out + t.m.line / 2, 96), true)} /><path className="stones" d={stones} /></g>
}
/** A small picture of a labyrinth. */
export const Plan = memo(function Plan({ z, label }: { z: Maze; label?: string }) { const t = useMemo(() => draw(z, 1), [z]); return <svg className="maze" viewBox="-1.06 -1.06 2.12 2.12" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}><Laid z={z} t={t} /></svg> })
