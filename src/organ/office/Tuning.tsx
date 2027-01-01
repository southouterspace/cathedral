import { useRef, useState } from 'react'
import { temperOf } from '../design'
import type { Act } from '../engine'
import { Heading, Menu, Notice, Panel, Pick, Row } from '../../ui/kit'
import { NOTES, noteName, Num, save } from '../parts'
import { bearings, fifthOff, readScala, TEMPERS, thirdOff, toScala, type TemperId } from '../tuning'
import type { Desk } from './desk'

const ROUND = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]
/** The temperament: historical ones, one's own, and the beats by which a tuner lays it. */
export function Tuning({ k }: { k: Desk }) {
  const { o } = k, t = temperOf(o), file = useRef<HTMLInputElement>(null), [wrong, setWrong] = useState(''), set = (i: number, v: number) => { const cents = [...t.cents]; cents[i] = Math.round(v * 100) / 100; k.edit({ ...o, own: { name: o.own?.name ?? `${t.name}, changed`, since: 0, about: '', cents } }) }
  const rows = bearings(o.a, t), R = 150, at = (i: number, r: number) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r] as const }, heat = (c: number) => `hsl(${Math.round(150 - Math.min(1, Math.abs(c) / 24) * 145)} 45% ${Math.round(48 - Math.min(1, Math.abs(c) / 24) * 6)}%)`
  /** A plain chord on the stop in hand. */
  const chord = (root: number) => { const low = 53 + ((root - 53 + 120) % 12), keys = [low, low + 4, low + 7, low + 12], acts: Act[] = [{ at: 0, do: 'draw', stops: [k.s.id], couplers: [] }, ...keys.map((key, i): Act => ({ at: 0.05 + i * 0.25, do: 'on', div: k.d.id, key })), ...keys.map((key): Act => ({ at: 4, do: 'off', div: k.d.id, key }))]; k.perform(acts) }
  return <Panel title={t.name} about="Each number is how far a note stands above C, in cents. Equal tuning has 0, 100, 200 and so on. Click a wedge of the circle to hear its chord on the stop in hand. Inside is how wide each third is, and outside, between the notes, each fifth." tools={<Menu label="Scala file" items={[{ id: 'open', label: 'Open', act: () => file.current?.click() }, { id: 'save', label: 'Save', act: () => save('tuning.scl', toScala(t)) }]} />}>
    <div className="row"><Row label="Begin from"><Pick label="Begin from" value={o.own ? null : o.temper} placeholder={o.own?.name} options={(Object.keys(TEMPERS) as TemperId[]).map(q => ({ value: q, label: TEMPERS[q].name }))} onChange={temper => k.edit({ ...o, temper, own: undefined })} /></Row><Row label="Pitch of A"><Num label="Pitch of A" value={o.a} digits={1} min={340} max={560} onSet={v => k.edit({ ...o, a: v })} unit="Hz" /></Row>
      <input ref={file} type="file" accept=".scl,text/plain" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f && f.size < 2e5) void f.text().then(x => { k.edit({ ...o, own: readScala(x) }); setWrong('') }).catch((err: Error) => setWrong(err.message)) }} /></div>
    {wrong && <Notice>{wrong}.</Notice>}
    <div className="scroll"><table><thead><tr><th>Note</th>{NOTES.map(n => <th key={n}>{n}</th>)}</tr></thead><tbody><tr><th>Cents</th>{t.cents.map((c, i) => <td key={i}>{i ? <Num label={`Cents of ${NOTES[i]}`} value={c} digits={2} min={i * 100 - 60} max={i * 100 + 60} onSet={v => set(i, v)} /> : '0'}</td>)}</tr><tr><th>From equal</th>{t.cents.map((c, i) => <td key={i}>{(c - i * 100).toFixed(1)}</td>)}</tr></tbody></table></div>
    <div className="pair"><svg className="round" viewBox="-210 -210 420 420" role="group" aria-label="Circle of fifths, with how far each fifth and third is from pure">
      {ROUND.map((n, i) => { const third = thirdOff(t, n), fifth = fifthOff(t, n), a = at(i - 0.5, R), b = at(i + 0.5, R), c = at(i, R * 0.66), e = at(i, R + 26), f = at(i + 0.5, R + 20); return <g key={n}><path d={`M0 0L${a[0]} ${a[1]}A${R} ${R} 0 0 1 ${b[0]} ${b[1]}z`} style={{ fill: heat(third) }} role="button" tabIndex={0} aria-label={`Hear the chord of ${NOTES[n]}, its third ${third.toFixed(0)} cents from pure`} onClick={() => chord(n)} onKeyDown={q => { if (q.key === 'Enter' || q.key === ' ') { q.preventDefault(); chord(n) } }} /><text x={c[0]} y={c[1] + 5} className="in">{third > 0 ? '+' : ''}{third.toFixed(0)}</text><text x={e[0]} y={e[1] + 6} className="root">{NOTES[n]}</text><text x={f[0] * 1.06} y={f[1] * 1.06 + 4} className={Math.abs(fifth) > 7 ? 'wolf' : 'fifth'}>{Math.abs(fifth) < 0.05 ? 'pure' : `${fifth > 0 ? '+' : ''}${fifth.toFixed(1)}`}</text></g> })}
    </svg><div><Heading hint={`Beats in a second between F3 and F4, at A ${o.a} Hz. Minus is narrow.`}>Laying the bearings</Heading><div className="bear">{(['fifth', 'third'] as const).map(kind => <table key={kind}><thead><tr><th>{kind === 'fifth' ? 'Fifths and fourths' : 'Thirds'}</th><th>Beats</th></tr></thead><tbody>{rows.filter(r => (kind === 'third') === (r.kind === 'third')).map(r => <tr key={r.low + r.kind + r.high}><td>{noteName(r.low)} to {noteName(r.high)}</td><td>{Math.abs(r.rate) < 0.02 ? 'pure' : r.rate.toFixed(2)}</td></tr>)}</tbody></table>)}</div></div></div>
  </Panel>
}
