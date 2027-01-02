import { useState } from 'react'
import { archPoints, foil, planTracery } from '../build/shapes'
import { flag } from '../flags'
import type { BayDesign } from '../model/params'
import { coreIn, cutAt, radiusAt } from '../model/shaft'
import { derive, PIED } from '../model/params'
import type { P2 } from '../build/mesh'
import type { Analysis } from '../structure/analyse'
import type { Section } from './controls'
import { chosen, MODELS, type Model } from './begin'
import { domeOf } from '../dome/dome'
import { swell, waveOf } from '../wave/wave'
import { quiet, Status, Tile, Tiles } from './kit'

const n = (v: number) => v.toFixed(2)
const line = (p: P2[], closed = true) => `M${p.map(([x, y]) => `${n(x)} ${n(-y)}`).join('L')}${closed ? 'Z' : ''}`
const arch = (half: number, foot: number, spring: number, ratio: number, c = 0) => line([[c - half, foot], ...archPoints(half, half * ratio, spring, 10, c), [c + half, foot]])

/** Each picture is drawn from the design with the choice made, by the same geometry that builds the stone. */
function Picture({ section, d }: { section: Section; d: BayDesign }) {
  if (section === 'pier') {
    const R = d.pierDiameter / 2, r = Math.min(d.shaftDiameter / 2, R * 0.45), k = 19 / (R + r * 1.35 + 0.1), count = Math.round(d.pierShafts)
    const core = coreIn(d), ring = (t: number) => line(Array.from({ length: 240 }, (_, i): P2 => { const a = (i / 240) * Math.PI * 2, q = ((radiusAt(core, t) - cutAt(core, t, a)) / PIED) * k; return [Math.cos(a) * q, Math.sin(a) * q] }))
    return <g><path className="stone" d={ring(0)} />{core.top < core.foot && <path className="stone" d={ring(1)} />}{Array.from({ length: count }, (_, i) => { const a = (i / count) * Math.PI * 2, q = (R + r * 0.35) * k; return <circle key={i} className="stone" cx={n(Math.cos(a) * q)} cy={n(Math.sin(a) * q)} r={n(r * k)} /> })}</g>
  }
  if (section === 'window') {
    const ratio = Math.max(1, d.windowRise), half = Math.min(13, 32 / (1.2 + ratio)), t = planTracery(half, -20, 20 - half * ratio, ratio, d.lights, d.foils, (0.11 + 0.17 * d.tracery) * half / 1.9)
    return <g><path className="stone" d={arch(half, -20, 20 - half * ratio, ratio)} />{t.holes.map((h, i) => <path key={i} className="light" d={line(h)} />)}</g>
  }
  if (section === 'triforium') {
    const c = Math.max(1, Math.round(d.triforiumArches)), w = 40 / c / 2, h = w * 0.78, rise = Math.min(h * d.triforiumRise, 22), spring = 13 - rise
    return <g><rect className="stone" x={-21} y={-17} width={42} height={34} />{Array.from({ length: c }, (_, i) => <path key={i} className="dark" d={arch(h, -14, spring, rise / h, -20 + w * (2 * i + 1))} />)}</g>
  }
  if (section === 'flyer') {
    const c = Math.round(d.flyerTiers), at = Array.from({ length: c }, (_, i) => (c === 1 ? 2 : -7 + (17 * i) / (c - 1)))
    return <g><rect className="stone" x={-20} y={-19} width={5} height={39} /><path className="stone" d={`M10 20V${c ? n(-at[c - 1] + 5) : 0}L13.5 ${c ? n(-at[c - 1] - 3) : -8}L17 ${c ? n(-at[c - 1] + 5) : 0}V20Z`} />
      {at.map((y, i) => <path key={i} className="stone" d={`M-15 ${n(-y - 4)}L10 ${n(-y + 6)}V${n(-y + 13)}Q-1 ${n(-y - 1)} -15 ${n(-y - 0.5)}Z`} />)}</g>
  }
  if (section === 'dome') {
    const g = derive(d), D = domeOf(d, g); if (!D) return <g><path className="stone" d="M-20 20V2H20V20Z" /><path className="stone" d="M-3 2L0 -20L3 2Z" /></g>
    // One side of the silhouette, from the roofs up. All are drawn to one scale, so that they can be compared.
    const k = 1.15, foot = D.shelf - 2, up = (y: number) => -20 + (y - foot) * k * 0.9, out = D.R + D.wall, half: P2[] = [[out * k, -20], [out * k, up(D.spring)], ...D.outer.map(([r, y]): P2 => [r * k, up(y)])], L = D.lantern, W = D.window
    const near = Array.from({ length: D.faces * D.per }, (_, i) => ((i + (D.per % 2 ? 0 : 0.5)) / (D.faces * D.per)) * Math.PI * 2).filter(a => Math.abs(Math.sin(a)) < 0.93 && Math.cos(a) > 0), ribs = Math.round(d.domeOuterRibs) || D.sides
    return <g><path className="stone" d={line([...half, ...[...half].reverse().map(([x, y]): P2 => [-x, y])])} />
      {L && <><rect className="stone" x={n(-L.r * k)} y={n(-up(L.y + L.h * 0.56))} width={n(L.r * 2 * k)} height={n(L.h * 0.56 * k * 0.9)} /><path className="stone" d={`M${n(-L.r * k)} ${n(-up(L.y + L.h * 0.56))}L0 ${n(-up(L.y + L.h))}L${n(L.r * k)} ${n(-up(L.y + L.h * 0.56))}Z`} /></>}
      {W && near.map((a, i) => { const w = Math.max(0.35, W.half * Math.cos(a) * k); return <rect key={i} className="light" x={n(Math.sin(a) * out * k - w)} y={n(-up(W.spring + W.rise))} width={n(w * 2)} height={n((W.spring + W.rise - W.sill) * k * 0.9)} rx={n(w)} /> })}
      {Array.from({ length: ribs }, (_, i) => ((i + (D.sides ? 0.5 : 0)) / ribs) * Math.PI * 2).filter(a => Math.cos(a) > 0.02).map((a, i) => <path key={i} className="rib" d={line(D.outer.map(([r, y]): P2 => [Math.sin(a) * r * k, up(y)]), false)} />)}</g>
  }
  if (section === 'waves') {
    // Seen from above and a little in front, with the head of the wall behind its foot.
    const w = waveOf({ ...d, waveRest: 0 }, derive(d)), run = (h: number, y: number) => Array.from({ length: 41 }, (_, i): P2 => [-20 + i, y - (w ? swell(w, w.high * h, (((i / 20) % 1) - 0.5) * w.bay) * 8 : 0)]), foot = run(0, -10), top = run(1, 14)
    return <g><path className="stone" d={line([...foot, ...[...top].reverse()])} />{[0, 5, 10, 15, 20, 25, 30, 35, 40].map(i => <path key={i} className="rib" d={line([foot[i], top[i]], false)} />)}</g>
  }
  const ratio = section === 'vault' ? d.vaultRise : d.arcadeRise, half = Math.min(15, 32 / Math.max(1.4, ratio)), foot = -17, spring = 17 - half * ratio
  return <g><path className="stone" d={arch(half + 3, foot, spring, ratio)} /><path className="dark" d={arch(half, foot, spring, ratio)} />{section === 'vault' && <path className="rib" d={line(foil(0, spring + half * ratio, 1.6, 4))} />}</g>
}

/** Shapes to begin from, each shown as it would look here, with what it would do to the margin before it is chosen. */
export function Models({ section, design, now, judge, onChoose }: { section: Section; design: BayDesign; now: Analysis; judge: (p: Partial<BayDesign>) => Analysis; onChoose: (p: Partial<BayDesign>) => void }) {
  const list = MODELS[section]?.filter(x => !x.flag || flag(x.flag)), [tried, setTried] = useState<{ m: Model; a: Analysis } | null>(null)
  if (!list) return null
  const look = (m: Model) => setTried({ m, a: judge(m.patch) }), here = list.find(m => chosen(m, design)), m = tried?.m ?? here
  return <div className="models" onPointerLeave={() => setTried(null)}>
    <Tiles label="Shapes to begin from" columns={4}>{list.map(x => <Tile key={x.name} aria-pressed={x === here} onPointerEnter={() => look(x)} onFocus={() => look(x)} onBlur={() => setTried(null)} onClick={() => { setTried(null); onChoose(x.patch) }}
      picture={<svg viewBox="-22 -22 44 44" aria-hidden="true"><Picture section={section} d={{ ...design, ...x.patch }} /></svg>}>{x.name}</Tile>)}</Tiles>
    <p className="fact">{quiet && tried && tried.m !== here ? null : m?.note ?? 'A shape of your own. Point at a picture to see what it would change.'}
      {tried && tried.m !== here && <> <Difference now={now} then={tried.a} /></>}</p>
  </div>
}

/** The part whose margin a choice moves most, or the weakest one if the choice would put it at risk. */
function Difference({ now, then }: { now: Analysis; then: Analysis }) {
  const moves = then.checks.map(c => { const was = now.checks.find(o => o.label === c.label); return { c, was: was?.safety ?? c.safety } }).filter(x => Math.min(x.c.safety, x.was) < 10)
  const most = moves.sort((a, b) => Math.abs(Math.log(b.c.safety / b.was)) - Math.abs(Math.log(a.c.safety / a.was)))[0]
  const pick = then.status !== 'stands' ? { c: then.worst, was: now.checks.find(o => o.label === then.worst.label)?.safety ?? then.safety } : most
  if (!pick || !(Math.abs(Math.log(pick.c.safety / pick.was)) > 0.01)) return <>It changes no margin that matters.</>
  return <><Status state={pick.c.status} />{pick.c.label}: margin {pick.was.toFixed(2)} now, {pick.c.safety.toFixed(2)} with this.</>
}
