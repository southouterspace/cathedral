import { memo, useDeferredValue, useId, useMemo, type ReactNode, type SVGProps } from 'react'
import type { P2 } from '../build/mesh'
import type { Tracery } from './design'
import { coreOf, moulding, shade, standOf, wideOf } from './relief'
import { solve, type Solved } from './solve'

/** A line of points, with y turned down for the page. */
export const line = (p: readonly P2[], shut = false) => `M${p.map(([x, y]) => `${x.toFixed(4)} ${(-y).toFixed(4)}`).join('L')}${shut ? 'Z' : ''}`
/** The stone of a wheel against the light: each opening with its deep side in shadow, and the glass behind. */
export function Stone({ s, t, fine = 640 }: { s: Solved; t: Tracery; fine?: number }) {
  const clip = useId(), late = useDeferredValue(fine), carved = useMemo(() => {
    if (!t.relief || typeof document === 'undefined') return ''
    const c = document.createElement('canvas'); c.width = c.height = late; const g = c.getContext('2d'); if (!g) return ''
    g.putImageData(new ImageData(shade(t, s, late), late, late), 0, 0); return c.toDataURL()
  }, [s, t, late])
  const sunk = s.cells.filter(c => !c.holes.length).map(c => line(c.outline, true)).join(''), holes = s.cells.flatMap(c => c.holes).map(h => line(h, true)).join('')
  return <g className="stone"><circle r={1 + s.half} className="face" />{carved && <><clipPath id={clip}><circle r={1 + s.half} /></clipPath><image href={carved} x={-1.06} y={-1.06} width={2.12} height={2.12} clipPath={`url(#${clip})`} /></>}<path d={sunk} className="sunk" /><path d={holes} className="deep" /><path d={holes} className="glass" transform="translate(.005 .008)" /><path d={holes} className="edge" /></g>
}
export const Frame = ({ children, ...rest }: { children: ReactNode } & SVGProps<SVGSVGElement>) => <svg viewBox="-1.06 -1.06 2.12 2.12" {...rest}>{children}</svg>
/** A small picture of a wheel. */
export const Rose = memo(function Rose({ t }: { t: Tracery }) { const s = useMemo(() => solve(t, 0.7), [t]); return <Frame className="rose" aria-hidden><Stone s={s} t={t} fine={200} /></Frame> })

const shape = (p: P2[], x: number, cy: number, k: number) => `M${p.map(([h, w]) => `${(x + w * k).toFixed(1)} ${(cy - h * k).toFixed(1)}`).join('L')}Z`
/** A cut through the bars, side by side and to one scale: how far each stands before the glass, on both faces. */
export function Section({ t, half, bars }: { t: Tracery; /** Half the width of a full bar, in metres. */ half: number; bars: { name: string; rise: number; light?: boolean; on?: boolean }[] }) {
  const w = 290, step = w / bars.length, k = Math.min(150, (step * 0.8) / (2 * half)), core = coreOf(t.relief), high = standOf(1, 1) * k + 6, cy = high
  return <svg className="section" viewBox={`0 0 ${w} ${high * 2 + 18}`} role="img" aria-label={`A cut through the stone. ${bars.map(b => `${b.name} ${Math.round(200 * (t.relief ? standOf(t.relief, b.rise) : core))} centimetres thick`).join(', ')}`}>
    {bars.map((b, i) => { const x = step * (i + 0.5), full = half * (b.light ? 0.62 : 1), wide = wideOf(half, !!b.light), to = standOf(t.relief, b.rise), edge = full * k; return <g key={i} data-on={!!b.on}><line x1={x - step / 2} x2={x + step / 2} y1={cy} y2={cy} className="pane" /><path className="cut" d={[`M${x - edge} ${cy - core * k}h${edge * 2}v${core * 2 * k}h${-edge * 2}Z`, ...(t.relief ? ([1, -1] as const).map(f => shape(moulding(t.edge, wide, core, to, f), x, cy, k)) : [])].join('')} /><text x={x} y={high * 2 + 12}>{b.name}</text></g> })}
  </svg>
}
