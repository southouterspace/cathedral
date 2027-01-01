import { memo, useMemo, type ReactNode, type SVGProps } from 'react'
import type { P2 } from '../build/mesh'
import type { Tracery } from './design'
import { solve, type Solved } from './solve'

/** A line of points, with y turned down for the page. */
export const line = (p: readonly P2[], shut = false) => `M${p.map(([x, y]) => `${x.toFixed(4)} ${(-y).toFixed(4)}`).join('L')}${shut ? 'Z' : ''}`
/** The stone of a wheel against the light: each opening with its deep side in shadow, and the glass behind. */
export function Stone({ s }: { s: Solved }) {
  const sunk = s.cells.filter(c => !c.holes.length).map(c => line(c.outline, true)).join(''), holes = s.cells.flatMap(c => c.holes).map(h => line(h, true)).join('')
  return <g className="stone"><circle r={1 + s.half} className="face" /><path d={sunk} className="sunk" /><path d={holes} className="deep" /><path d={holes} className="glass" transform="translate(.005 .008)" /><path d={holes} className="edge" /></g>
}
export const Frame = ({ children, ...rest }: { children: ReactNode } & SVGProps<SVGSVGElement>) => <svg viewBox="-1.06 -1.06 2.12 2.12" {...rest}>{children}</svg>
/** A small picture of a wheel. */
export const Rose = memo(function Rose({ t }: { t: Tracery }) { const s = useMemo(() => solve(t, 0.7), [t]); return <Frame className="rose" aria-hidden><Stone s={s} /></Frame> })
