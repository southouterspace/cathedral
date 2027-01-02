import { useMemo } from 'react'
import { piers, type Plan } from '../model/plan'
import type { BayDesign } from '../model/params'
import { storeys, type Cut, type Level } from './design'
import { CutLines, LevelLines, type Map2 } from './Lines'

const W = 150, H = 212, EDGE = 24
/** The church in small, seen from above, with the cuts on it. East is at the top, as on the plan. */
export function KeyPlan({ design, l, ...rest }: { design: BayDesign; l: Plan; cuts: Cut[]; now?: string; onCut: (c: Cut) => void; onDone: () => void; onPick: (id: string) => void }) {
  const g = l.g, far = l.west + l.front, side = l.south + l.front, k = Math.min((W - 2 * EDGE) / (2 * side), (H - 2 * EDGE) / (far + l.far)), cx = W / 2, cy = H / 2 - ((far - l.far) / 2) * k
  const map: Map2 = { k, to: (x, z) => [cx + x * k, cy + z * k], back: (x, y) => [(x - cx) / k, (y - cy) / k] }
  const body = useMemo(() => {
    const out: string[] = [], p = (x: number, z: number) => `${(cx + x * k).toFixed(1)} ${(cy + z * k).toFixed(1)}`, c = l.corner, r = l.round - l.east
    out.push(`M${p(-g.outer, far)}L${p(-g.outer, c)}L${p(-side, c)}L${p(-side, -c)}L${p(-c, -c)}L${p(-c, -l.east)}`)
    for (let i = 0; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; out.push(`L${p(Math.cos(a) * r, -l.east - Math.sin(a) * r)}`) }
    out.push(`L${p(c, -l.east)}L${p(c, -c)}L${p(side, -c)}L${p(side, c)}L${p(g.outer, c)}L${p(g.outer, far)}Z`)
    return <><path d={out.join('')} fill="rgb(160 190 225 / .1)" stroke="#7f92a8" strokeWidth={1} />{piers(design, l).map(([x, z], i) => <circle key={i} cx={cx + x * k} cy={cy + z * k} r={1} fill="#7f92a8" />)}</>
  }, [design, l, g, k, cx, cy, far, side])
  return <svg className="key" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-label="Where the church is cut">{body}<CutLines l={l} map={map} small {...rest} /></svg>
}

/** The church in small, cut across, with the heights of the plans on it. What rises above the roof is pressed together. */
export function KeySection({ l, ...rest }: { l: Plan; levels: Level[]; now?: string; onLevel: (v: Level) => void; onDone: () => void; onPick: (id: string) => void }) {
  const g = l.g, tops = storeys(l), ridge = tops[4], top = tops[5], low = l.crypt ? -l.crypt.floor + 1 : 1, PRESS = 0.3, tall = ridge + (top + 4 - ridge) * PRESS + low, k = Math.min((H - 16) / tall, (W - 30) / (2 * (g.outer + g.bd))), foot = H - 6 - low * k, cx = W / 2 + 6
  const up = (y: number) => foot - (y <= ridge ? y : ridge + (y - ridge) * PRESS) * k, down = (p: number) => { const v = (foot - p) / k; return v <= ridge ? v : ridge + (v - ridge) / PRESS }
  const line = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + x * k).toFixed(1)} ${up(y).toFixed(1)}`).join(''), both = (pts: [number, number][]) => line(pts) + line(pts.map(([x, y]) => [-x, y]))
  const mid = (l.towerIn + l.towerOut) / 2
  return <svg className="key" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-label="The heights that the plans are cut at">
    <path d={both([[l.towerIn, ridge * 0.9], [l.towerIn, l.towerTop], [mid, top], [l.towerOut, l.towerTop], [l.towerOut, g.arcadeTop]])} fill="none" stroke="#4b5a6c" />
    <path d={`${line([[-g.a, 0], [-g.a, g.wallTop], [0, ridge], [g.a, g.wallTop], [g.a, 0], [-g.a, 0]])}${both([[g.a, g.triTop], [g.outer, g.arcadeTop], [g.outer, 0], [g.a, 0]])}${both([[g.outer, g.buttressTop], [g.outer + g.bd, g.buttressTop], [g.outer + g.bd, 0], [g.outer, 0]])}${both([[-g.a, g.spring], [-g.a * 0.6, g.spring + g.vaultRise * 0.68], [0, g.H]])}`} fill="rgb(160 190 225 / .07)" stroke="#7f92a8" />
    {l.crypt && <path d={line([[-l.crypt.half, 0], [-l.crypt.half, l.crypt.floor], [l.crypt.half, l.crypt.floor], [l.crypt.half, 0]])} fill="none" stroke="#7f92a8" />}
    <LevelLines l={l} up={up} down={down} x0={6} x1={W - 2} {...rest} />
  </svg>
}
