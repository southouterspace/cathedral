import { useRef, useState } from 'react'
import { clampOrgan, pipesOf, RANGE, windOf, type Measure } from '../design'
import { Button, Disclosure, Menu, Notice, Panel, Pick, Row, Segmented } from '../../ui/kit'
import { noteName, Num } from '../parts'
import { metalOf, normal, pipe, rankHz, settings } from '../pipes'
import { AT_C, bend, feetName, KINDS, stopName, type Bent, type Kind, type Stop } from '../stops'
import type { Desk } from './desk'

const SHOW: Record<Bent, { name: string; unit: string; lo: number; hi: number; step: number; digits: number; tick: number; text: string }> = {
  scale: { name: 'Width', unit: 'half tones from the Normalmensur', lo: -14, hi: 16, step: 0.5, digits: 1, tick: 5, text: 'Above the line the pipe is wider than normal: rounder and fuller. Below it, narrower and keener.' },
  mouth: { name: 'Mouth', unit: 'share of the way round', lo: 0.14, hi: 0.32, step: 0.005, digits: 3, tick: 0.05, text: 'A wider mouth takes more wind and gives more power. A quarter is usual, 2 in 7 bold, 1 in 5 reserved.' },
  voice: { name: 'Voicing', unit: 'Ising’s number', lo: 0.6, hi: 3.2, step: 0.05, digits: 2, tick: 0.5, text: 'It sets the height of the mouth for the pitch and the wind. At 2 the pipe speaks quickest. Near 3 it jumps to its octave.' },
  loud: { name: 'Loudness', unit: 'dB from its own habit', lo: -10, hi: 10, step: 0.5, digits: 1, tick: 5, text: 'The voicer’s hand at the toe.' },
}
const base = (s: Stop, m: Bent) => (m === 'loud' ? (s.loud ?? 0) : (s[m] ?? (KINDS[s.kind] as Kind)[m])), at = (s: Stop, m: Bent, key: number) => base(s, m) + bend(s.curve?.[m], key)
/** Puts one C of a stop at a value, and leaves the others. */
export function setAt(s: Stop, m: Bent, i: number, v: number): Partial<Stop> { const c = [...(s.curve?.[m] ?? AT_C.map(() => 0))]; c[i] = Math.round((clampOrgan(m, v) - base(s, m)) * 1000) / 1000; return { curve: { ...s.curve, [m]: c } } }
const mm = (v: number) => v * 1000

/** Scales as a builder lays them out: a value at every C, drawn against the norm, with the measures of the pipes beneath. */
export function Scales({ k }: { k: Desk }) {
  const { o, d, s } = k, [m, setM] = useState<Bent>('scale'), kind = KINDS[s.kind] as Kind, reed = kind.family === 'reed', show = SHOW[reed && (m === 'mouth' || m === 'voice') ? 'scale' : m], as: Bent = reed && (m === 'mouth' || m === 'voice') ? 'scale' : m
  const svg = useRef<SVGSVGElement>(null), held = useRef<number | null>(null), W = 860, H = 330, L = 46, R = 130, lo = Math.min(show.lo, ...AT_C.map(c => at(s, as, c))), hi = Math.max(show.hi, ...AT_C.map(c => at(s, as, c)))
  const from = Math.max(d.from, s.from ?? 0), to = Math.min(d.to, s.to ?? 127), x = (key: number) => L + ((key - AT_C[0]) / (AT_C[5] - AT_C[0])) * (W - L - R), y = (v: number) => 14 + ((hi - v) / (hi - lo)) * (H - 40)
  const cs = AT_C.map((key, i) => ({ key, i })).filter(c => c.key <= to + 11 && c.key >= from - 11), others = d.stops.filter(q => q !== s && (KINDS[q.kind].family === 'reed') === reed)
  const line = (q: Stop) => Array.from({ length: 61 }, (_, i) => 36 + i).filter(key => key >= Math.max(d.from, q.from ?? 0) && key <= Math.min(d.to, q.to ?? 127)).map((key, i) => `${i ? 'L' : 'M'}${x(key).toFixed(1)} ${y(at(q, as, key)).toFixed(1)}`).join('')
  const move = (e: React.PointerEvent) => { if (held.current === null) return; const b = svg.current!.getBoundingClientRect(), v = hi - (((e.clientY - b.top) * (H / b.height) - 14) / (H - 40)) * (hi - lo); k.stop(setAt(s, as, held.current, Math.round(Math.min(hi, Math.max(lo, v)) / show.step) * show.step), false) }
  const ticks = Array.from({ length: 40 }, (_, i) => Math.ceil(lo / show.tick) * show.tick + i * show.tick).filter(v => v <= hi + 1e-9)
  // Names at the right edge keep clear of each other.
  const names = others.map(q => ({ q, y: y(at(q, as, Math.min(d.to, q.to ?? 127))) })).sort((a, b) => a.y - b.y); names.forEach((n, i) => { if (i && n.y < names[i - 1].y + 11) n.y = names[i - 1].y + 11 })
  const give = (who: (q: Stop) => boolean) => k.edit({ ...o, divisions: o.divisions.map(q => (q === d ? { ...q, stops: q.stops.map(t => (t !== s && who(t) ? { ...t, curve: { ...t.curve, [as]: s.curve?.[as]?.slice() ?? AT_C.map(() => 0) } } : t)) } : q)) })
  const halves = (n: number) => k.stop({ curve: { ...s.curve, scale: AT_C.map(c => Math.round((c - 36) * (1 - 16 / (n - 1)) * 10) / 10) } }), slope = (at(s, 'scale', 84) - at(s, 'scale', 36)) / 48, halving = 1 + 16 / Math.max(0.3, 1 - slope)
  const rows = cs.map(c => { const key = Math.min(to, Math.max(from, c.key)), feet = pipesOf(d, s, key)[0]?.feet; return feet ? { ...c, at: key, feet, p: pipe(s, rankHz(o, key, feet), windOf(o, d), key) } : null }).filter(r => r !== null)
  const wood = metalOf(s) === null
  const family = ({ principal: 'principals', flute: 'flutes', string: 'strings', reed: 'reeds', mixture: 'mixtures' })[kind.family]
  return <Panel title={stopName(s)} about={`${show.text} Drag a point, or type in the table. Hold a key below to hear it.`} tools={<><Button icon="play" onClick={() => k.sweep()}>Play the Cs</Button><Menu label="Curve" items={[{ id: 'straight', label: 'Straighten it', disabled: !s.curve?.[as], act: () => k.stop({ curve: { ...s.curve, [as]: undefined } }) }, { id: 'family', label: `Give it to the ${family} here`, act: () => give(q => KINDS[q.kind].family === kind.family) }, { id: 'all', label: 'Give it to the whole keyboard', act: () => give(q => (KINDS[q.kind].family === 'reed') === reed) }, ...(as === 'scale' && !reed ? [{ id: 'bologna', label: 'Scale it like Bologna', act: () => k.stop({ scale: undefined, curve: { ...s.curve, scale: [-7, -7, -6.5, -6, -5, -5].map(v => v - kind.scale) } }) }] : [])]} /></>}>
    <div className="row"><Segmented label="Measure" value={as} options={(Object.keys(SHOW) as Bent[]).filter(b => !reed || b === 'scale' || b === 'loud').map(b => ({ value: b, label: SHOW[b].name }))} onChange={setM} /><small>{show.unit}</small></div>
    <svg ref={svg} className="chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${show.name} of the ${s.name} at every C`} onPointerMove={move} onPointerUp={() => { held.current = null }} onPointerCancel={() => { held.current = null }}>
      {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={as !== 'mouth' && as !== 'voice' && Math.abs(v) < 1e-9 ? 'zero' : ''} /><text x={L - 7} y={y(v) + 4} className="end">{Number(v.toFixed(2))}</text></g>)}
      {AT_C.map(c => <g key={c} className={c < from || c > to ? 'off' : ''}><line x1={x(c)} x2={x(c)} y1="14" y2={H - 26} /><text x={x(c)} y={H - 9} className="mid">{noteName(c)}</text></g>)}
      <line className="now" x1={x(k.note)} x2={x(k.note)} y1="14" y2={H - 26} />
      {others.map(q => <path key={q.id} d={line(q)} className="other" />)}{names.map(n => <text key={n.q.id} x={W - R + 8} y={n.y + 3} className="name" role="button" tabIndex={0} onClick={() => k.pick(d.id, n.q.id)} onKeyDown={e => { if (e.key === 'Enter') k.pick(d.id, n.q.id) }}>{stopName(n.q).slice(0, 24)}</text>)}
      <path d={line(s)} className="mine" />
      {cs.map(c => <circle key={c.i} cx={x(c.key)} cy={y(at(s, as, c.key))} r="7" role="slider" tabIndex={0} aria-label={`${show.name} at ${noteName(c.key)}`} aria-valuenow={at(s, as, c.key)} aria-valuemin={RANGE[as as Measure][0]} aria-valuemax={RANGE[as as Measure][1]}
        onPointerDown={e => { svg.current!.setPointerCapture(e.pointerId); held.current = c.i; k.mark(); k.setNote(Math.min(to, Math.max(from, c.key))) }} onKeyDown={e => { const q = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (q) { e.preventDefault(); k.stop(setAt(s, as, c.i, at(s, as, c.key) + q * show.step)) } }} />)}
    </svg>
    <div className="scroll"><table><thead><tr><th>Key</th><th>Pitch</th><th>{wood ? 'Width as a round pipe' : 'Width'}, mm</th><th>Half tones</th>{!reed && <><th>Plate, mm</th><th>Mouth, mm</th><th>Share</th><th>Cut-up, mm</th><th>Cut-up</th><th>Ising</th><th>Toe, mm</th></>}<th>{reed ? 'Resonator' : 'Body'}, mm</th><th>Loudness</th></tr></thead><tbody>
      {rows.map(({ i, key, at: real, feet, p }) => { const up = 12 * Math.log2(p.hz / 65.41); return <tr key={key} data-now={real === k.note}><th><Button variant="ghost" onClick={() => k.setNote(real)}>{noteName(real)}</Button></th><td>{feetName(feet / 2 ** ((Math.round((real - 36) / 12) * 12) / 12))}</td>
        <td>{reed ? mm(p.width).toFixed(1) : <Num label={`Width at ${noteName(real)}`} value={mm(p.width)} digits={1} step={1} min={1} max={700} onSet={v => k.stop(setAt(s, 'scale', i, 16 * Math.log2(v / 1000 / normal(up)) + at(s, 'scale', key) - at(s, 'scale', real)))} />}</td><td><Num label={`Half tones at ${noteName(key)}`} value={at(s, 'scale', key)} step={0.5} onSet={v => k.stop(setAt(s, 'scale', i, v))} /></td>
        {!reed && <><td>{(mm(p.width) * Math.PI).toFixed(0)}</td><td>{mm(p.mouth).toFixed(1)}</td><td><Num label={`Mouth at ${noteName(key)}`} value={settings(s, key).mouth} digits={3} step={0.005} onSet={v => k.stop(setAt(s, 'mouth', i, v))} /></td><td>{mm(p.cut).toFixed(1)}</td><td>1 : {(p.mouth / p.cut).toFixed(1)}</td><td><Num label={`Voicing at ${noteName(key)}`} value={at(s, 'voice', key)} digits={2} step={0.05} onSet={v => k.stop(setAt(s, 'voice', i, v))} /></td><td>{mm(p.toe).toFixed(1)}</td></>}
        <td>{mm(p.length).toFixed(0)}</td><td><Num label={`Loudness at ${noteName(key)}`} value={at(s, 'loud', key)} step={0.5} onSet={v => k.stop(setAt(s, 'loud', i, v))} /></td></tr> })}</tbody></table></div>
    {settings(s, k.note).voice > 2.8 && !reed && <Notice>At {noteName(k.note)} the Ising number is {settings(s, k.note).voice.toFixed(2)}, and the pipe is about to jump to its octave.</Notice>}
    <div className="row"><Row label="Made of" hint="The metal changes the weight and the walls. It does not change the sound here."><Pick label="Made of" value={wood ? 'wood' : String(Math.round((metalOf(s) ?? 0) * 100))} options={[...[...new Set([...(wood ? [] : [Math.round(metalOf(s)! * 100)]), 2, 20, 30, 40, 50, 60, 75, 90])].sort((a, b) => a - b).map(v => ({ value: String(v), label: `${v}% tin, ${100 - v}% lead` })), { value: 'wood', label: 'Oak' }]} onChange={v => k.stop({ tin: v === 'wood' ? null : Number(v) / 100 })} /></Row>{as === 'scale' && !reed && <Row label="Width halves on note" hint="The Normalmensur halves on the 17th."><Num label="Width halves on note" value={halving} digits={1} step={0.5} min={13} max={30} onSet={halves} /></Row>}</div>
    {as === 'scale' && !reed && <Disclosure label="How old organs bend"><p>At San Petronio in Bologna the principals run from about 7 half tones narrow to 5 narrow in the treble. Isnard at Saint-Maximin widens his smallest pipes by some ten, against what the air takes from high notes. <a href="https://www.thediapason.com/content/what-scaling-gothic-and-baroque-organs-bologna-and-st-maximin-can-teach-us" target="_blank" rel="noreferrer">McNeil’s charts</a></p></Disclosure>}
  </Panel>
}
