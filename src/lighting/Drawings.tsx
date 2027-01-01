import type { LightingDesign, Group } from './design'
import { webOf } from './design'
import { SCALE } from './light'
import { across, intensity, peak, tint } from './photometry'
import type { Plane } from './survey'

export const swatch = (k: number) => { const c = tint(k), top = Math.max(...c); return `rgb(${c.map(v => Math.round(255 * Math.pow(v / top, 1 / 2.2))).join(' ')})` }
/** Candela for a thousand lumens, all round the fitting: the curve that every maker prints. */
export function Polar({ x, q, lumens = q.lumens }: { x: LightingDesign; q: Group; lumens?: number }) {
  const w = webOf(x, q), top = (peak(w) * lumens) / 1000, R = 118, at = (f: number) => { const p: string[] = []; for (let i = -90; i <= 90; i++) { const t = (Math.abs(i) / 90) * w.reach, r = ((intensity(w, t, i < 0 ? f + Math.PI : f) * lumens) / 1000 / top) * R, s = i < 0 ? -1 : 1; p.push(`${(150 + s * Math.sin(t) * r).toFixed(1)},${(w.reach > 1.7 ? 150 : 34) + Math.cos(t) * r}`) } return p.join(' ') }, cy = w.reach > 1.7 ? 150 : 34
  return <svg className="polar" viewBox={`0 0 300 ${w.reach > 1.7 ? 296 : 190}`} role="img" aria-label="How strong the light is in every direction">
    {[0.25, 0.5, 0.75, 1].map(f => <g key={f}><circle cx={150} cy={cy} r={f * R} /><text x={150 + f * R * 0.72} y={cy + f * R * 0.72}>{Math.round(Number((top * f).toPrecision(2))).toLocaleString('en')}</text></g>)}
    {[30, 60, 90].map(a => [1, -1].map(s => <line key={`${a}${s}`} x1={150} y1={cy} x2={150 + s * Math.sin((a * Math.PI) / 180) * R * 1.06} y2={cy + Math.cos((a * Math.PI) / 180) * R * 1.06} />))}
    {w.rows.length > 1 && <polyline className="other" points={at(0)} />}<polyline points={at(w.rows.length > 1 ? Math.PI / 2 : 0)} /><text x={6} y={14}>candela</text>
  </svg>
}
/** What the beam gives straight ahead of it, and how wide it is there, for choosing a fitting by its throw. */
export function throwOf(x: LightingDesign, q: Group) { const w = webOf(x, q), cd = (intensity(w, 0) * q.lumens) / 1000, a = (across(w, 0.5, Math.PI / 2) * Math.PI) / 360; return [3, 6, 10, 15, 20, 30].map(d => ({ d, lux: cd / (d * d), wide: 2 * d * Math.tan(Math.min(1.4, a)) })) }

const colourAt = (v: number) => { let c: string = SCALE[0].colour; for (const s of SCALE) if (v >= s.lux) c = s.colour; return c }
/** The plan of a measured surface, as a light meter would colour it. */
export function Map({ plane, lux }: { plane: Plane; lux: Float32Array }) {
  const { cols, rows } = plane, s = 30, turn = rows > cols && !plane.outside, W = (turn ? rows : cols) * s, H = (turn ? cols : rows) * s
  return <svg className="isolux" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Lux over ${plane.name}`}>{[...lux].map((v, i) => { const c = i % cols, r = Math.floor(i / cols), x = (turn ? r : c) * s, y = (turn ? cols - 1 - c : plane.outside ? rows - 1 - r : r) * s; return <g key={i}><rect x={x} y={y} width={s} height={s} fill={colourAt(v)} /><text x={x + s / 2} y={y + s / 2 + 3.5} fill={v >= 50 && v < 200 ? '#14140a' : '#fff'}>{v < 10 ? v.toFixed(1) : Math.round(v)}</text></g> })}</svg>
}
export const Legend = () => <div className="meterkey" aria-label="Lux">{SCALE.slice(1).map(s => <span key={s.lux}><i style={{ background: s.colour }} />{s.lux}</span>)}</div>

/** A church cut across, with the kinds of light that stand in it. */
export function Cross({ on, warm = 3000, hung = 'lantern' }: { on: ('vault' | 'floor' | 'lantern' | 'altar' | 'aisle' | 'outside' | 'glare' | 'sky')[]; warm?: number; hung?: 'lantern' | 'crown' | 'candles' }) {
  const c = swatch(warm), has = (k: (typeof on)[number]) => on.includes(k), cone = (x: number, y: number, tx: number, ty: number, w: number, key: string) => { const l = Math.hypot(tx - x, ty - y), nx = -(ty - y) / l, ny = (tx - x) / l; return <g key={key}><path d={`M${x} ${y}L${tx + nx * w} ${ty + ny * w}L${tx - nx * w} ${ty - ny * w}Z`} fill={`url(#lg${warm})`} className="ray" /><circle cx={x} cy={y} r={3} fill={c} /></g> }
  return <figure><svg className="picture cross" viewBox="0 0 360 330" role="img" aria-label="A church cut across, and its lights">
    <defs><radialGradient id={`lg${warm}`} gradientUnits="userSpaceOnUse" cx="180" cy="160" r="190"><stop offset="0" stopColor={c} stopOpacity=".5" /><stop offset="1" stopColor={c} stopOpacity=".14" /></radialGradient></defs>
    {has('vault') && [cone(125, 158, 205, 62, 46, 'a'), cone(235, 158, 155, 62, 46, 'b')]}{has('floor') && [cone(125, 152, 195, 290, 30, 'c'), cone(235, 152, 165, 290, 30, 'd')]}{has('aisle') && [cone(112, 232, 82, 196, 20, 'e'), cone(248, 232, 278, 196, 20, 'f')]}
    {has('outside') && [cone(18, 300, 50, 210, 20, 'g'), cone(342, 300, 310, 210, 20, 'h')]}{has('sky') && cone(342, 300, 350, 40, 40, 'i')}{has('glare') && cone(180, 196, 180, 290, 74, 'j')}{has('altar') && [cone(125, 130, 178, 270, 13, 'k'), cone(235, 130, 182, 270, 13, 'l')]}
    <g className="stones"><path d="M118 300V120Q122 62 180 40Q238 62 242 120V300" /><path d="M58 300V214Q62 188 88 184Q112 188 118 214M242 214Q248 188 272 184Q298 188 302 214V300" /><path d="M118 128L180 14L242 128M50 196L118 156M310 196L242 156" /><path d="M0 300H360" /><path d="M46 300V150L118 96M314 300V150L242 96" /></g>
    {has('altar') && <path className="thing" d="M164 300V284H196V300M180 284V272M175 276H185" />}
    {has('lantern') && [150, 210].map(x => <g key={x}><path className="chain" d={`M${x} 62V222`} /><circle cx={x} cy={234} r={34} fill={c} opacity=".13" /><circle cx={x} cy={234} r={18} fill={c} opacity=".2" />{hung === 'lantern' ? <path d={`M${x - 6} 228H${x + 6}V244H${x - 6}ZM${x - 7} 228L${x} 216L${x + 7} 228Z`} fill={c} /> : hung === 'crown' ? <><ellipse cx={x} cy={234} rx={15} ry={4} fill="none" stroke={c} strokeWidth="2" />{[-13, -5, 5, 13].map(o => <path key={o} d={`M${x + o} 232V224`} stroke={c} strokeWidth="2" />)}</> : <>{[-8, 0, 8].map(o => <path key={o} d={`M${x} 242L${x + o} 236V226`} stroke={c} strokeWidth="2" fill="none" />)}</>}</g>)}
    {[166, 180, 194].map(x => !has('altar') && <g key={x} className="folk"><circle cx={x} cy={281} r={3.4} /><path d={`M${x - 4} 300Q${x} 270 ${x + 4} 300Z`} /></g>)}
  </svg></figure>
}
