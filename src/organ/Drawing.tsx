import type { OrganDesign } from './design'
import type { CaseLayout, OrganLayout } from './layout'
import { metalOf, normal, pipe, rankHz, settings, type Pipe } from './pipes'
import { KINDS, type Kind, type Stop } from './stops'

export function Front({ c, o, x = 0, y = 0, small }: { c: CaseLayout; o: OrganDesign; x?: number; y?: number; small?: boolean }) {
  const w = c.waist, k = small ? 0.5 : 1
  return <g transform={`translate(${x} ${-y})`}>
    {o.case.wings && !small && [-1, 1].map(e => <path key={e} className="wing" d={`M${e * c.width / 2} ${-c.impost}l${e * Math.min(1.3, c.width * 0.13)} .3v${-(c.fields[0].top - c.impost)}l${-e * Math.min(1.3, c.width * 0.13)} -.3z`} />)}
    <rect className="oak" x={-w / 2} y={-c.impost} width={w} height={c.impost} />
    {c.fields.map((f, i) => <g key={i}>
      <rect className="dark" x={f.x - f.width / 2} y={-f.top} width={f.width} height={f.top - c.impost} />
      {f.pipes.map((p, j) => <path key={j} className="tin" d={`M${p.x - p.r} ${-(f.sill + p.foot + p.body)}h${2 * p.r}v${p.body}L${p.x} ${-f.sill}L${p.x - p.r} ${-(f.sill + p.foot)}z`} />)}
      <rect className="oak" x={f.x - f.width / 2 - (f.kind === 'tower' ? 0.12 * k : 0)} y={-f.top - 0.36 * k} width={f.width + (f.kind === 'tower' ? 0.24 * k : 0)} height={0.36 * k} />
      {f.kind === 'tower' && <><path className="oak" d={`M${f.x - f.width / 2} ${-c.impost}h${f.width}L${f.x} ${-c.impost + f.width * 0.75}z`} />
        {o.case.crown === 'pinnacles' ? <path className="oak" d={`M${f.x - 0.2 * k} ${-f.top - 0.36 * k}h${0.4 * k}L${f.x} ${-f.top - Math.max(0.7 * k, c.crowned - c.height)}z`} /> : o.case.crown === 'lantern' ? <path className="oak" d={`M${f.x - f.width * 0.36} ${-f.top - 0.75 * k}a${f.width * 0.36} ${f.width * 0.4} 0 0 1 ${f.width * 0.72} 0z`} /> : <path className="gold" transform={`translate(${f.x} ${-f.top - 0.36 * k}) scale(${k})`} d="M-.1 0L-.05 -.1Q-.2 -.28 -.18 -.44L-.07 -.55L-.11 -.6L-.05 -.74L-.08 -.84L0 -1.15L.08 -.84L.05 -.74L.11 -.6L.07 -.55L.18 -.44Q.2 -.28 .05 -.1L.1 0z" />}</>}
    </g>)}
    <rect className="oak" x={-c.width / 2} y={-c.impost - 0.08 * k} width={c.width} height={0.3 * k} />
  </g>
}

/** The organ seen from the nave, with the rose behind it and a man for size. */
export function Elevation({ o, l, label }: { o: OrganDesign; l: OrganLayout; label: string }) {
  const under = l.gallery ? Math.min(3, l.gallery.under) + l.gallery.thick : 2.2, high = l.main.crowned * 1.12 + 0.6, wide = Math.max(l.room.wide, l.main.width + 1)
  return <svg className="front" viewBox={`${-wide / 2} ${-high} ${wide} ${high + under}`} role="img" aria-label={label}>
    {l.rose && <g className="rose"><circle cy={-l.rose.y} r={l.rose.r} /><circle cy={-l.rose.y} r={l.rose.r * 0.3} />{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <line key={i} x1={Math.cos(a) * l.rose!.r * 0.3} y1={-l.rose!.y + Math.sin(a) * l.rose!.r * 0.3} x2={Math.cos(a) * l.rose!.r} y2={-l.rose!.y + Math.sin(a) * l.rose!.r} /> })}</g>}
    {l.gallery ? <path className="stone" d={`M${l.gallery.x0} 0H${l.gallery.x1}V${under}H${l.gallery.x0}z`} /> : <path className="oak" d={`M${-l.main.waist / 2} 0H${l.main.waist / 2}L0 2z`} />}
    <Front c={l.main} o={o} />
    {l.back && <Front c={l.back} o={o} y={-0.3} small />}
    <g className="man" transform={`translate(${Math.min(wide / 2 - 0.5, Math.max(l.main.waist / 2 + 0.6, 0))} 0)`}><circle cy="-1.6" r=".13" /><path d="M-.2 -1.42h.4l-.06 .75v.67h-.28v-.67z" /></g>
  </svg>
}

const mm = (v: number) => (v >= 1 ? `${v.toFixed(2)} m` : v >= 0.01 ? `${Math.round(v * 1000)} mm` : `${(v * 1000).toFixed(1)} mm`)
/** One pipe of a stop, to scale with itself, and its measures. */
export function PipeSheet({ stop, hz, at, wind }: { o: OrganDesign; stop: Stop; hz: number; at: number; wind: number }) {
  const k = KINDS[stop.kind] as Kind, p: Pipe = pipe(stop, hz, wind, at), reed = k.family === 'reed', H = 150, whole = p.length + p.foot, s = Math.min(H / whole, 46 / p.width), w = Math.max(3, p.width * s), L = p.length * s, F = p.foot * s, cut = Math.max(1.2, p.cut * s), stopped = k.body === 'stopped' || k.body === 'chimney', taper = k.body === 'taper' ? 0.55 : 1
  const rows: [string, string][] = [['Sounds at', `${hz.toFixed(1)} Hz`], [reed ? 'Resonator' : 'Body', mm(p.length)], [metalOf(stop) === null ? 'Depth' : 'Width', mm(p.width)], ...(reed ? [] : [['Mouth', mm(p.mouth)], ['Cut-up', `${mm(p.cut)}, 1 in ${(p.mouth / p.cut).toFixed(1)}`], ['Toe hole', mm(p.toe)]] as [string, string][]), ['Wind', `${p.flow.toFixed(p.flow < 1 ? 2 : 1)} l/s`], ['Weight', p.mass < 1 ? `${Math.round(p.mass * 1000)} g` : `${p.mass.toFixed(1)} kg`], [metalOf(stop) === null ? 'Made of' : 'Metal', metalOf(stop) === null ? 'oak' : `${Math.round(metalOf(stop)! * 100)}% tin`]]
  return <div className="pipe">
    <svg viewBox="-34 -156 68 162" role="img" aria-label={`A pipe of the ${stop.name}`}>
      {reed ? k.body === 'full' ? <path className="tin" d={`M${-w / 2} ${-L - F}h${w}L1.2 ${-F}h-2.4z`} /> : <path className="tin" d={`M${-w / 2} ${-L - F}h${w}V${-F - 3}L1.2 ${-F}h-2.4L${-w / 2} ${-F - 3}z`} /> : <path className={metalOf(stop) === null ? 'oak' : 'tin'} d={`M${(-w / 2) * taper} ${-L - F}h${w * taper}L${w / 2} ${-F}h${-w}z`} />}
      {reed ? <rect className="oak" x={-Math.max(4, w / 2)} y={-F} width={Math.max(8, w)} height={F} rx="1" /> : <path className={metalOf(stop) === null ? 'oak' : 'tin'} d={`M${-w / 2} ${-F}h${w}L1.4 0h-2.8z`} />}
      {!reed && <rect className="mouth" x={(-w / 2) * Math.min(0.9, k.mouth * 3)} y={-F - cut} width={w * Math.min(0.9, k.mouth * 3)} height={cut} />}
      {stopped && <rect className="oak" x={-w / 2 - 1} y={-L - F - 4} width={w + 2} height="7" />}{k.body === 'chimney' && <rect className="tin" x="-2" y={-L - F - 18} width="4" height="14" />}
      {k.body === 'harmonic' && hz > 220 && <circle className="mouth" cy={-F - L * 0.48} r="1.6" />}
    </svg>
    <dl>{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
  </div>
}

/** Widths of a stop over its keys, against the Normalmensur. */
export function ScaleChart({ o, stop, from, to, at }: { o: OrganDesign; stop: Stop; from: number; to: number; at: number }) {
  if (KINDS[stop.kind].family === 'reed') return null
  const x = (key: number) => ((key - from) / Math.max(1, to - from)) * 200, up = (key: number) => 12 * Math.log2(rankHz(o, key, stop.feet) / 65.41), top = Math.log2(normal(up(from), 12)), low = Math.log2(normal(up(to), -12)), y = (w: number) => ((top - Math.log2(w)) / (top - low)) * 70
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i), line = (off: number | ((key: number) => number)) => keys.map((k, i) => `${i ? 'L' : 'M'}${x(k).toFixed(1)} ${y(normal(up(k), typeof off === 'number' ? off : off(k))).toFixed(1)}`).join('')
  return <svg className="scale" viewBox="-2 -4 204 82" role="img" aria-label="Width of the pipes from the lowest key to the highest"><path className="norm" d={line(0)} /><path className="mine" d={line((key: number) => settings(stop, key).scale)} /><line x1={x(at)} x2={x(at)} y1="0" y2="74" /><text x="0" y="78">lowest key</text><text x="200" y="78" className="end">highest</text></svg>
}
