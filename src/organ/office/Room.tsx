import { useMemo, useState } from 'react'
import { echoTimes, OCTAVES } from '../../sound/echo'
import { even, heard, powers, road, zero } from '../balance'
import { pipesOf, type Division } from '../design'
import { SEATS, type Seat } from '../listen'
import { Button, Heading, Panel, Pick, Row, Segmented } from '../../ui/kit'
import { noteName, Num } from '../parts'
import { AT_C, KINDS, stopName, type Stop } from '../stops'
import type { Desk } from './desk'

/** What reaches the listener: every stop from key to key, through the distance and the echo of this church. */
export function Room({ k }: { k: Desk }) {
  const { o, d, s } = k, [slope, setSlope] = useState(0), [all, setAll] = useState(true), way = useMemo(() => road(k.space, k.far), [k.space, k.far]), nil = useMemo(() => zero(way), [way])
  const keys = useMemo(() => Array.from({ length: d.to - d.from + 1 }, (_, i) => d.from + i).filter((q, i, a) => i % 3 === 0 || i === a.length - 1), [d])
  const lines = useMemo(() => d.stops.map(q => ({ q, at: keys.map(key => (pipesOf(d, q, key).length ? heard(powers(o, d, q, key), way) - nil : NaN)) })), [o, d, keys, way, nil]), full = keys.map((_, i) => { const e = lines.filter(l => k.drawn.includes(l.q.id)).reduce((t, l) => t + (Number.isFinite(l.at[i]) ? 10 ** (l.at[i] / 10) : 0), 0); return e ? 10 * Math.log10(e) : NaN })
  const W = 860, H = 340, lo = -30, hi = 20, x = (key: number) => 46 + ((key - d.from) / (d.to - d.from)) * (W - 190), y = (v: number) => 10 + ((hi - Math.max(lo, v)) / (hi - lo)) * (H - 36), path = (a: number[]) => { let pen = false; return a.map((v, i) => { if (!Number.isFinite(v)) { pen = false; return '' } const t = `${pen ? 'L' : 'M'}${x(keys[i]).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; return t }).join('') }
  const shown = lines.filter(l => all || l.q === s || k.drawn.includes(l.q.id)), names = shown.map(l => ({ q: l.q, y: y(l.at.findLast(Number.isFinite) ?? lo) })).sort((a, b) => a.y - b.y); names.forEach((n, i) => { if (i && n.y < names[i - 1].y + 11) n.y = names[i - 1].y + 11 })
  const mine = lines.find(l => l.q === s)!, good = mine.at.filter(Number.isFinite), spread = good.length ? Math.max(...good) - Math.min(...good) : 0, T = echoTimes(k.space)
  const level = (q: Division, t: Stop) => k.edit({ ...o, divisions: o.divisions.map(z => (z === q ? { ...z, stops: z.stops.map(a => (a === t ? { ...a, curve: { ...a.curve, loud: even(o, q, t, way, slope) } } : a)) } : z)) })
  return <Panel title="What is heard in the room" about="Each line is a stop from key to key, as the ear weighs it from where you stand. Nought is a plain 8′ principal at middle C. Gold is the stop in hand, white is everything drawn on this keyboard, and red are reeds." tools={<Button icon="play" onClick={() => k.sweep()}>Play the Cs</Button>}>
    <div className="row"><Pick label="Listen from" value={k.seat} options={(Object.keys(SEATS) as Seat[]).map(v => ({ value: v, label: SEATS[v] }))} onChange={k.setSeat} /><small>{k.far.toFixed(0)} m from the pipes</small><Segmented label="Stops shown" value={all ? 'all' : 'drawn'} options={[{ value: 'all', label: `All of the ${d.name}` }, { value: 'drawn', label: 'Those drawn' }]} onChange={v => setAll(v === 'all')} /></div>
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Loudness at the listener's place for each stop, key by key">
      {[-30, -20, -10, 0, 10, 20].map(v => <g key={v}><line className={v ? '' : 'zero'} x1="46" x2={W - 144} y1={y(v)} y2={y(v)} /><text x="40" y={y(v) + 4} className="end">{v}</text></g>)}{AT_C.filter(c => c >= d.from && c <= d.to).map(c => <g key={c}><line x1={x(c)} x2={x(c)} y1="10" y2={H - 26} /><text x={x(c)} y={H - 9} className="mid">{noteName(c)}</text></g>)}
      <line className="now" x1={x(k.note)} x2={x(k.note)} y1="10" y2={H - 26} />
      {shown.filter(l => l.q !== s).map(l => <path key={l.q.id} d={path(l.at)} className={`other ${KINDS[l.q.kind].family === 'reed' ? 'reed' : ''}`} />)}<path d={path(full)} className="full" /><path d={path(mine.at)} className="mine" />
      {names.map(n => <text key={n.q.id} x={W - 136} y={n.y + 3} className={`name ${n.q === s ? 'on' : ''}`} role="button" tabIndex={0} onClick={() => k.pick(d.id, n.q.id)} onKeyDown={e => { if (e.key === 'Enter') k.pick(d.id, n.q.id) }}>{stopName(n.q).slice(0, 24)}</text>)}
    </svg>
    <div className="row"><Row label={`${stopName(s)} varies by`}><b>{spread.toFixed(0)} dB</b></Row><Row label="Rising"><Num label="Rise in decibels an octave" value={slope} step={0.5} min={-6} max={6} onSet={setSlope} unit="dB an octave" /></Row><Button onClick={() => level(d, s)}>Voice it even</Button></div>
    <Heading hint="Levels are measured from the recordings that are played, and the echo is reckoned from the size of your church. They are good for balancing stops here, and do not foretell decibels in a real building.">The echo of this church</Heading>
    <div className="scroll"><table><thead><tr><th>Octave, Hz</th>{OCTAVES.map(v => <th key={v}>{v}</th>)}</tr></thead><tbody><tr><th>Dies in, seconds</th>{T.map((v, i) => <td key={i}>{v.toFixed(1)}</td>)}</tr><tr><th>Beside 500 Hz, dB</th>{OCTAVES.map((_, i) => <td key={i}>{(10 * Math.log10(way[i + 1] / way[3])).toFixed(1)}</td>)}</tr></tbody></table></div>
  </Panel>
}
