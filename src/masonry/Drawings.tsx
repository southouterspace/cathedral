import { coreIn, cutAt, radiusAt } from '../model/shaft'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import type { P2 } from '../build/mesh'
import { derive, m as metres, type BayDesign } from '../model/params'
import { Hand, latest } from '../work/client'
import { courses } from './courses'
import { ARCHES, archIn, cutArch, cutWindow, pierCourse, type ArchId } from './cut'
import { facing, type MasonryDesign } from './design'
import { outline, mirrored, type Profile, type TemplateKind } from './profile'

const shade = (i: number, k = 0) => ['#d8ceb8', '#cfc4ac', '#dfd6c2', '#c9bda3', '#d4c8ae', '#e2dac8'][Math.abs(Math.imul(i + 3, 2654435761) + k) % 6]
const MORTAR = { white: '#f6f4ee', cream: '#efe4c8', grey: '#8d8d88', rose: '#c99a80' }
/** Joints on a drawing are inked, as they would be lost in the colour of the mortar. */
const INK = '#6f6249'
const path = (p: P2[], y = -1) => `M${p.map(([a, b]) => `${a.toFixed(3)} ${(b * y).toFixed(3)}`).join('L')}Z`
const Sheet = ({ box, label, children }: { box: [x: number, y: number, w: number, h: number]; label: string; children: ReactNode }) => <svg className="sheet" viewBox={box.map(v => v.toFixed(3)).join(' ')} role="img" aria-label={label}>{children}</svg>
/** Someone 1.75 m tall, for size. */
const Man = ({ x, y }: { x: number; y: number }) => <path className="man" d={`M${x} ${y}m-.13 0l.05-.82-.1-.02.02-.5q.02-.12.16-.12q.14 0 .16.12l.02.5-.1.02.05.82h-.1l-.03-.7-.03.7z M${x + 0.115} ${y - 1.62}a.115.125 0 1 0-.23 0a.115.125 0 1 0 .23 0`} />

/** A wall from the front, with a cut through it at the right that shows what it is made of. */
export function WallDrawing({ m, d }: { m: MasonryDesign; d: BayDesign }) {
  const { course, vary, long, bond } = m, c = useMemo(() => courses({ course, vary, long, bond }), [course, vary, long, bond]), W = 5, H = 3, g = derive(d), T = g.tw, j = Math.max(0.006, m.joint / 1000), x0 = W + 0.35, stones: ReactNode[] = [], cutting: ReactNode[] = [], bed = Math.min(m.bed, T / 2)
  for (let up = 0; up < H; up += c.tile) c.rows.forEach((r, i) => {
    const y0 = up + r.y0, y1 = Math.min(H, up + r.y1); if (y0 >= H) return
    for (let side = 0; side < W; side += c.tile) r.joints.forEach((x, k) => { const a = side + x - (side ? 0 : 0), b = k + 1 < r.joints.length ? side + r.joints[k + 1] : side + c.tile + r.joints[0]; for (const off of side ? [0] : [0, -c.tile]) { const l = Math.max(0, a + off), q = Math.min(W, b + off); if (q - l > 0.005) stones.push(<rect key={`${up}${side}${i}-${k}-${off}`} x={l + j / 2} y={H - y1 + j / 2} width={Math.max(0.001, q - l - j)} height={Math.max(0.001, y1 - y0 - j)} fill={shade(i * 31 + k)} />) } })
    const n = Math.round(up / c.tile) * c.rows.length + i, tie = m.heart === 'rubble' && m.through === 'yes' && n % 4 === 1, parts: [number, number][] = m.heart === 'solid' ? (n % 2 ? [[0, T * 0.62], [T * 0.62, T]] : [[0, T * 0.38], [T * 0.38, T]]) : tie ? [[0, T]] : [[0, bed * (n % 2 ? 1.25 : 0.85)], [T - bed * (n % 2 ? 0.85 : 1.25), T]]
    parts.forEach(([a, b], k) => cutting.push(<rect key={`${n}-${k}`} x={x0 + a + j / 2} y={H - y1 + j / 2} width={Math.max(0.001, b - a - j)} height={Math.max(0.001, y1 - y0 - j)} fill={shade(n * 7 + k)} />))
  })
  const rubble = m.heart === 'rubble' ? Array.from({ length: Math.round(T * H * 26) }, (_, i) => { const r = (s: number) => { const q = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return q - Math.floor(q) }; return <ellipse key={i} cx={x0 + bed * 0.8 + r(1) * (T - bed * 1.6)} cy={r(2) * H} rx={0.05 + r(3) * 0.07} ry={0.04 + r(4) * 0.05} fill={['#8f8570', '#a0957d', '#7e7562'][i % 3]} transform={`rotate(${r(5) * 180} ${x0 + bed * 0.8 + r(1) * (T - bed * 1.6)} ${r(2) * H})`} /> }) : null
  return <Sheet box={[-0.1, -0.1, W + T + 1.5, H + 0.5]} label="The wall from the front, and cut through"><rect x="0" y="0" width={W} height={H} fill={MORTAR[m.mortar]} /><rect x={x0} y="0" width={T} height={H} fill={m.heart === 'rubble' ? '#b9ad92' : MORTAR[m.mortar]} />{stones}{rubble}{cutting}<Man x={x0 + T + 0.5} y={H} /><text x="0" y={H + 0.28}>From the front</text><text x={x0} y={H + 0.28}>Cut through, {T.toFixed(2)} m</text></Sheet>
}

/** The real face of the stone as the church is painted, with light raking across it. */
export function Face({ m }: { m: MasonryDesign }) {
  const at = useRef<HTMLCanvasElement>(null), paint = useRef<((m: MasonryDesign) => void) | null>(null), key = JSON.stringify(facing(m))
  useEffect(() => {
    const h = new Hand(); let gone = false
    paint.current = latest((q: MasonryDesign) => h.run('surface', 'ashlar', q), s => {
      const g = at.current?.getContext('2d'); if (gone || !g) return
      const W = 720, H = 420, px = g.createImageData(W, H), l = [-0.78, 0.45, 0.43]
      for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) { const i = ((1023 - y - 40) * 1024 + x + 40) * 4, n = [0, 1, 2].map(k => s.normal[i + k] / 127.5 - 1), lit = 0.3 + 1.55 * Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]); px.data[o] = Math.min(255, s.colour[i] * lit * 0.98); px.data[o + 1] = Math.min(255, s.colour[i + 1] * lit * 0.92); px.data[o + 2] = Math.min(255, s.colour[i + 2] * lit * 0.82); px.data[o + 3] = 255 }
      g.putImageData(px, 0, 0)
    })
    return () => { gone = true; h.end() }
  }, [])
  useEffect(() => { paint.current?.(JSON.parse(key) as MasonryDesign) }, [key])
  return <canvas ref={at} className="face" width={720} height={420} role="img" aria-label="The face of the stone close up, in low light" />
}

/** An arch with every stone it is cut into, the points it is struck from, and the level courses it springs from. */
export function ArchDrawing({ d, m, id }: { d: BayDesign; m: MasonryDesign; id: ArchId }) {
  const a = archIn(d, id), c = cutArch(a.half, a.rise, a.depth, m, a.tas), out = a.half + a.depth * 1.5, side = Math.max(out, ...c.centres.map(p => Math.abs(p[0]))) + 0.3, low = Math.min(0, ...c.centres.map(p => p[1])) - 0.5, size = side * 0.045
  return <Sheet box={[-side, -c.top - 0.3, side * 2, c.top + 0.3 - low + size]} label={`${ARCHES[id]}, cut into stones`}>
    {c.centres.map(([x, y], i) => <g key={i} className="struck"><path d={`M${x} ${-y}L${i ? -a.half : a.half} 0M${x} ${-y}L0 ${-a.rise}`} /><circle cx={x} cy={-y} r={side * 0.011} /></g>)}
    <path className="line" d={`M${-side} 0H${side}`} />
    {c.stones.map((s, i) => <path key={i} d={path(s)} fill={shade(i)} stroke={INK} strokeWidth={Math.max(m.joint / 1000, side * 0.0022)} />)}
    <text x={-side + size * 0.4} y={-low + size * 0.4} style={{ fontSize: size }}>{(a.half * 2).toFixed(1)} m wide, radius {c.R.toFixed(2)} m</text>
  </Sheet>
}

/** One vault from above, with the courses of its webs. */
export function WebDrawing({ d, m }: { d: BayDesign; m: MasonryDesign }) {
  const g = derive(d), a = g.va, b = g.vb, lines: ReactNode[] = []
  const cell = (len: number, wide: number, turn: number) => {
    const lean = m.webs === 'french' ? 0 : (Math.PI / 2 - Math.atan2(wide, len)) / 2, c = Math.cos(lean), s = Math.sin(lean), most = wide * c + len * s, rows: string[] = []
    // The set of points a whole number of courses from the springing, kept inside the triangle between two ribs.
    for (let v = m.webCourse; v < most; v += m.webCourse * 1.25) for (const k of [1, -1]) { const pts: P2[] = []; for (let i = 0; i <= 40; i++) { const x = (len * i) / 40, y = wide - (v - (len - x) * s) / c; if (y >= 0 && y <= (wide * x) / len + 1e-9) pts.push([x, k * y]) } if (pts.length > 1) rows.push(`M${pts[0][0].toFixed(3)} ${pts[0][1].toFixed(3)}L${pts.at(-1)![0].toFixed(3)} ${pts.at(-1)![1].toFixed(3)}`) }
    return <g key={turn} transform={`rotate(${turn})`}><path d={`M0 0L${len} ${wide}V${-wide}Z`} fill={turn % 180 ? '#cfc4ac' : '#d8ceb8'} /><path className="course" d={rows.join('')} style={{ stroke: INK }} /><path className="ridge" d={`M0 0H${len}`} /></g>
  }
  lines.push(cell(a, b, 0), cell(a, b, 180), cell(b, a, 90), cell(b, a, 270))
  const r = g.rib * 0.42, pad = 0.5
  return <Sheet box={[-a - pad, -b - pad, 2 * a + 2 * pad, 2 * b + 2 * pad]} label="The vault from above, with its courses">{lines}<path className="ribs" strokeWidth={2 * r} d={`M${-a} ${-b}L${a} ${b}M${-a} ${b}L${a} ${-b}M${-a} ${-b}H${a}V${b}H${-a}Z`} /><circle r={g.rib * 0.9} fill="#efe6d2" /></Sheet>
}

/** Two courses of a pier in plan, and the pier from the side. */
export function PierDrawing({ d, m }: { d: BayDesign; m: MasonryDesign }) {
  const g = derive(d), R = g.D / 2, c = pierCourse(g.D, m), ns = Math.round(d.pierShafts), sr = Math.min(metres(d.shaftDiameter) / 2, R * 0.45), j = Math.max(0.006, m.joint / 1000), colour = INK, rows = Math.max(1, Math.round(g.capital / m.drum)), h = g.capital / rows
  // Rows are counted from the top. Each is as wide as the pier is there.
  const core = coreIn(d), at = (y: number) => radiusAt(core, 1 - y / g.capital), lean = (q: number, a: number) => q + Math.cos(a) * (core.top - core.foot)
  const edge = Array.from({ length: 360 }, (_, i) => { const a = (i / 360) * Math.PI * 2, q = R - cutAt(core, 0, a); return `${(Math.cos(a) * q).toFixed(3)} ${(Math.sin(a) * q).toFixed(3)}` }).join('L')
  const plan = (odd: number) => { const inner = R - c.ring; return <g>
    <circle r={R} fill={m.heart === 'rubble' && c.n > 1 ? '#a79b80' : shade(odd)} stroke={colour} strokeWidth={j} />
    {c.n > 1 && Array.from({ length: c.n }, (_, i) => { const a0 = ((i + odd / 2) / c.n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / c.n, q = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`; return <path key={i} d={`M${q(R, a0)}A${R} ${R} 0 0 1 ${q(R, a1)}L${q(inner, a1)}A${inner} ${inner} 0 0 0 ${q(inner, a0)}Z`} fill={shade(i + odd * 9)} stroke={colour} strokeWidth={j} /> })}
    {core.low > 0 && <path d={`M${edge}Z`} fill="none" stroke={colour} strokeWidth={j * 2} />}
    {c.n > 1 && m.heart === 'solid' && <path d={odd ? `M${-inner} 0H${inner}` : `M0 ${-inner}V${inner}`} stroke={colour} strokeWidth={j} />}
    {Array.from({ length: ns }, (_, i) => { const a = (i / ns) * Math.PI * 2, q = R + sr * 0.35; return <circle key={i} cx={Math.cos(a) * q} cy={Math.sin(a) * q} r={sr} fill={m.shafts === 'monolith' ? '#efe6d2' : shade(i + odd)} stroke={colour} strokeWidth={j} /> })}</g> }
  const wide = R + sr * 1.5, gap = wide * 2 + 0.5, one = Math.max(1, Math.round(g.capital / 3)), tall = g.capital, x = gap + wide + 0.9, s = Math.max(1, tall / 8)
  return <Sheet box={[-wide - 0.2, -0.2, x + wide * 2 / 1 + 1.6, Math.max(tall, gap * 2) + 0.6]} label="The pier in plan and from the side">
    <g transform={`translate(0 ${wide})`}>{plan(0)}</g><g transform={`translate(0 ${wide + gap})`}>{plan(1)}</g><text x={-wide} y={gap - 0.16} style={{ fontSize: s * 0.22 }}>One course</text><text x={-wide} y={gap * 2 - 0.1} style={{ fontSize: s * 0.22 }}>The next</text>
    <g transform={`translate(${x - wide} 0)`}>{Array.from({ length: rows }, (_, i) => { const step = (Math.PI * 2) / c.n, cuts = c.n === 1 ? [] : Array.from({ length: c.n }, (_, k) => (k + (i % 2) / 2) * step).filter(a => Math.sin(a) > 0.05).map(a => Math.cos(a)), r0 = at(i * h), r1 = at((i + 1) * h); return <g key={i}><path d={`M${-r0} ${i * h}H${r0}L${r1} ${(i + 1) * h}H${-r1}Z`} fill={shade(i * 5)} stroke={colour} strokeWidth={j} />{cuts.map(q => <path key={q} d={`M${q * r0} ${i * h}L${q * r1} ${(i + 1) * h}`} stroke={colour} strokeWidth={j} />)}</g> })}
      {Array.from({ length: ns }, (_, i) => (i / ns) * Math.PI * 2).filter(a => Math.sin(a) > -0.05).map((a, i, _, q = Math.cos(a) * (R + sr * 0.35), x = (k: number, l: number) => lean(q, a) + (q - lean(q, a)) * (k / l)) => <g key={i}>{Array.from({ length: m.shafts === 'monolith' ? one : rows }, (_, k, l = m.shafts === 'monolith' ? one : rows) => <path key={k} d={`M${x(k, l) - sr} ${(k * tall) / l}h${2 * sr}L${x(k + 1, l) + sr} ${((k + 1) * tall) / l}h${-2 * sr}Z`} fill={m.shafts === 'monolith' ? '#efe6d2' : shade(k * 5 + 1)} stroke={colour} strokeWidth={j} />)}</g>)}</g>
    <Man x={x + 0.5} y={tall} />
  </Sheet>
}

/** The high window with a joint wherever one stone of its tracery meets the next. */
export function WindowDrawing({ d, m }: { d: BayDesign; m: MasonryDesign }) {
  const { plan: w, joints, bar } = useMemo(() => cutWindow(d), [d]), top = w.spring + w.rise, line = (p: P2[]) => p.map(([a, b]) => `${a.toFixed(3)} ${(-b).toFixed(3)}`).join('L')
  const frame: P2[] = [[-w.half, w.sill], ...Array.from({ length: 41 }, (_, i): P2 => { const t = Math.sin(((i - 20) / 20) * (Math.PI / 2)), R = (w.half ** 2 + w.rise ** 2) / (2 * w.half); return [t * w.half, w.spring + Math.sqrt(Math.max(0, R * R - (Math.abs(t) * w.half + R - w.half) ** 2))] }), [w.half, w.sill]]
  return <Sheet box={[-w.half - 1.2, -top - 0.3, w.half * 2 + 2.4, top - w.sill + 0.6]} label="The tracery, with its joints">
    <path fillRule="evenodd" fill="#d8ceb8" d={`M${line(frame)}Z${w.holes.map(h => `M${line(h)}Z`).join('')}`} />
    {w.rims.map((r, i) => <path key={i} className="rim" d={`M${line(r.path)}${r.closed ? 'Z' : ''}`} style={{ strokeWidth: bar * 0.16 }} />)}
    {joints.map(([a, b], i) => <path key={i} className="joint" d={`M${a[0]} ${-a[1]}L${b[0]} ${-b[1]}`} style={{ strokeWidth: Math.max(0.03, m.joint / 600) }} />)}<Man x={w.half + 0.7} y={-w.sill} />
  </Sheet>
}

/** A template small, as it is picked from the wall where the masons hung them. */
export function Mini({ kind, p }: { kind: TemplateKind; p: Profile }) {
  const pts = outline(kind === 'string' ? p : mirrored(p), Math.PI / 24), xs = pts.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), s = kind === 'string' ? -1 : 1
  return <svg className="mini" viewBox={`${(x0 + x1) / 2 - 0.9} ${kind === 'string' ? -1.1 : -0.1} 1.8 1.2`} aria-hidden><path d={path(pts, s)} /></svg>
}
