import { Fragment, type ReactNode } from 'react'
import { STYLES, type OrganDesign } from '../design'
import { Front } from '../Drawing'
import type { Inside } from '../inside'
import type { OrganLayout } from '../layout'

/** Ink on paper, the same on the screen, in a saved drawing and in print. */
export const INK = `.sheet{background:#f1e9d6;font-family:'Iowan Old Style',Palatino,Georgia,serif;color:#33261a}.sheet *{vector-effect:non-scaling-stroke}.sheet text{fill:#33261a;stroke:none;font-size:.2px}.sheet .mid{text-anchor:middle}.sheet .big{font-size:.3px}.sheet .small{font-size:.15px}.sheet .oak{fill:#e0c9a0;stroke:#4b3722;stroke-width:1px}.sheet .tin{fill:#f8f5ec;stroke:#4b3722;stroke-width:.7px}.sheet .dark{fill:#cbb58e;stroke:none}.sheet .gold{fill:#c69a3e}.sheet .wing{fill:#c9d4e2;stroke:#4b3722;stroke-width:1px}.sheet .case{fill:none;stroke:#33261a;stroke-width:1.8px}.sheet .stone{fill:#ddd5c4;stroke:#4b3722;stroke-width:1px}.sheet .chest{fill:#e9d8b6;stroke:#33261a;stroke-width:1.3px}.sheet .slide{stroke:#8b6c46;stroke-width:.6px;fill:none}.sheet .ghost{fill:#f8f5ec;fill-opacity:.75;stroke:#8b6c46;stroke-width:.6px}.sheet .walk{fill:#33261a;fill-opacity:.09;stroke:none}.sheet .dim{stroke:#a3341f;stroke-width:.8px;fill:none}.sheet .dimt{fill:#a3341f}.sheet .pull{stroke:#35597f;stroke-width:1px;fill:none}.sheet .man{fill:#33261a}.sheet .faint{stroke:#8b6c46;stroke-width:.8px;stroke-dasharray:5 4;fill:none}`
const M = (v: number) => `${v.toFixed(2)} m`
function Dim({ a, b, side, label }: { a: [number, number]; b: [number, number]; side?: boolean; label?: string }) {
  const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = 0.07
  return <g><path className="dim" d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}${[a, b].map(p => `M${p[0] - t} ${p[1] + t}l${2 * t} ${-2 * t}`).join('')}`} /><text className="mid dimt" transform={side ? `translate(${x - 0.09} ${y}) rotate(-90)` : `translate(${x} ${y - 0.09})`}>{label ?? M(l)}</text></g>
}
/** A sheet at one to fifty, when it is printed at its own size. */
function Sheet({ x, y, w, h, title, o, children }: { x: number; y: number; w: number; h: number; title: string; o: OrganDesign; children: ReactNode }) {
  const tight = w < 12.2, H = h + (tight ? 1.4 : 0.95)
  return <svg xmlns="http://www.w3.org/2000/svg" className="sheet" viewBox={`${x} ${y} ${w} ${H}`} width={`${(w * 20).toFixed(0)}mm`} height={`${(H * 20).toFixed(0)}mm`} role="img" aria-label={title}><style>{INK}</style><rect x={x} y={y} width={w} height={H} fill="#f1e9d6" />{children}
    <g transform={`translate(${x + 0.3} ${y + h + 0.3})`}><text className="big" y=".2">{title}</text><text y=".47">Organ {STYLES[o.style].place}. Scale 1:50 when printed at full size.</text><g transform={`translate(${tight ? 0.1 : w - 5.9} ${tight ? 0.72 : 0.2})`}>{[0, 1, 2, 3, 4].map(i => <rect key={i} x={i} y="0" width="1" height=".09" style={{ fill: i % 2 ? '#f8f5ec' : '#33261a', stroke: '#33261a', strokeWidth: '.8px' }} />)}{[0, 1, 2, 3, 4, 5].map(i => <text key={i} className="small mid" x={i} y=".28">{i}{i === 5 ? ' m' : ''}</text>)}</g></g>
  </svg>
}

export function FrontSheet({ o, l }: { o: OrganDesign; l: OrganLayout }) {
  const c = l.main, W = c.width / 2, low = l.gallery ? l.gallery.thick + 0.8 : 2.2, high = c.crowned + 0.7, x0 = -W - 1.9, w = c.width + 3.6, long = c.fields.reduce((b, f) => { const p = f.pipes.reduce((q, r) => (r.body > q.body ? r : q)); return p.body > b.p.body ? { f, p } : b }, { f: c.fields[0], p: c.fields[0].pipes[0] })
  return <Sheet x={x0} y={-high} w={w} h={high + low} title="The front" o={o}>
    {l.gallery ? <rect className="stone" x={x0} width={w} y="0" height={l.gallery.thick} /> : <path className="oak" d={`M${-c.waist / 2} 0H${c.waist / 2}L0 2z`} />}
    <Front c={c} o={o} />{l.back && <Front c={l.back} o={o} y={-0.3} small />}
    <Dim a={[-W, low - 0.15]} b={[W, low - 0.15]} /><Dim a={[-W - 1.2, 0]} b={[-W - 1.2, -c.crowned]} side /><Dim a={[-W - 0.75, 0]} b={[-W - 0.75, -c.impost]} side />
    <Dim a={[long.f.x + long.f.width / 2 + 0.08, -(long.f.sill + long.p.foot)]} b={[long.f.x + long.f.width / 2 + 0.08, -(long.f.sill + long.p.foot + long.p.body)]} side />
    <g className="man" transform={`translate(${W + 0.9} 0)`}><circle cy="-1.6" r=".13" /><path d="M-.2 -1.42h.4l-.06 .75v.67h-.28v-.67z" /></g>
  </Sheet>
}

/** From above. The front is at the foot of the sheet. Chests that stand higher are drawn beside, each on its own floor. */
export function PlanSheet({ o, l, f }: { o: OrganDesign; l: OrganLayout; f: Inside }) {
  const c = l.main, W = c.width / 2, floors = [...new Set(f.placed.filter(p => p.stand !== 'rail').map(p => p.y))].sort((a, b) => a - b), low = floors.filter(y => y <= c.impost + 0.01 && y > 2.2 || y < 1.5), sets = [low, ...floors.filter(y => !low.includes(y)).map(y => [y])].filter(s => s.length), step = c.width + 1.3, D = c.depth, rail = f.placed.find(p => p.stand === 'rail')
  const w = step * sets.length + 1.5, front = l.back ? 2.9 : 1.2
  return <Sheet x={-W - 1.3} y={-D - 1} w={w} h={D + front + 1} title="The plan" o={o}>
    {sets.map((ys, i) => <g key={i} transform={`translate(${i * step} 0)`}>
      <rect className="case" x={-W} y={-D} width={c.width} height={D} /><text className="mid" y={-D - 0.5}>{i || ys.length > 1 || ys[0] > 1 ? `Chests at ${[...ys].reverse().map(y => M(y)).join(' and ')}` : 'Chests'} above the floor</text>
      {i === 0 && c.fields.flatMap((q, n) => q.pipes.map((p, j) => <circle key={`${n}-${j}`} className="tin" cx={p.x} cy={p.z} r={p.r} />))}
      {f.walks.filter(q => ys.includes(q.y)).map(q => <g key={q.z0}><rect className="walk" x={-W + 0.1} width={c.width - 0.2} y={-q.z1} height={q.z1 - q.z0} /><text className="small mid" y={-(q.z0 + q.z1) / 2 + 0.05}>passage for the tuner</text></g>)}
      {f.placed.filter(p => p.stand !== 'rail' && ys.includes(p.y)).map((p, n) => { const ww = p.x1 - p.x0, dd = p.z1 - p.z0, end = p.stand === 'sides'; let run = 0.04; const k = (end ? ww : dd) / p.chest.depth; return <g key={n}><rect className="chest" x={p.x0} y={-p.z1} width={ww} height={dd} />{p.chest.strips.map(s => { const a = run * k; run += s.wide; return <path key={s.stop.id} className="slide" d={end ? `M${p.x0 + a} ${-p.z1}v${dd}` : `M${p.x0} ${-p.z0 - a}h${ww}`} /> })}<g transform={`translate(${(p.x0 + p.x1) / 2} ${-(p.z0 + p.z1) / 2})${end ? ' rotate(-90)' : ''}`}><rect x={-Math.min(1.1, (end ? dd : ww) / 2 - 0.05)} y="-.2" width={2 * Math.min(1.1, (end ? dd : ww) / 2 - 0.05)} height={p.part ? 0.48 : 0.28} fill="#f1e9d6" opacity=".88" /><text className="mid">{p.division.name}</text>{p.part && <text className="small mid" y=".2">{p.part}</text>}</g></g> })}
      {i === 0 && <><Dim a={[-W - 0.5, 0]} b={[-W - 0.5, -D]} side /><Dim a={[-W, l.back ? 1.05 : 0.95]} b={[W, l.back ? 1.05 : 0.95]} /></>}
      {i === 0 && rail && l.back && <g transform="translate(0 2.6)"><rect className="case" x={-l.back.width / 2} y={-l.back.depth} width={l.back.width} height={l.back.depth} /><rect className="chest" x={Math.max(-l.back.width / 2, rail.x0)} width={Math.min(l.back.width, rail.x1 - rail.x0)} y={-Math.min(l.back.depth, rail.z1)} height={Math.min(l.back.depth, rail.z1) - 0.15} /><text className="mid" y={-l.back.depth / 2}>{rail.division.name}</text></g>}
    </g>)}
  </Sheet>
}

/** Cut from the front to the back, looking across. The nave is at the right. */
export function SectionSheet({ o, l, f }: { o: OrganDesign; l: OrganLayout; f: Inside }) {
  const c = l.main, D = c.depth, out = l.back ? 4.2 : 2.4, top = Math.max(c.crowned, f.reach) + 0.8, low = l.gallery ? l.gallery.thick + 0.9 : 1.2, big = c.fields.reduce((a, b) => (b.top > a.top ? b : a)), fp = big.pipes.reduce((a, b) => (b.body > a.body ? b : a)), manuals = o.divisions.filter(d => d.id !== 'pedal').length, keyY = 0.76 + manuals * 0.075, desk = 0.42
  const seen = f.placed.filter((p, i, a) => p.stand !== 'rail' && a.findIndex(q => q.division === p.division && q.z0 === p.z0 && q.stand === p.stand) === i), rail = f.placed.find(p => p.stand === 'rail')
  return <Sheet x={-D - 1.5} y={-top} w={D + out + 2} h={top + low} title="The section" o={o}>
    {l.gallery ? <rect className="stone" x={-D - 0.9} width={D + out + 0.7} y="0" height={l.gallery.thick} /> : null}
    <rect className="dark" style={{ opacity: 0.35 }} x={-D} y={-c.height} width={D} height={c.height} /><path className="case" d={`M0 ${-c.height}V${-c.impost}M0 ${-c.impost + 0.3}V-1.1M0 0H${-D}V${-c.height}H0`} />
    <path className="tin" d={`M${fp.z - fp.r} ${-(big.sill + fp.foot + fp.body)}h${2 * fp.r}v${fp.body}L${fp.z} ${-big.sill}L${fp.z - fp.r} ${-(big.sill + fp.foot)}z`} />
    {seen.map((p, n) => { let run = 0.04; const dd = p.z1 - p.z0, side = p.stand === 'sides', k = dd / p.chest.depth; return <g key={n} opacity={side ? 0.55 : 1}>
      {side ? Array.from({ length: 9 }, (_, i) => { const h = p.chest.tall * (1 - i * 0.07), z = -p.z0 - 0.1 - (i / 9) * (dd - 0.2); return <rect key={i} className="ghost" x={z - 0.06} y={-p.y - h} width=".12" height={h} /> }) : p.chest.strips.map(s => { const a = (run + s.wide / 2) * k; run += s.wide; const h = Math.min(p.chest.tall, Math.max(0.25, 2.9 * (s.stop.feet / 8) ** 0.9)), r = Math.min(s.wide * 0.3, 0.07); return <path key={s.stop.id} className="ghost" d={`M${-p.z0 - a - r} ${-p.y - h}h${2 * r}v${h - 0.2}l${-r} .2l${-r} -.2z`} /> })}
      <rect className="chest" x={-p.z1} y={-p.y} width={dd} height=".28" /><text className="mid" x={-(p.z0 + p.z1) / 2} y={-p.y + 0.21}>{p.division.name}</text>
      {/* From the keys the trackers run down or up to the pallets under the chest. */}
      <path className="pull" d={p.y > keyY ? `M${desk - 0.35} ${-keyY}H${-0.12 - n * 0.05}V${-p.y + 0.36 + n * 0.03}H${-(p.z0 + 0.12)}V${-p.y + 0.28}` : `M${desk - 0.35} ${-0.3}H${-(p.z0 + 0.12)}V${-p.y + 0.28}`} /></g> })}
    {f.walks.map((q, n) => <rect key={n} className="walk" x={-q.z1} width={q.z1 - q.z0} y={-q.y - 1.9} height="1.9" />)}
    {Array.from({ length: manuals }, (_, i) => <rect key={i} className="oak" x={desk - 0.5 - i * 0.1} y={-(0.8 + i * 0.075)} width=".42" height=".04" />)}<rect className="oak" x={desk + 0.28} y="-.55" width=".32" height=".05" /><path className="case" d={`M${desk + 0.33} -.5V0M${desk + 0.55} -.5V0`} style={{ strokeWidth: '1px' }} />
    <g className="man" transform={`translate(${desk + 0.42} 0)`}><circle cy="-1.32" r=".12" /><path d="M-.13 -1.18h.24l.03 .62l-.5 .02v.5h-.14v-.64l.34 -.1z" /></g>
    {rail && l.back && <g transform={`translate(${2.6} 0)`}><rect className="case" x="0" y={-l.back.height + 0.3} width={l.back.depth} height={l.back.height} /><rect className="chest" x={Math.max(0.05, l.back.depth - rail.z1)} y={-rail.y} width={Math.min(l.back.depth - 0.1, rail.z1 - rail.z0)} height=".2" /><text className="mid" x={l.back.depth / 2} y={-rail.y + 0.42}>{rail.division.name}</text>{(() => { const box = l.back, dd = Math.min(box.depth - 0.1, rail.z1 - rail.z0), x0 = Math.max(0.05, box.depth - rail.z1), k = dd / rail.chest.depth; let run = 0.04; return rail.chest.strips.map(s => { const a = (run + s.wide / 2) * k; run += s.wide; const h = Math.min(rail.chest.tall, box.height - 0.5 - rail.y, Math.max(0.2, 2.9 * (s.stop.feet / 8) ** 0.9)), r = Math.min(s.wide * 0.3, 0.06); return <path key={s.stop.id} className="ghost" d={`M${x0 + dd - a - r} ${-rail.y - h}h${2 * r}v${h - 0.15}l${-r} .15l${-r} -.15z`} /> }) })()}<path className="pull" d={`M${-2.6 + desk - 0.35} -.72V-.15H${l.back.depth / 2}V${-rail.y + 0.2}`} /></g>}
    <Dim a={[-D, low - 0.15]} b={[0, low - 0.15]} /><Dim a={[-D - 0.6, 0]} b={[-D - 0.6, -c.height]} side />{f.reach > c.height + 0.05 && <Fragment><path className="faint" d={`M${-D - 0.3} ${-f.reach}H.4`} /><text x=".45" y={-f.reach + 0.07}>highest pipe</text></Fragment>}
    <text x={out - 0.5} y={-5} className="mid">nave</text>
  </Sheet>
}
